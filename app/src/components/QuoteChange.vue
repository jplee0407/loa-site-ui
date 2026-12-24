<!-- 신청서에서 조건을 바꿨을 때: 기존 견적서와 바뀐 내용을 나란히 보여 주고 견적서를 다시 받게 함 (FR-24, 12-24) -->
<template>
  <section class="q-change" id="q-change" aria-labelledby="q-change-title">
    <h3 id="q-change-title">견적서와 조건이 달라졌습니다</h3>
    <p>견적서를 다시 받아야 신청서를 저장할 수 있습니다. 기존 견적서({{ quoteNo }})는 견적 이력에 그대로 남습니다.</p>
    <div class="grid-wrap">
      <table class="grid">
        <thead>
          <tr>
            <th>항목</th>
            <th class="right">기존 견적서</th>
            <th class="right">변경 내용</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in conditions" :key="c.name" class="chg">
            <td>{{ c.name }}</td>
            <td class="right">{{ c.before }}</td>
            <td class="right">
              <b>{{ c.after }}</b>
            </td>
          </tr>
          <tr v-for="l in amounts" :key="l.item_cd" :class="{ chg: l.tag }" :data-item="l.item_cd">
            <td>
              {{ l.name }} <span v-if="l.tag" class="tag">{{ l.tag }}</span>
            </td>
            <td class="right nw">{{ won(l.before) }}</td>
            <td class="right nw">{{ won(l.after) }}</td>
          </tr>
        </tbody>
        <tfoot v-if="next">
          <tr>
            <th>합계 (부가세 별도)</th>
            <th class="right nw">{{ won(base.krw) }}</th>
            <th class="right nw" id="q-change-sum">{{ won(next.krw) }}</th>
          </tr>
        </tfoot>
      </table>
    </div>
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
import { changedAmounts, changedConditions } from '@/domain/quoteChange';
const props = defineProps({
  quoteNo: { type: String, required: true },
  product: { type: Object, required: true }, // 금액 규칙에 쓰는 물질 정보
  base: { type: Object, required: true }, // 기존 견적서의 조건과 금액
  order: { type: Object, required: true }, // 신청서에서 바꾼 조건
  next: { type: Object, default: null }, // 오늘 가격으로 계산한 금액(계산 중이면 null)
  busy: Boolean
});
defineEmits(['requote']);
const conditions = computed(() => changedConditions(props.product, props.base, props.order));
const amounts = computed(() => (props.next ? changedAmounts(props.base.lines, props.next.lines) : []));
const won = v => (v == null ? '-' : num(v) + '원');
</script>
<style scoped>
.q-change {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid #fdba74;
  border-radius: 10px;
  background: #fff7ed;
}
h3 {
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
table {
  width: 100%;
  min-width: 0;
  background: #fff;
}
/* 공통 표는 줄을 바꾸지 않으므로(full.css) 항목 이름 칸만 줄을 바꿔 휴대폰에서도 옆으로 넘치지 않게 */
td:first-child,
th:first-child {
  white-space: normal !important;
}
.right {
  text-align: right;
}
.nw {
  white-space: nowrap;
}
.chg td {
  background: #fef3c7;
}
@media (max-width: 600px) {
  .q-change {
    padding: 10px;
  }
  td,
  th {
    padding-left: 6px !important;
    padding-right: 6px !important;
    font-size: 12.5px !important;
  }
}
</style>
