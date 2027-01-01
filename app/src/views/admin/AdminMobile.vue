<template>
  <div class="a-login">
    <div class="card" id="amobile">
      <h1 style="display: flex; align-items: center; gap: 10px; font-size: 22px; margin: 0 0 14px">
        <span><b style="color: #2563eb">LOA</b>HUB 관리자</span><DevMark />
      </h1>
      <div class="center-msg">
        <div class="big">💻</div>
        <h2 style="font-size: 18px; margin: 6px 0 8px">관리자 화면은 PC(노트북)에서 이용해 주세요</h2>
        <p class="muted" style="font-size: 14px; line-height: 1.7; margin: 0">
          보안을 위해 휴대폰에서는 관리자 화면을 이용할 수 없습니다.<br />회사 밖에서도 노트북으로 접속하면 메일
          인증코드로 로그인할 수 있습니다.
        </p>
      </div>
    </div>
  </div>
</template>
<script setup>
import { onMounted } from 'vue';
import DevMark from '@/components/DevMark.vue';
import { setBodyClass } from '@/composables/body';
onMounted(() => setBodyClass('c-blue'));
</script>
