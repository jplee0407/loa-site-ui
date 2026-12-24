<!-- 신청서의 기준 견적번호와 [견적서 보기], 다시 받은 경우 이전 견적번호 (FR-35). 구매건 자세히 보기·관리자 구매요청 상세가 함께 씀 -->
<template>
  <span v-if="!quote.quote_no" class="muted">-</span>
  <template v-else>
    <span class="q-line"
      ><span class="nw">{{ quote.quote_no }}</span>
      <button class="btn sm" type="button" id="q-view" @click="view(quote.quote_no)">견적서 보기</button></span
    >
    <small v-if="quote.prev_quote_no" class="q-line muted" id="q-prev"
      >이전 견적서
      <button class="q-link" type="button" @click="view(quote.prev_quote_no)">{{ quote.prev_quote_no }}</button></small
    >
  </template>
  <QuoteModal v-if="snapshot" :snapshot="snapshot" @close="snapshot = null" />
</template>
<script setup>
import { ref } from 'vue';
import QuoteModal from './QuoteModal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
defineProps({ quote: { type: Object, required: true } });
const snapshot = ref(null);
async function view(quote_no) {
  snapshot.value = (await run(() => api.getQuote({ quote_no }))).snapshot;
}
</script>
<style scoped>
.q-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.nw {
  white-space: nowrap;
}
.q-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--navy);
  text-decoration: underline;
  cursor: pointer;
}
</style>
