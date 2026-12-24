<!-- 신청서 아래쪽의 기준 견적서 내용 (FR-24). 조건을 바꾸지 않아도 늘 보이고, 바꾸면 변경 내용을 나란히 보여 주며 견적서를 다시 받게 함 -->
<template>
  <section class="q-panel" :class="{ changed }" :id="changed ? 'q-change' : 'q-panel'" aria-labelledby="q-panel-title">
    <div class="q-head">
      <h3 id="q-panel-title">{{ changed ? '견적서와 조건이 달라졌습니다' : '기준 견적서 내용' }}</h3>
      <button class="btn sm" type="button" @click="$emit('view')">견적서 보기</button>
    </div>
    <p v-if="changed">
      견적서를 다시 받아야 신청서를 저장할 수 있습니다. 기존 견적서({{ quoteNo }})는 견적 이력에 그대로 남습니다.
    </p>
    <p v-else>{{ quoteNo }} · {{ bandText(base) }} · 용도 {{ base.uses }}개 · 소비자 용도 {{ cuText(base.cu) }}</p>
    <p v-if="hasQuoteOnly" class="legend">
      <span class="only">견적서에만</span> 표시가 있는 항목은 신청서 양식에 없어 견적서에서만 확인할 수 있습니다.
    </p>
    <div class="grid-wrap">
      <table class="grid">
        <thead>
          <tr>
            <th>항목</th>
            <th class="right">{{ changed ? '기존 견적서' : '건수' }}</th>
            <th class="right">{{ changed ? '변경 내용' : '견적금액' }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="changed">
            <tr v-for="c in conditions" :key="c.name" class="chg">
              <td>{{ c.name }}</td>
              <td class="right">{{ c.before }}</td>
              <td class="right">
                <b>{{ c.after }}</b>
              </td>
            </tr>
          </template>
          <tr
            v-for="l in lines"
            :key="l.item_cd"
            :class="{ chg: l.tag, 'only-row': l.mark && !l.tag }"
            :data-item="l.item_cd"
          >
            <td>
              {{ l.name }} <span v-if="l.tag" class="tag">{{ l.tag }}</span>
              <span v-if="l.mark" class="only">{{ MARK[l.mark] }}</span>
              <small v-if="l.item_cd === 'REF' && hasGovernmentData" class="gov"
                >정부생산자료 참조권 포함 <span class="only">견적서에만</span></small
              >
            </td>
            <td class="right nw">{{ changed ? won(l.before) : l.cnt }}</td>
            <td class="right nw">{{ won(l.after) }}</td>
          </tr>
        </tbody>
        <tfoot v-if="total != null">
          <tr>
            <th>합계 (부가세 별도)</th>
            <th class="right nw">{{ changed ? won(base.krw) : '' }}</th>
            <th class="right nw" :id="changed ? 'q-change-sum' : 'q-panel-sum'">{{ won(total) }}</th>
          </tr>
        </tfoot>
      </table>
    </div>
    <p v-if="!changed && stampKrw" class="muted small">
      위 신청 금액 합계보다 정부수입인지 {{ won(stampKrw) }}만큼 많습니다. 청구는 견적서 금액에 부가세 10%를 더한
      금액입니다.
    </p>
    <template v-if="changed">
      <p class="muted small">
        새 견적서에는 오늘의 가격과 환율을 적용하므로, 바꾸지 않은 항목의 금액도 달라질 수 있습니다.
      </p>
      <div class="btns end">
        <button class="btn primary" type="button" :disabled="busy || !next" @click="$emit('requote')">
          변경한 내용으로 견적서 다시 받기
        </button>
      </div>
    </template>
  </section>
</template>
<script setup>
import { computed } from 'vue';
import { num } from '@/domain/format';
import { orderProduct, pricesOf } from '@/domain/docs-v2';
import { bandText, cuText } from '@/domain/order';
import { changedAmounts, changedConditions, formMark } from '@/domain/quoteChange';
const props = defineProps({
  quoteNo: { type: String, required: true },
  material: { type: Object, required: true },
  base: { type: Object, required: true }, // 기준 견적서의 조건과 금액
  order: { type: Object, required: true }, // 신청서의 지금 조건
  changed: Boolean, // 조건이 견적서와 달라졌는지
  next: { type: Object, default: null }, // 바꾼 조건을 오늘 가격으로 계산한 금액(계산 중이면 null)
  busy: Boolean
});
defineEmits(['requote', 'view']);
const MARK = { NONE: '견적서에만', AMOUNT: '금액은 견적서에만' };
const conditions = computed(() => changedConditions(orderProduct(props.material), props.base, props.order));
const form = computed(() => ({
  kcia: !!props.material.kcia,
  reg: props.base.reg,
  hide: props.material.app?.hide || []
}));
const lines = computed(() => {
  if (props.changed && !props.next) return [];
  const list = props.changed
    ? changedAmounts(props.base.lines, props.next.lines)
    : props.base.lines.filter(l => l.krw != null).map(l => ({ ...l, after: l.krw, tag: '' }));
  return list.map(l => ({ ...l, mark: formMark(l.item_cd, form.value) }));
});
const total = computed(() => (props.changed ? props.next?.krw : props.base.krw));
const stampKrw = computed(() => props.base.lines.find(l => l.item_cd === 'STAMP')?.krw || 0);
// 후발등록의 협의체 참조권 금액에는 신청서 양식에 없는 정부생산자료 가격이 들어 있을 수 있음
const hasGovernmentData = computed(() => {
  const band = (props.changed ? props.order : props.base).band;
  return props.base.reg === 'NEW' && Number(pricesOf(props.material)['G' + band]?.price_amt) > 0;
});
const hasQuoteOnly = computed(() => hasGovernmentData.value || lines.value.some(l => l.mark));
const won = v => (v == null ? '-' : num(v) + '원');
</script>
<style scoped>
.q-panel {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid #bae6fd;
  border-radius: 10px;
  background: #f0f9ff;
}
.q-panel.changed {
  border-color: #fdba74;
  background: #fff7ed;
}
.q-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 4px 12px;
}
h3 {
  margin: 0;
  font-size: 16px;
  color: #0369a1;
}
.changed h3 {
  color: #c2410c;
}
p {
  margin: 4px 0 8px;
  font-size: 14px;
}
.small {
  margin: 8px 0 0;
  font-size: 13px;
}
.changed .small {
  margin-bottom: 8px;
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
/* 신청서에 없는 항목: 줄 색과 이름표로 알아보게 */
.only-row td {
  background: #f5f3ff;
}
.only {
  display: inline-block;
  padding: 0 8px;
  border-radius: 999px;
  background: #6d28d9;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.gov {
  display: block;
  margin-top: 2px;
  color: var(--muted);
}
@media (max-width: 600px) {
  .q-panel {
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
