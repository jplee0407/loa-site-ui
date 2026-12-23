<!-- 항목별 금액 표 (FR-85): 견적서와 같은 순서 1. 참조권 비용 → 2. 행정수수료 → 3. 컨설팅 비용. 물질 상세·구매신청서가 같이 씀 -->
<template>
  <table class="grid mini order-lines">
    <thead>
      <tr>
        <th>항목</th>
        <th class="center">건수</th>
        <th class="right">금액(원)</th>
      </tr>
    </thead>
    <tbody>
      <template v-for="(nm, g) in ORDER_GROUPS" :key="g"
        ><tr v-if="lines.some(l => l.grp === +g)" class="og">
          <td colspan="3">{{ g }}. {{ nm }}</td>
        </tr>
        <tr v-for="l in lines.filter(x => x.grp === +g)" :key="l.item_cd" :data-item="l.item_cd">
          <td>{{ l.name }}</td>
          <td class="center">{{ l.krw == null ? '-' : l.cnt }}</td>
          <td class="right">{{ num(l.krw) }}</td>
        </tr></template
      >
    </tbody>
    <tfoot>
      <tr>
        <th colspan="2">합계 (부가세 별도)</th>
        <th class="right">{{ num(krw) }}원</th>
      </tr>
    </tfoot>
  </table>
</template>
<script setup>
import { num } from '@/domain/format';
import { ORDER_GROUPS } from '@/domain/order';
defineProps({ lines: { type: Array, required: true }, krw: { type: Number, required: true } });
</script>
<style scoped>
.order-lines .right {
  text-align: right;
}
.order-lines .center {
  text-align: center;
}
.og td {
  font-weight: 700;
  background: var(--tint, #f1f5f9);
}
</style>
