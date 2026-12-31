<!-- 긴 화면의 바로가기 (FR-41): 붙어 있는 제목 줄 안에 한 줄로 두고, 누르면 그 구분으로 이동, 지금 보는 구분을 강조 -->
<template>
  <nav class="secnav" aria-label="화면 안 바로가기">
    <a
      v-for="(x, i) in items"
      :key="x.id"
      :href="'#' + x.id"
      :class="{ on: x.id === cur }"
      :aria-current="x.id === cur || undefined"
      @click.prevent="go(x.id)"
      ><b>{{ i + 1 }}</b
      >{{ x.t }}</a
    >
  </nav>
</template>
<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
const props = defineProps({ items: { type: Array, required: true } }); // [{ id, t }]
const cur = ref(props.items[0].id);
const LINE = 180; // 화면 위에서 이 높이를 지난 마지막 구분이 '지금 보는 구분'
let hold = 0; // 눌러서 이동하는 동안에는 누른 구분을 유지
function onScroll() {
  if (Date.now() < hold) return;
  const seen = props.items.filter(x => {
    const e = document.getElementById(x.id);
    return e && e.getBoundingClientRect().top <= LINE;
  });
  const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  cur.value = (bottom ? props.items.at(-1) : seen.at(-1) || props.items[0]).id;
}
function go(id) {
  cur.value = id;
  hold = Date.now() + 900;
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
}
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', onScroll));
</script>
<style scoped>
.secnav {
  display: flex;
  gap: 2px;
  margin-left: 10px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: #fff;
}
.secnav a {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 7px;
  color: #475569;
  font-size: 12.5px;
  text-decoration: none;
  white-space: nowrap;
}
.secnav b {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #e2e8f0;
  color: #334155;
  font-size: 11px;
}
.secnav a:hover,
.secnav a.on {
  background: var(--tint);
}
.secnav a.on {
  color: var(--navy);
  font-weight: 700;
}
.secnav a.on b {
  background: var(--navy);
  color: #fff;
}
</style>
