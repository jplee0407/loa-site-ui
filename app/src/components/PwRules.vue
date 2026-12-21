<template>
  <ul class="pw-rules" aria-live="polite">
    <li v-for="[k, t] in R" :key="k" :class="pw ? (rules[k] ? 'ok' : 'no') : ''" :data-r="k">{{ t }}</li>
  </ul>
</template>
<script setup>
import { computed } from 'vue';
import { pwRules } from '@/api/service/member';
const props = defineProps({ pw: String, uid: String });
const R = [
  ['len', '8~20자'],
  ['alpha', '영문 포함'],
  ['digit', '숫자 포함'],
  ['special', '특수문자 포함'],
  ['space', '공백 없음'],
  ['noid', '아이디와 다르게']
];
const rules = computed(() => pwRules(props.pw || '', props.uid || ''));
</script>
