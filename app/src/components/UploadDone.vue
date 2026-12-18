<template>
  <Modal title="업로드 완료" @close="$emit('close')">
    <div class="center-msg"><div class="big">✅</div><p>날인본이 담당자에게 전달되었으며,<br>담당자가 전화 또는 메일로 연락드릴 예정입니다.</p></div>
    <template #foot><router-link class="btn ghost" to="/mypage">구매목록</router-link><button class="btn primary" @click="$emit('close')">확인</button></template>
  </Modal>
</template>
<script setup>import Modal from './Modal.vue'; defineEmits(['close']);</script>
