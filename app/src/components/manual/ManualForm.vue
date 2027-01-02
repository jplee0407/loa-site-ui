<!-- 수기 발급의 [견적 발급] (FR-91): 1. 회사정보 저장 → 2. 물질 검색 → 고객사의 견적 카트에 담기 -->
<template>
  <div id="mq-form">
    <section class="panel mq-box">
      <h2>1. 회사정보</h2>
      <p class="mq-kind mq-size" id="mq-size">
        <b class="req">기업 구분</b>
        <label v-for="[code, name] in MANUAL_SIZES" :key="code"
          ><input v-model="company.size" type="radio" name="mq-size" :value="code" /> {{ name }}</label
        >
        <span class="muted">정부수입인지 금액이 달라집니다</span>
      </p>
      <ManualCompany v-model="company" :tried="tried" />
      <p v-if="error" class="note err" id="mq-error" role="alert">{{ error }}</p>
      <div class="btns end mq-save">
        <span class="muted" id="mq-saved">{{ savedText }}</span><button
          class="btn primary"
          type="button"
          id="mq-save"
          :disabled="busy || (!!desk.customer.value && !isDirty)"
          @click="save"
        >
          저장
        </button>
      </div>
    </section>
    <section class="panel mq-box">
      <h2>2. 물질 검색</h2>
      <form class="mq-search" role="search" @submit.prevent="find">
        <input
          id="mq-q"
          v-model="word"
          class="field"
          placeholder="CAS 번호 또는 물질명. 여러 개는 세미콜론(;)으로 (예: 7440-02-0;108-88-3)"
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
            <th>간소화 대상</th>
            <th>발암 여부</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in found" :key="p.product_id">
            <td>{{ p.cas_no }}</td>
            <td>
              <b class="nm1" style="--nmw: 380px" :title="p.name_ko + ' ' + p.name_en"
                >{{ p.name_ko }} <small class="muted">{{ p.name_en }}</small></b
              >
            </td>
            <td>{{ p.ke_no }}</td>
            <td>{{ BANDS[p.max_band] }}</td>
            <td>{{ p.sale_yn === 'Y' ? simpleText(p) : '-' }}</td>
            <td>{{ p.sale_yn === 'Y' ? hazardText(p) : '-' }}</td>
            <td class="right">
              <button v-if="p.sale_yn === 'Y'" class="btn sm primary" type="button" @click="open(p.product_id)">
                견적 조건 선택</button
              ><span v-else class="muted">판매하지 않음</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
    <ProductDetail
      v-if="shown"
      :product-id="shown"
      :manual="{ size: desk.customer.value.company_size_cd, put: desk.putInCart }"
      @close="shown = null"
      @cart="toCart"
    />
  </div>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue';
import ManualCompany from './ManualCompany.vue';
import ProductDetail from '@/components/ProductDetail.vue';
import { api } from '@/api';
import { errMsg, run, toast } from '@/composables/ui';
import { BANDS, ymdhm } from '@/domain/format';
import { COMPANY_FIELDS, MANUAL_SIZES, companyError } from '@/domain/manualQuote';
import { hazardText, simpleText } from '@/domain/order';

const props = defineProps({ desk: { type: Object, required: true } }); // useManualDesk
const emit = defineEmits(['cart', 'dirty']);
const KEYS = ['size', ...COMPANY_FIELDS.map(f => f[0])];
const company = reactive(Object.fromEntries(KEYS.map(k => [k, '']))),
  word = ref(''),
  found = ref(null),
  shown = ref(null), // 상세를 연 상품 번호
  tried = ref(false),
  busy = ref(false),
  error = ref('');

const saved = computed(() => props.desk.customer.value);
const isDirty = computed(() =>
  KEYS.some(k => String(company[k] || '').trim() !== String(saved.value?.company[k] || '').trim())
);
const savedText = computed(() => {
  if (!saved.value) return '저장하면 다음에 불러올 수 있습니다';
  return isDirty.value ? '저장하지 않은 내용이 있습니다' : `${ymdhm(saved.value.upd_dt)} ${saved.value.admin_nm} 저장`;
});
watch(isDirty, v => emit('dirty', v), { immediate: true });
// 고객사를 고르거나 저장하면 그 회사정보로 채우고, [새 고객사]면 비운다
watch(
  saved,
  c => {
    KEYS.forEach(k => (company[k] = c?.company[k] || ''));
    tried.value = false;
    error.value = '';
  },
  { immediate: true }
);

async function save() {
  tried.value = true;
  error.value = companyError(company);
  if (error.value) return;
  busy.value = true;
  try {
    await props.desk.save({ ...company });
    toast('회사정보를 저장했습니다.');
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
async function find() {
  if (!word.value.trim()) return;
  const { rows } = await run(() => api.searchProducts({ q: word.value, page: 1, size: 20 }));
  found.value = rows.filter(r => !r.not_found);
}
/** 기업 구분에 따라 금액이 달라지고 카트가 고객사마다 있어, 회사정보를 먼저 저장하게 한다 */
function open(id) {
  if (!saved.value || isDirty.value) {
    tried.value = true;
    toast('회사정보를 먼저 저장해 주세요.', true);
    return;
  }
  shown.value = id;
}
function toCart() {
  shown.value = null;
  emit('cart');
}
</script>
<style scoped>
.mq-box {
  margin-bottom: 10px;
  padding: 14px 18px;
}
.mq-size {
  margin: 0 0 10px;
}
.mq-save {
  align-items: center;
  margin-top: 10px;
}
.mq-save .muted {
  font-size: 13px;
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
</style>
