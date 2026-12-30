<!-- 수기 견적서 새로 발급 (FR-91): 1. 회사 정보 → 2. 물질과 구매 조건 → [견적서 발급] -->
<template>
  <div id="mq-form">
    <section class="panel">
      <h2>1. 회사 정보 <small class="muted">견적서에 들어가고, 신청서를 만들 때 그대로 불러옵니다</small></h2>
      <p class="mq-kind mq-size" id="mq-size">
        <b class="req">기업 구분</b>
        <label v-for="[code, name] in MANUAL_SIZES" :key="code"
          ><input v-model="company.size" type="radio" name="mq-size" :value="code" /> {{ name }}</label
        >
        <span class="muted">정부수입인지 금액이 달라집니다</span>
      </p>
      <ManualCompany v-model="company" :tried="tried" />
    </section>
    <section class="panel">
      <h2>2. 견적서 — 물질과 구매 조건 <small class="muted">구매자 화면과 같은 창에서 고릅니다</small></h2>
      <form class="mq-search" role="search" @submit.prevent="find">
        <input
          id="mq-q"
          v-model="word"
          class="field"
          placeholder="CAS 번호 또는 물질명 (예: 7440-02-0, 니켈)"
          aria-label="CAS 번호 또는 물질명"
        /><button class="btn primary">검색</button>
      </form>
      <p v-if="found && !found.length" class="muted" id="mq-none">찾는 물질이 없습니다.</p>
      <table v-if="found && found.length" class="grid mq-res" id="mq-found">
        <thead>
          <tr>
            <th>CAS 번호</th>
            <th>화학물질명</th>
            <th>KE 번호</th>
            <th>최대 등록톤수</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in found" :key="p.product_id">
            <td>{{ p.cas_no }}</td>
            <td>
              <b class="nm1" style="--nmw: 420px" :title="p.name_ko + ' ' + p.name_en"
                >{{ p.name_ko }} <small class="muted">{{ p.name_en }}</small></b
              >
            </td>
            <td>{{ p.ke_no }}</td>
            <td>{{ BANDS[p.max_band] }}</td>
            <td class="right">
              <button v-if="p.sale_yn === 'Y'" class="btn sm primary" type="button" @click="choose(p.product_id)">
                조건 선택</button
              ><span v-else class="muted">판매하지 않음</span>
            </td>
          </tr>
        </tbody>
      </table>
      <h3 class="mq-h">
        발급할 물질 <b>{{ items.length }}</b>개
      </h3>
      <ManualItems id="mq-items" :items="items">
        <template #act="{ item, index }"
          ><button class="btn sm" type="button" @click="choose(item.product_id, index)">조건 변경</button
          ><button class="btn sm ghost mq-del" type="button" @click="items.splice(index, 1)">빼기</button
          ><button class="btn sm primary mq-del" type="button" :disabled="busy" @click="issueOne(item)">발급</button
          ><small v-if="item.issued" class="mq-no">{{ item.issued }} 발급됨</small></template
        >
      </ManualItems>
      <p v-if="items.length > 1" class="mq-kind" id="mq-kind">
        <span class="muted"
          >물질별 견적서는 줄마다 [발급], 모두 한 부로 만들 때는 아래 [통합 견적서 발급]을 누릅니다. 물질별은 누를
          때마다 새 번호가 붙습니다.</span
        >
      </p>
    </section>
    <p v-if="error" class="note err" id="mq-error" role="alert">{{ error }}</p>
    <div class="btns end">
      <button class="btn" type="button" id="mq-back" @click="$emit('back')">목록으로</button
      ><button class="btn" type="button" id="mq-preview" :disabled="!items.length || busy" @click="preview">
        미리보기</button
      ><button class="btn primary" type="button" id="mq-issue" :disabled="!items.length || busy" @click="issue">
        {{ items.length > 1 ? '통합 견적서 발급 (' + items.length + '개 물질)' : '견적서 발급' }}
      </button>
    </div>
    <p class="muted mq-hint">발급하면 번호가 붙고 내용을 고칠 수 없습니다. 바꿀 때는 새로 발급합니다.</p>
  </div>
  <ProductDetail v-if="picking" :product-id="picking.id" :manual="picking" @close="picking = null" @pick="pick" />
  <QuoteModal
    v-if="shown"
    :snapshot="shown"
    :parts="quoteParts(shown)"
    title="견적서 미리보기"
    view-only
    @close="shown = null"
  />
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue';
import ManualCompany from './ManualCompany.vue';
import ManualItems from './ManualItems.vue';
import ProductDetail from '@/components/ProductDetail.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { errMsg, run, toast } from '@/composables/ui';
import { BANDS } from '@/domain/format';
import { COMPANY_FIELDS, MANUAL_SIZES, companyError, quoteParts } from '@/domain/manualQuote';

const emit = defineEmits(['back', 'issued', 'dirty']);
const company = reactive({ size: '', ...Object.fromEntries(COMPANY_FIELDS.map(f => [f[0], ''])) }),
  items = ref([]), // { product_id, name_ko, cas_no, order, krw, expect }
  word = ref(''),
  found = ref(null),
  picking = ref(null), // 조건을 고르는 물질 { id, size, at: 바꿀 줄, order }
  shown = ref(null),
  tried = ref(false),
  busy = ref(false),
  error = ref('');

const typed = computed(() => items.value.length > 0 || Object.values(company).some(v => String(v).trim()));
watch(typed, v => emit('dirty', v));
watch([company, items], () => (error.value = ''), { deep: true });

async function find() {
  if (!word.value.trim()) return;
  found.value = (await run(() => api.searchProducts({ q: word.value, page: 1, size: 20 }))).rows.filter(
    r => !r.not_found
  );
}
/** 기업 구분에 따라 금액이 달라지므로 먼저 고르게 한다 */
function choose(id, at = null) {
  if (!company.size) {
    toast('기업 구분을 먼저 선택해 주세요. 정부수입인지 금액이 달라집니다.', true);
    return;
  }
  picking.value = { id, size: company.size, at, order: at == null ? null : items.value[at].order };
}
function pick({ product, order, krw, expect }) {
  const { product_id, name_ko, cas_no } = product,
    item = { product_id, name_ko, cas_no, order, krw, expect };
  if (picking.value.at == null) items.value.push(item);
  else items.value[picking.value.at] = item;
  picking.value = null;
}

/** 기업 구분을 바꾸거나 그 사이 가격이 바뀌면 담아 둔 물질의 금액을 다시 계산한다 */
let turn = 0;
async function recalculate() {
  const mine = ++turn;
  busy.value = true;
  try {
    const amounts = await Promise.all(
      items.value.map(x => api.previewManualAmount({ size: company.size, product_id: x.product_id, ...x.order }))
    );
    if (mine !== turn) return;
    const bad = amounts.findIndex(a => a.error);
    if (bad >= 0)
      throw Object.assign(new Error(items.value[bad].name_ko + ': ' + amounts[bad].error.msg), { code: 'BIZ' });
    items.value = items.value.map((x, i) => ({ ...x, krw: amounts[i].krw, expect: amounts[i].expect }));
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    if (mine === turn) busy.value = false;
  }
}
watch(
  () => company.size,
  () => items.value.length && recalculate()
);

const request = () => ({
  company: { ...company },
  kind: 'COMBINED', // 물질이 하나면 서버가 한 물질 견적서로 만든다
  items: items.value.map(x => ({ product_id: x.product_id, ...x.order, expect: x.expect, shown_krw: x.krw }))
});
/** 회사 정보를 확인하고 보낸다. 가격이 바뀌었으면 새 금액을 보여 주고 다시 누르게 한다 */
async function send(work) {
  tried.value = true;
  error.value = companyError(company);
  if (error.value) return;
  busy.value = true;
  try {
    await work();
  } catch (e) {
    if (e.code === 'PRICE_CHANGED') await recalculate();
    error.value = errMsg(e) + (e.code === 'PRICE_CHANGED' ? ' 바뀐 금액이 맞으면 다시 눌러 주세요.' : '');
  } finally {
    busy.value = false;
  }
}
const preview = () => send(async () => (shown.value = (await api.previewManualQuote(request())).snapshot));
const issueOne = item =>
  send(async () => {
    const all = request();
    const { quote_no } = await api.issueManualQuote({
      ...all,
      kind: 'SINGLE',
      items: [all.items[items.value.indexOf(item)]]
    });
    item.issued = quote_no;
  });
const issue = () =>
  send(async () => {
    const { quote_no } = await api.issueManualQuote(request());
    toast('견적서 ' + quote_no + '를 발급했습니다.');
    emit('issued', quote_no);
  });
</script>
<style scoped>
.mq-size {
  margin: 0 0 12px;
}
.mq-search {
  display: flex;
  gap: 8px;
  max-width: 640px;
}
.mq-search .field {
  flex: 1;
}
.mq-res {
  margin-top: 10px;
}
.right {
  text-align: right;
}
.mq-h {
  margin: 20px 0 8px;
  font-size: 15px;
}
.mq-no {
  display: block;
  margin-top: 4px;
  color: #15803d;
}
.mq-del {
  margin-left: 6px;
}
.mq-hint {
  text-align: right;
  font-size: 12.5px;
}
</style>
