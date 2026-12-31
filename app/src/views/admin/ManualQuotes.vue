<!-- 견적 및 신청서 수기 발급 (SCR-A-18, FR-91): 사이트를 쓰지 않는 고객의 견적서와 구매신청서. 회원·견적 이력·구매요청·정산과 연결하지 않는다 -->
<template>
  <h1>견적 및 신청서 수기 발급</h1>
  <p class="muted mq-lead">
    회사정보 저장 → 물질 검색 → 견적 카트에서 견적서 발급 → 신청서 작성. 구매자 사이트와 같은 순서입니다. 회원·견적발급
    이력·구매요청·정산과는 연결되지 않습니다.
  </p>
  <div class="mq-tabs" role="tablist" aria-label="수기 발급">
    <button
      v-for="[code, name] in TABS"
      :id="'mq-tab-' + code"
      :key="code"
      type="button"
      role="tab"
      :class="{ on: tab === code }"
      :aria-selected="tab === code"
      @click="goTab(code)"
    >
      {{ name }}<i v-if="code === 'cart' && desk.cart.value.length">{{ desk.cart.value.length }}</i>
    </button>
  </div>
  <ManualDone
    v-if="quoteNo"
    :quote-no="quoteNo"
    :start-editing="editing"
    @dirty="v => (dirtyDone = v)"
    @back="closeQuote"
  />
  <template v-if="!quoteNo && (tab === 'issue' || tab === 'cart')">
    <ManualPick :customers="desk.customers.value" :customer-id="desk.customerId.value" @select="select">{{
      tab === 'issue'
        ? '고객사를 고르면 회사정보와 카트를 불러옵니다. 모든 관리자가 함께 봅니다'
        : '이 고객사의 카트입니다'
    }}</ManualPick>
    <ManualCart v-if="tab === 'cart'" :desk="desk" @open="open" @search="tab = 'issue'" />
  </template>
  <ManualForm v-show="!quoteNo && tab === 'issue'" :desk="desk" @dirty="v => (dirtyForm = v)" @cart="tab = 'cart'" />
  <ManualHistory
    v-if="!quoteNo && (tab === 'quote' || tab === 'app')"
    v-model:tab="tab"
    v-model:search="search"
    @open="open"
  />
</template>
<script setup>
import { onMounted, ref } from 'vue';
import ManualCart from '@/components/manual/ManualCart.vue';
import ManualDone from '@/components/manual/ManualDone.vue';
import ManualForm from '@/components/manual/ManualForm.vue';
import ManualHistory from '@/components/manual/ManualHistory.vue';
import ManualPick from '@/components/manual/ManualPick.vue';
import { LEAVE_MSG, useDirty } from '@/composables/adminTabs';
import { useManualDesk } from '@/composables/manualDesk';
import { recentMonths } from '@/domain/manualQuote';

const TABS = [
  ['issue', '견적 발급'],
  ['cart', '견적 카트'],
  ['quote', '견적서 이력'],
  ['app', '신청서 이력']
];
const desk = useManualDesk();
const tab = ref('issue'),
  search = ref({ q: '', ...recentMonths(3) }), // 이력에서 조회한 조건
  quoteNo = ref(''), // 열어 둔 견적서(신청서 작성). 없으면 빈 글자
  editing = ref(false),
  dirtyForm = ref(false),
  dirtyDone = ref(false);
useDirty(() => dirtyForm.value || dirtyDone.value);
onMounted(() => desk.loadCustomers());

/** 다른 고객사로. 고치던 회사정보가 있으면 먼저 묻고, 그만두면 고르는 칸을 되돌린다 */
function select(id, undo = () => {}) {
  if (dirtyForm.value && !confirm(LEAVE_MSG + ' 고객사를 바꿀까요?')) return undo();
  desk.select(id);
}
/** 발급한 견적서로 신청서를 만드는 화면. edit: 이미 만든 신청서를 고치러 왔는지 */
function open(no, edit = false) {
  quoteNo.value = no;
  editing.value = edit;
  dirtyDone.value = false;
  window.scrollTo(0, 0);
}
function closeQuote() {
  if (dirtyDone.value && !confirm(LEAVE_MSG + ' 신청서 작성을 닫을까요?')) return false;
  dirtyDone.value = false;
  quoteNo.value = '';
  return true;
}
/** 신청서를 작성하던 중이면 닫고 그 탭으로 간다. 저장하지 않은 내용이 있으면 먼저 묻는다 */
function goTab(code) {
  if (!quoteNo.value || closeQuote()) tab.value = code;
}
</script>
<style scoped>
.mq-lead {
  margin: -6px 0 10px;
  font-size: 13.5px;
}
.mq-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  border-bottom: 2px solid #cbd5e1;
}
.mq-tabs button {
  padding: 9px 18px;
  border: 0;
  border-radius: 8px 8px 0 0;
  background: #e2e8f0;
  color: #475569;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.mq-tabs .on {
  background: #1e3a8a;
  color: #fff;
}
.mq-tabs i {
  margin-left: 6px;
  padding: 1px 8px;
  border-radius: 99px;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
  font-style: normal;
}
</style>
