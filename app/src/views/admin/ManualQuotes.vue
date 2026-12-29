<!-- 견적 수기 발급 (SCR-A-18, FR-91): 사이트를 쓰지 않는 고객의 견적서와 구매신청서. 회원·견적 이력·구매요청·정산과 연결하지 않는다 -->
<template>
  <div class="mq-top">
    <h1>견적 수기 발급</h1>
    <button v-if="step === 'list'" class="btn primary" id="mq-new" @click="step = 'form'">+ 새로 발급</button>
  </div>
  <p class="muted mq-lead">
    사이트를 쓰지 않는 고객에게 담당자가 견적서와 구매신청서를 만들어 전달합니다. 회원·견적 이력·구매요청·정산과
    연결되지 않습니다.
  </p>
  <TestNote v-if="step !== 'list'" class="mq-test"
    >이 사이트의 자료는 공개됩니다. 실제 고객의 회사 정보와 연락처를 넣지 마세요.</TestNote
  >
  <ManualHistory v-if="step === 'list'" v-model:tab="tab" v-model:search="search" @open="open" />
  <ManualForm v-else-if="step === 'form'" @dirty="v => (dirty = v)" @back="toList" @issued="open" />
  <ManualDone v-else :quote-no="quoteNo" :start-editing="editing" @dirty="v => (dirty = v)" @back="toList" />
</template>
<script setup>
import { ref } from 'vue';
import ManualDone from '@/components/manual/ManualDone.vue';
import ManualForm from '@/components/manual/ManualForm.vue';
import ManualHistory from '@/components/manual/ManualHistory.vue';
import TestNote from '@/components/TestNote.vue';
import { LEAVE_MSG, useDirty } from '@/composables/adminTabs';
import { recentMonths } from '@/domain/manualQuote';

const step = ref('list'), // list 이력 / form 새로 발급 / done 발급한 뒤
  tab = ref('quote'),
  search = ref({ q: '', ...recentMonths(3) }),
  quoteNo = ref(''),
  editing = ref(false),
  dirty = ref(false);
useDirty(() => dirty.value);

/** 발급한 견적서 화면. edit: 이미 만든 신청서를 고치러 왔는지 */
function open(no, edit = false) {
  quoteNo.value = no;
  editing.value = edit;
  dirty.value = false;
  step.value = 'done';
  window.scrollTo(0, 0);
}
function toList() {
  if (dirty.value && !confirm(LEAVE_MSG + ' 목록으로 갈까요?')) return;
  dirty.value = false;
  step.value = 'list';
}
</script>
<style scoped>
.mq-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.mq-lead {
  margin: -6px 0 12px;
  font-size: 13.5px;
}
.mq-test {
  margin-bottom: 12px;
}
</style>
