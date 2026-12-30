<template>
  <div class="search-box" :class="{ 'in-page': inPage }">
    <FavoriteChips :left="inPage" @pick="addTerm" />
    <form id="search-form" class="search" role="search" @submit.prevent="go">
      <label for="q" class="sr" style="position: absolute; left: -9999px">검색어</label>
      <input
        id="q"
        name="q"
        type="search"
        :value="q"
        @input="onInput"
        aria-describedby="search-help"
        placeholder="CAS 번호 또는 물질명 (예: 7440-02-0, 니켈)"
        autocomplete="off"
      />
      <button type="submit">검색</button>
    </form>
  </div>
  <p id="search-help" class="search-help" :style="inPage ? 'text-align:left;margin-top:4px' : ''">
    세미콜론(;)으로 구분하여 최대 5개까지 검색할 수 있습니다(예: 7440-02-0;108-88-3).
  </p>
  <p id="search-msg" class="search-msg" aria-live="polite" :style="inPage ? 'text-align:left' : ''">{{ msg }}</p>
</template>
<script setup>
import { ref, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import FavoriteChips from './FavoriteChips.vue';
import { appendTerm } from '@/domain/favorites';
defineProps({ inPage: Boolean });
const router = useRouter(),
  route = useRoute();
const q = ref(route.query.q || ''),
  msg = ref('');
watch(
  () => route.query.q,
  v => {
    q.value = v || '';
  }
);
const MAX = 5; // FR-01: CAS 번호·물질명 합쳐 최대 5개
const LIMIT_MSG = '검색어는 최대 ' + MAX + '개까지 입력할 수 있습니다.';
const terms = s =>
  s
    .split(';')
    .map(x => x.trim())
    .filter(Boolean);
// 5개를 넘는 입력은 막는다: 6번째 칸을 여는 세미콜론과 붙여 넣은 6번째 이후 검색어는 잘라 낸다
function onInput(e) {
  let v = e.target.value;
  const segs = v.split(';');
  if (segs.length > MAX) {
    v = segs.slice(0, MAX).join(';');
    e.target.value = v;
    msg.value = LIMIT_MSG;
  } else if (msg.value === LIMIT_MSG && segs.length < MAX) msg.value = '';
  q.value = v;
}
/** 관심물질을 누르면 검색창에 이어 붙인다 (FR-92) */
function addTerm(cas) {
  const { text, full } = appendTerm(q.value, cas, MAX);
  q.value = text;
  msg.value = full ? LIMIT_MSG : '';
}
function go() {
  // FR-01: 비었거나 5개 넘으면 안내 (주소로 직접 들어온 경우 대비)
  const s = q.value.trim();
  if (!s) {
    msg.value = 'CAS 번호나 물질명을 입력해 주세요.';
    return;
  }
  const n = terms(s).length;
  if (n > MAX) {
    msg.value = '검색어는 최대 ' + MAX + '개까지 입력할 수 있습니다. (지금 ' + n + '개)';
    return;
  }
  msg.value = '';
  router.push({ name: 'search', query: { q: s } });
}
</script>
<style scoped>
.search-box {
  max-width: 640px;
  margin: 0 auto;
}
.search-box.in-page {
  max-width: 720px;
  margin: 0 0 6px;
}
.search-box .search {
  max-width: none;
  margin: 0;
}
</style>
