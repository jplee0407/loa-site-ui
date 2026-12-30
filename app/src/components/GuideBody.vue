<!-- 관리자 매뉴얼의 본문: 줄 앞의 표시로 모양을 정한다(표시는 content/adminGuide/index.js). 글자로만 그린다(v-html 안 씀) -->
<template>
  <div class="mb">
    <template v-for="(b, i) in blocks" :key="i">
      <h3 v-if="b.kind === 'h'"><GuideText :text="b.lines[0]" /></h3>
      <ol v-else-if="b.kind === 'ol'">
        <li v-for="x in b.lines" :key="x"><GuideText :text="x" /></li>
      </ol>
      <ul v-else-if="b.kind === 'ul'">
        <li v-for="x in b.lines" :key="x"><GuideText :text="x" /></li>
      </ul>
      <GuideTable v-else-if="b.kind === 'table'" :head="cells(b.lines[0])" :rows="b.lines.slice(1).map(cells)" />
      <p v-else-if="b.kind === 'warn'" class="mb-warn">
        <b>주의</b><span><GuideText :text="b.lines[0]" /></span>
      </p>
      <p v-else><GuideText :text="b.lines[0]" /></p>
    </template>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import GuideTable from '@/components/GuideTable.vue';
import GuideText from '@/components/GuideText';
const props = defineProps({ text: { type: String, required: true } });
const MARKS = [
  ['h', /^# /],
  ['ol', /^\d+\. /],
  ['ul', /^- /],
  ['warn', /^! /],
  ['table', /^\|/]
];
const JOINED = ['ol', 'ul', 'table']; // 이어진 줄을 한 묶음으로 그린다
const cells = line =>
  line
    .replace(/\|\s*$/, '')
    .split('|')
    .map(x => x.trim());
const blocks = computed(() => {
  const out = [];
  for (const line of props.text.split('\n').filter(x => x.trim())) {
    const [kind, mark] = MARKS.find(m => m[1].test(line)) || ['p', /^/];
    const text = line.replace(mark, ''),
      last = out.at(-1);
    if (last && last.kind === kind && JOINED.includes(kind)) last.lines.push(text);
    else out.push({ kind, lines: [text] });
  }
  return out;
});
</script>
<style scoped>
.mb {
  font-size: 14px;
  line-height: 1.75;
}
.mb h3 {
  margin: 26px 0 8px;
  font-size: 16px;
  color: var(--navy);
}
.mb p {
  margin: 0 0 10px;
}
.mb ol,
.mb ul {
  margin: 0 0 10px;
  padding-left: 0;
  list-style: none;
  counter-reset: n;
}
.mb li {
  position: relative;
  margin: 6px 0;
  padding-left: 32px;
}
.mb ol li::before {
  counter-increment: n;
  content: counter(n);
  position: absolute;
  left: 0;
  top: 1px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--navy);
  color: #fff;
  font-size: 12px;
  line-height: 22px;
  text-align: center;
}
.mb ul li::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 10px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #64748b;
}
.mb-warn {
  display: flex;
  gap: 10px;
  margin: 14px 0 !important;
  padding: 10px 14px;
  border-radius: 8px;
  background: #fff7ed;
  color: #9a3412;
}
.mb-warn > b {
  flex: none;
}
</style>
