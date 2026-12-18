<template>
  <router-view />
  <div v-if="ui.toast" class="toast" :class="{ err: ui.toastErr }" role="status">{{ ui.toast }}</div>
</template>
<script setup>
import { ui } from '@/composables/ui';
</script>
