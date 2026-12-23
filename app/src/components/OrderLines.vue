<!-- 항목별 금액 표 (FR-85): 견적서와 같은 순서(고른 조건에 해당하는 항목만, 12-23) 1. 참조권 비용 → 2. 행정수수료 → 3. 컨설팅 비용. 물질 상세·구매신청서가 같이 씀 -->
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
        ><tr v-if="shown.some(l => l.grp === +g)" class="og">
          <td colspan="3">{{ g }}. {{ nm }}</td>
        </tr>
        <tr v-for="l in shown.filter(x => x.grp === +g)" :key="l.item_cd" :data-item="l.item_cd">
          <td>{{ l.name }}</td>
          <td class="center">{{ l.cnt }}</td>
          <td class="right">{{ num(l.krw) }}</td>
        </tr></template
      >
      <tr v-if="!shown.length">
        <td colspan="3" class="muted">해당하는 비용이 없습니다. 필요한 항목을 골라 주세요.</td>
      </tr>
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
import { computed } from 'vue';
import { num } from '@/domain/format';
import { ORDER_GROUPS } from '@/domain/order';
const props = defineProps({ lines: { type: Array, required: true }, krw: { type: Number, required: true } });
const shown = computed(() => props.lines.filter(l => l.krw != null));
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
