<template>
  <Modal title="업로드 완료" @close="$emit('close')">
    <div class="center-msg">
      <div class="big">✅</div>
      <p><b>구매신청이 접수되었습니다.</b></p>
      <p class="muted">견적 카트에서 빠지고 <b>마이페이지 구매 이력</b>으로 옮겨졌습니다.</p>
    </div>
    <AfterSteps :amount="amount" />
    <template #foot
      ><router-link class="btn ghost" to="/mypage">구매목록</router-link
      ><button class="btn primary" @click="$emit('close')">확인</button></template
    >
  </Modal>
</template>
<script setup>
import { onMounted } from 'vue';
import Modal from './Modal.vue';
import AfterSteps from './AfterSteps.vue';
defineProps({ amount: { type: Number, default: null } });
defineEmits(['close']);
onMounted(() => window.dispatchEvent(new Event('cart-changed'))); // 접수된 물질이 카트에서 빠져 머리글의 개수가 바뀐다
</script>
