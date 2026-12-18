<template>
  <section class="wrap" style="padding:40px 20px"><div class="empty"><b>{{ $route.meta.id }} {{ $route.meta.title }}</b><br>다음 단계에서 만들 화면입니다. 동작 기준은 목업 화면을 참고하세요.<br><br><a :href="mock" target="_blank" rel="noopener">목업에서 보기</a></div></section>
</template>
<script setup>
import { computed } from 'vue'; import { useRoute } from 'vue-router';
const r = useRoute(); const mock = computed(() => '../full/' + (r.meta.id || 'index') + '.html');
</script>
