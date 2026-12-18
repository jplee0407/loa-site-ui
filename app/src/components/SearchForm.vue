<template>
  <form id="search-form" class="search" role="search" :style="inPage ? 'margin:0 0 6px;max-width:720px' : ''" @submit.prevent="go">
    <label for="q" class="sr" style="position:absolute;left:-9999px">검색어</label>
    <input id="q" name="q" type="search" v-model="q" aria-describedby="search-help" placeholder="CAS 번호 또는 물질명 (예: 7440-02-0, 니켈)" autocomplete="off">
    <button type="submit">검색</button>
  </form>
  <p id="search-help" class="search-help" :style="inPage ? 'text-align:left;margin-top:4px' : ''">여러 CAS 번호는 세미콜론(;)으로 구분해 한 번에 최대 5개까지 입력할 수 있습니다. 예: 7440-02-0; 108-88-3</p>
  <p id="search-msg" class="search-msg" aria-live="polite" :style="inPage ? 'text-align:left' : ''">{{ msg }}</p>
</template>
<script setup>
import { ref, watch } from 'vue'; import { useRouter, useRoute } from 'vue-router';
const props = defineProps({ inPage: Boolean });
const router = useRouter(), route = useRoute(); const q = ref(route.query.q || ''), msg = ref('');
watch(() => route.query.q, v => { q.value = v || ''; });
function go() { // FR-01: 비었거나 5개 넘으면 안내
  const s = q.value.trim(); if (!s) { msg.value = 'CAS 번호나 물질명을 입력해 주세요.'; return; }
  const n = s.split(';').map(x => x.trim()).filter(Boolean).length; if (n > 5) { msg.value = 'CAS 번호는 한 번에 최대 5개까지 입력할 수 있습니다. (지금 ' + n + '개)'; return; }
  msg.value = ''; router.push({ name: 'search', query: { q: s } });
}
</script>
