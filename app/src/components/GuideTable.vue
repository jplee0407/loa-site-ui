<!-- 관리자 매뉴얼의 표: 첫 칸을 굵게 하고 긴 글은 줄을 바꾼다 -->
<template>
  <div class="gt">
    <table>
      <thead>
        <tr>
          <th v-for="(x, i) in head" :key="i"><GuideText :text="x" /></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in rows" :key="i">
          <td v-for="(x, k) in row" :key="k"><GuideText :text="x" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<script setup>
import GuideText from '@/components/GuideText';
defineProps({ head: { type: Array, required: true }, rows: { type: Array, required: true } });
</script>
<style scoped>
.gt {
  margin: 6px 0 16px;
  overflow-x: auto;
}
.gt table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
  line-height: 1.6;
}
.gt :is(th, td) {
  padding: 8px 12px;
  border: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
}
.gt th {
  background: #f1f5f9;
  font-weight: 700;
}
.gt td:first-child {
  min-width: 130px;
  color: #0f172a;
  font-weight: 600;
}
</style>
