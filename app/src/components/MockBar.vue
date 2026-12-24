<template>
  <div v-if="IS_TEST" class="mock-bar" data-prerender-skip>
    <b>{{ $route.meta.id || '' }}</b><span>{{ $route.meta.title || '' }}</span>
    <span class="mode">데이터: {{ label }}</span>
    <router-link to="/connect">데이터 연결</router-link>
    <a :href="mockUrl" target="_blank" rel="noopener">목업</a>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { dataMode, IS_TEST } from '@/config';
const route = useRoute();
const label = { github: '저장소(읽기·쓰기)', readonly: '저장소(읽기 전용)', local: '로컬', rest: '노트북 서버' }[
  dataMode()
];
const mockUrl = computed(() => '../full/' + (route.meta.mock || route.meta.id || 'index') + '.html');
</script>
