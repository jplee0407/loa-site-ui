<template><div v-html="html" @click="anchor"></div></template>
<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import terms from '@/views/static/terms.html?raw';
import privacy from '@/views/static/privacy.html?raw';
const route = useRoute();
const html = computed(() => (route.meta.page === 'privacy' ? privacy : terms));
function anchor(e) {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute('href').startsWith('#/')) return;
  e.preventDefault();
  const t = document.getElementById(a.getAttribute('href').slice(1));
  if (t) t.scrollIntoView({ behavior: 'smooth' });
}
</script>
