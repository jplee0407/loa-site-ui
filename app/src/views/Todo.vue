<template>
  <section class="page">
    <div class="wrap">
      <h1>{{ $route.params.id || $route.meta.id }} {{ $route.meta.title }}</h1>
      <div class="empty">
        다음 단계에서 만들 화면입니다. 동작은 목업 화면을 참고하세요.<br /><br /><a
          class="btn"
          :href="mock"
          target="_blank"
          rel="noopener"
          >목업에서 보기</a
        >
      </div>
    </div>
  </section>
</template>
<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
const r = useRoute();
const mock = computed(() => '../full/' + (r.params.id || r.meta.id || 'index') + '.html');
</script>
