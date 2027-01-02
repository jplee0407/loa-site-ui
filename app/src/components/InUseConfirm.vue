<!-- 다른 기기에서 사용 중인 아이디로 로그인할 때 확인 (NFR-12). 계속하면 먼저 쓰던 기기가 로그아웃된다 -->
<template>
  <Modal title="다른 기기에서 사용 중" compact @close="$emit('close')">
    <p id="in-use" style="margin: 0; white-space: pre-line">{{ message }}</p>
    <template #foot
      ><button class="btn ghost" type="button" @click="$emit('close')">취소</button
      ><button class="btn primary" id="in-use-ok" type="button" @click="$emit('ok')">계속 로그인</button></template
    >
  </Modal>
</template>
<script setup>
import Modal from './Modal.vue';
defineProps({ message: { type: String, required: true } });
defineEmits(['close', 'ok']);
</script>
