<template>
  <Modal title="업로드 완료" compact @close="finish">
    <div class="center-msg">
      <div class="big">✅</div>
      <p class="cm-key">구매신청이 접수되었습니다.</p>
      <p class="cm-sub">마이페이지 구매 이력에서 확인할 수 있습니다.</p>
    </div>
    <AfterSteps :amount="amount" />
    <template #foot><button class="btn primary" @click="finish">확인</button></template>
  </Modal>
</template>
<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import Modal from './Modal.vue';
import AfterSteps from './AfterSteps.vue';
defineProps({ amount: { type: Number, default: null } });
const emit = defineEmits(['close']);
const router = useRouter();
// [확인]과 ×: 어느 화면에서 올렸든 구매 이력으로 간다 (FR-27, 12-26)
function finish() {
  emit('close');
  router.push('/mypage');
}
onMounted(() => window.dispatchEvent(new Event('cart-changed'))); // 접수된 물질이 카트에서 빠져 머리글의 개수가 바뀐다
</script>
