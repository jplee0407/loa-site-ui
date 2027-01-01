<template><div v-html="html" @click="anchor"></div></template>
<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { termsPage, privacyPage } from '@/content/legal';
const route = useRoute();
const html = computed(() => (route.meta.page === 'privacy' ? privacyPage : termsPage));
function anchor(e) {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute('href').startsWith('#/')) return;
  e.preventDefault();
  const t = document.getElementById(a.getAttribute('href').slice(1));
  if (t) t.scrollIntoView({ behavior: 'smooth' });
}
</script>
