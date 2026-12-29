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
        <tr
          v-for="l in shown.filter(x => x.grp === +g)"
          :key="l.item_cd"
          :data-item="l.item_cd"
          :class="{ chg: hot.has(l.item_cd), skip: l.off }"
        >
          <td>{{ l.name }}</td>
          <td class="center">{{ l.off ? '-' : l.cnt }}</td>
          <td class="right">{{ num(l.krw) }}<small v-if="l.off">선택 안 함</small></td>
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
import { computed, ref, watch, onUnmounted } from 'vue';
import { num } from '@/domain/format';
import { ORDER_GROUPS } from '@/domain/order';
const props = defineProps({
  lines: { type: Array, required: true },
  krw: { type: Number, required: true },
  all: { type: Array, default: () => [] }, // 모두 골랐을 때의 줄: 고르지 않은 항목을 회색으로 보여 줌
  flash: Boolean
});
const shown = computed(() =>
  props.lines
    .map(l => {
      const a = l.krw == null && props.all.find(x => x.item_cd === l.item_cd && x.krw != null);
      return a ? { ...a, off: true } : l;
    })
    .filter(l => l.krw != null)
);
// flash: 조건을 바꿔 금액이 달라진 줄을 잠깐 강조 (FR-14, 12-24)
const hot = ref(new Set());
let timer = 0;
watch(
  () => props.lines,
  (now, before) => {
    if (!props.flash) return;
    const old = Object.fromEntries(before.map(l => [l.item_cd, l.krw]));
    hot.value = new Set(now.filter(l => l.krw != null && l.krw !== old[l.item_cd]).map(l => l.item_cd));
    clearTimeout(timer);
    timer = setTimeout(() => (hot.value = new Set()), 2500);
  }
);
onUnmounted(() => clearTimeout(timer));
</script>
<style scoped>
.order-lines .right {
  text-align: right;
}
.order-lines .center {
  text-align: center;
}
tbody td {
  transition: background-color 0.6s;
}
.skip td {
  color: #94a3b8;
}
.skip small {
  display: block;
  font-size: 11.5px;
}
.chg td {
  background: #fef3c7;
  font-weight: 700;
  transition: none;
}
.og td {
  font-weight: 700;
  background: var(--tint, #f1f5f9);
}
</style>
