<template>
  <Modal title="업로드 완료" @close="$emit('close')">
    <div class="center-msg">
      <div class="big">✅</div>
      <p><b>구매신청이 접수되었습니다.</b></p>
    </div>
    <AfterSteps :amount="amount" />
    <template #foot
      ><router-link class="btn ghost" to="/mypage">구매목록</router-link
      ><button class="btn primary" @click="$emit('close')">확인</button></template
    >
  </Modal>
</template>
<script setup>
import Modal from './Modal.vue';
import AfterSteps from './AfterSteps.vue';
defineProps({ amount: { type: Number, default: null } });
defineEmits(['close']);
</script>
