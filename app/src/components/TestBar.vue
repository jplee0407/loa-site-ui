<template>
  <div class="testbar"><div class="wrap">
    <span>테스트 버전 · 데이터: <b>{{ label }}</b> <span v-if="mode === 'readonly'">(저장하려면 토큰 필요)</span></span>
    <span><router-link to="/connect">데이터 연결</router-link> · <a :href="mockUrl" target="_blank" rel="noopener">목업 보기</a></span>
  </div></div>
</template>
<script setup>
import { computed } from 'vue';
import { dataMode, DATA_REPO } from '@/config';
const mode = dataMode();
const label = computed(() => ({ github: DATA_REPO.repo + ' (읽기·쓰기)', readonly: DATA_REPO.repo + ' (읽기 전용)', local: '이 브라우저 (로컬)', rest: '운영 API' }[mode]));
const mockUrl = '../full/index.html';
</script>
