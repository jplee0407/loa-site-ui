<!-- 공지 팝업 (SCR-P-03, FR-08, CFG-10): 게시 기간·공개 대상에 맞는 팝업 공지를 최대 8개 바둑판식으로 -->
<template>
  <div id="notice-layer" class="notice-layer" :hidden="!pops.length" :style="{ '--cols': cols }">
    <section v-for="n in pops" :key="n.notice_id" class="notice" role="dialog" :aria-labelledby="'np' + n.notice_id">
      <h2 :id="'np' + n.notice_id">{{ n.title }}</h2>
      <div class="body">
        <p>{{ n.content }}</p>
      </div>
      <div class="foot">
        <button type="button" @click="hideToday(n)">오늘 하루 보지 않기</button
        ><button type="button" @click="close(n)">닫기</button>
      </div>
    </section>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/api';
const MAX = 8;
const pops = ref([]);
const today = new Date().toISOString().slice(0, 10);
const key = n => 'loa.notice.hide.' + n.notice_id;
const cols = computed(() => {
  const n = pops.value.length;
  return n <= 4 ? Math.max(n, 1) : Math.ceil(n / 2);
});
onMounted(async () => {
  if (window.__PRERENDER__) return;
  try {
    pops.value = (await api.listNotices({}))
      .filter(n => n.popup_on && localStorage.getItem(key(n)) !== today)
      .slice(0, MAX);
  } catch (e) {
    /* */
  }
});
function close(n) {
  pops.value = pops.value.filter(x => x !== n);
}
function hideToday(n) {
  try {
    localStorage.setItem(key(n), today);
  } catch (e) {}
  close(n);
}
</script>
