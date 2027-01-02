<!-- 수기 발급의 [견적 카트] (FR-91): 구매자의 견적 카트와 같은 순서로 견적서를 발급하고 신청서로 넘어간다 -->
<template>
  <section class="panel mq-cart">
    <p v-if="!desk.customer.value" class="muted mq-empty" id="mq-cart-none">위에서 고객사를 고르면 카트가 나옵니다.</p>
    <p v-else-if="!rows.length" class="muted mq-empty" id="mq-cart-empty">
      카트가 비어 있습니다. [견적 발급]에서 물질을 찾아 담아 주세요.
    </p>
    <MockGrid
      v-else
      id="mq-items"
      ref="grid"
      :cols="COLS"
      :rows="rows"
      pager
      find-ph="물질명·CAS 번호로 찾기"
      row-key="cart_item_id"
    >
      <template #h0
        ><input
          type="checkbox"
          id="mq-all"
          :checked="canCheck > 0 && checked.length === canCheck"
          :indeterminate.prop="checked.length > 0 && checked.length < canCheck"
          aria-label="전체 선택"
          @change="selected = toggleShown(visible, selected, $event.target.checked)"
      /></template>
      <template #c0="{ row }"
        ><input v-if="!row.error" v-model="selected" type="checkbox" :value="row.cart_item_id" aria-label="선택"
      /></template>
      <template #c2="{ row }"
        ><b class="nm1" style="--nmw: min(220px, 13vw)" :title="row.product.name_ko">{{ row.product.name_ko }}</b
        ><br /><small class="muted">{{ row.product.cas_no }}</small></template
      >
      <template #c7="{ row }"
        ><b>{{ row.error ? '발급할 수 없음' : num(row.amount.krw) + '원' }}</b></template
      >
      <template #c8="{ row }"
        ><small v-if="row.error" class="muted mq-why">{{ row.error.msg }}</small>
        <div v-else class="mq-flow">
          <button
            v-if="row.quote_no"
            class="btn sm ghost"
            type="button"
            :data-view="row.cart_item_id"
            @click="view(row.quote_no)"
          >
            견적서 보기</button
          ><button
            v-else
            class="btn sm primary"
            type="button"
            :data-issue="row.cart_item_id"
            :disabled="busy"
            @click="issue([row], 'SINGLE')"
          >
            견적서 발급</button
          ><span aria-hidden="true">→</span
          ><button
            class="btn sm"
            :class="{ primary: row.quote_no }"
            type="button"
            :data-apply="row.cart_item_id"
            :disabled="!row.quote_no"
            :title="row.quote_no ? '' : '견적서를 먼저 발급해 주세요'"
            @click="$emit('open', row.quote_no)"
          >
            {{ row.has_application ? '신청서 보기' : '신청서 작성' }}
          </button>
        </div></template
      >
      <template #c9="{ row }"
        ><button
          class="btn sm ghost"
          type="button"
          aria-label="카트에서 삭제"
          title="카트에서 삭제"
          :data-del="row.cart_item_id"
          @click="asking = row"
        >
          ×
        </button></template
      >
    </MockGrid>
    <div class="btns end mq-foot">
      <button class="btn ghost" type="button" @click="$emit('search')">물질 더 찾기</button
      ><button
        v-if="rows.length"
        class="btn primary"
        type="button"
        id="mq-issue-all"
        :disabled="busy"
        @click="issue(checked, 'COMBINED')"
      >
        통합 견적서 발급
      </button>
    </div>
  </section>
  <PriceChanged v-if="changed" :changes="changed.list" @close="cancelChange" @accept="acceptChange" />
  <Modal v-if="asking" title="견적 카트에서 삭제" compact @close="asking = null"
    ><div id="mq-del">
      <p>
        <b class="nm1" style="--nmw: 100%" :title="asking.product.name_ko">{{ asking.product.name_ko }}</b>
        <span class="muted"> · {{ bandText(asking.order) }}</span>
      </p>
      <p>이 고객사의 카트에서 삭제할까요?</p>
      <p class="cm-sub">발급한 견적서는 이력에 남습니다.</p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="asking = null">취소</button
      ><button class="btn danger" id="mq-del-ok" @click="remove">카트에서 삭제</button></template
    ></Modal
  >
  <QuoteModal
    v-if="shown"
    :snapshot="shown"
    :parts="quoteParts(shown)"
    :download="() => run(() => saveManualQuote(shown.no))"
    @close="shown = null"
  />
</template>
<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import Modal from '@/components/Modal.vue';
import PriceChanged from '@/components/PriceChanged.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { saveManualQuote } from '@/composables/manualDocs';
import { errMsg, run, toast } from '@/composables/ui';
import { checkedRows, quotableRows, toggleShown } from '@/domain/cartSelect';
import { num, ymdhm } from '@/domain/format';
import { quoteParts } from '@/domain/manualQuote';
import { bandText, regFullNm } from '@/domain/order';

const props = defineProps({ desk: { type: Object, required: true } }); // useManualDesk
defineEmits(['open', 'search']);
const COLS = [
  { label: '', nosort: true },
  { label: '담은 일시', key: 'reg_dt', v: r => ymdhm(r.reg_dt) },
  { label: '물질명', v: r => r.product.name_ko + ' ' + r.product.cas_no },
  { label: '등록 구분', v: r => regFullNm(r.order.reg, r.order.use_kind) },
  { label: '톤수', v: r => bandText(r.order) },
  { label: '용도 수', v: r => r.order.uses + '개' },
  { label: '담은 관리자', key: 'admin_nm' },
  { label: '견적금액', cls: 'right', v: r => (r.error ? null : r.amount.krw) },
  { label: '', nosort: true },
  { label: '', nosort: true }
];
const rows = computed(() => props.desk.cart.value),
  grid = ref(null),
  selected = ref([]),
  busy = ref(false),
  shown = ref(null), // 보고 있는 견적서
  asking = ref(null), // 삭제를 물을 줄
  changed = ref(null); // 가격이 바뀐 줄 { list, ids, kind }
const visible = computed(() => grid.value?.visible || rows.value),
  checked = computed(() => checkedRows(visible.value, selected.value)),
  canCheck = computed(() => quotableRows(visible.value).length);
onMounted(() => props.desk.loadCart()); // 다른 관리자가 담은 것도 보이게
watch(
  () => props.desk.customerId.value,
  () => (selected.value = [])
);

async function view(quoteNo) {
  shown.value = (await run(() => api.getManualQuote({ quote_no: quoteNo }))).snapshot;
}
/** 견적서에는 담은 순서대로. 화면에 보이던 금액을 함께 보내 그 사이 가격이 바뀌었으면 먼저 알린다 (FR-17) */
async function issue(list, kind) {
  const lines = list.toSorted((a, b) => a.cart_item_id - b.cart_item_id),
    ids = lines.map(i => i.cart_item_id);
  if (!lines.length) {
    toast('견적서를 발급할 물질을 선택해 주세요.');
    return;
  }
  busy.value = true;
  try {
    const { quote_no } = await api.issueManualQuote({
      customer_id: props.desk.customerId.value,
      kind,
      cart_item_ids: ids,
      items: lines.map(i => ({ product_id: i.product_id, ...i.order, expect: i.expect, shown_krw: i.amount.krw }))
    });
    selected.value = selected.value.filter(id => !ids.includes(id));
    await Promise.all([view(quote_no), props.desk.loadCart()]);
  } catch (e) {
    if (e.code === 'PRICE_CHANGED') changed.value = { list: e.changes, ids, kind };
    else toast(errMsg(e), true);
  } finally {
    busy.value = false;
  }
}
async function acceptChange() {
  const { ids, kind } = changed.value;
  changed.value = null;
  await props.desk.loadCart();
  await issue(
    rows.value.filter(i => ids.includes(i.cart_item_id)),
    kind
  );
}
async function cancelChange() {
  changed.value = null;
  await props.desk.loadCart();
  toast('변경된 금액으로 목록을 갱신했습니다.');
}
async function remove() {
  const id = asking.value.cart_item_id;
  asking.value = null;
  await props.desk.remove([id]);
}
</script>
<style scoped>
.mq-cart {
  padding: 14px 18px;
}
.mq-cart :deep(td) {
  white-space: nowrap;
}
.mq-empty {
  padding: 34px 0;
  text-align: center;
}
.mq-flow {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mq-why {
  white-space: normal;
}
.mq-foot {
  margin-top: 12px;
}
</style>
