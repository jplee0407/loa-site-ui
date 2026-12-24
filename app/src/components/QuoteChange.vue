<!-- 신청서의 조건이 견적서와 달라졌을 때 (FR-24): 기존 견적서와 변경 내용을 나란히 보여 주고 견적서를 다시 받게 함 -->
<template>
  <section class="q-change" id="q-change" aria-labelledby="q-change-title">
    <div class="q-head">
      <h4 id="q-change-title">견적서와 조건이 달라졌습니다</h4>
      <button class="btn sm" type="button" @click="$emit('view')">기존 견적서 보기</button>
    </div>
    <p>견적서를 다시 받아야 신청서를 저장할 수 있습니다. 기존 견적서({{ quoteNo }})는 견적 이력에 그대로 남습니다.</p>
    <table class="sheet">
      <thead>
        <tr>
          <th>항목</th>
          <th class="right">기존 견적서</th>
          <th class="right">변경 내용</th>
        </tr>
      </thead>
      <tbody>
        <tr class="group">
          <td colspan="3">바뀐 조건</td>
        </tr>
        <tr v-for="c in conditions" :key="c.name" class="changed">
          <td>{{ c.name }}</td>
          <td class="right wrap">{{ c.before }}</td>
          <td class="right wrap">
            <b>{{ c.after }}</b>
          </td>
        </tr>
      </tbody>
      <tbody v-for="g in groups" :key="g.no">
        <tr class="group">
          <td colspan="3">{{ g.no }}. {{ g.name }}</td>
        </tr>
        <tr v-for="l in g.lines" :key="l.item_cd" :class="{ changed: l.tag }" :data-item="l.item_cd">
          <td>
            {{ l.name }} <span v-if="l.tag" class="tag">{{ l.tag }}</span>
          </td>
          <td class="right">{{ won(l.before) }}</td>
          <td class="right">{{ won(l.after) }}</td>
        </tr>
      </tbody>
      <tfoot v-if="next">
        <tr>
          <th>견적금액 <small>부가세 별도</small></th>
          <th class="right">{{ won(base.krw) }}</th>
          <th class="right" id="q-change-sum">{{ won(next.krw) }}</th>
        </tr>
        <tr class="due">
          <th>청구 금액 <small>부가세 포함</small></th>
          <th colspan="2" class="right fixed-later">견적서를 다시 받으면 확정됩니다</th>
        </tr>
      </tfoot>
    </table>
    <p class="muted small">
      새 견적서에는 오늘의 가격과 환율을 적용하므로, 바꾸지 않은 항목의 금액도 달라질 수 있습니다.
    </p>
    <div class="btns end">
      <button class="btn primary" type="button" :disabled="busy || !next" @click="$emit('requote')">
        변경한 내용으로 견적서 다시 받기
      </button>
    </div>
  </section>
</template>
<script setup>
import { computed } from 'vue';
import { num } from '@/domain/format';
import { orderProduct } from '@/domain/docs-v2';
import { ORDER_GROUPS } from '@/domain/order';
import { changedAmounts, changedConditions } from '@/domain/quoteChange';
const props = defineProps({
  quoteNo: { type: String, required: true },
  material: { type: Object, required: true },
  base: { type: Object, required: true }, // 기준 견적서의 조건과 금액
  order: { type: Object, required: true }, // 신청서의 지금 조건
  next: { type: Object, default: null }, // 바꾼 조건을 오늘 가격으로 계산한 금액(계산 중이면 null)
  busy: Boolean
});
defineEmits(['requote', 'view']);
const conditions = computed(() => changedConditions(orderProduct(props.material), props.base, props.order));
const groups = computed(() => {
  const lines = props.next ? changedAmounts(props.base.lines, props.next.lines) : [];
  return Object.entries(ORDER_GROUPS)
    .map(([no, name]) => ({ no, name, lines: lines.filter(l => l.grp === Number(no)) }))
    .filter(g => g.lines.length);
});
const won = v => (v == null ? '-' : num(v) + '원');
</script>
<style scoped>
.q-change {
  padding: 12px 16px;
  border: 1px solid #fdba74;
  border-radius: 10px;
  background: #fff7ed;
}
.q-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 4px 12px;
}
h4 {
  margin: 0;
  font-size: 16px;
  color: #c2410c;
}
p {
  margin: 4px 0 8px;
  font-size: 14px;
}
.small {
  margin: 8px 0;
  font-size: 13px;
}
.changed td {
  background: #fef3c7;
}
.wrap,
.fixed-later {
  white-space: normal;
}
.fixed-later {
  font-size: 14px;
}
@media (max-width: 600px) {
  .q-change {
    padding: 10px 8px;
  }
  .q-change .sheet th,
  .q-change .sheet td {
    padding-left: 5px;
    padding-right: 5px;
    font-size: 13px;
  }
}
</style>
