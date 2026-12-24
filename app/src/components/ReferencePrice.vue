<!-- 상품 가격 설정의 '협의체 참조권' 상자 (FR-43): 견적서에 한 줄로 합쳐지는 운영비용·시험자료·정부생산자료와 톤수별 합계 -->
<template>
  <div class="pg wide" id="ref-price">
    <h4>{{ LINE_NM.REF }} <small class="muted">아래 세 금액을 더해 견적서에 한 줄로 나옵니다</small></h4>
    <div class="common" data-pg="op">
      <b>{{ operating.rows[0].n }} <small class="muted">모든 톤수에 공통</small></b>
      <slot :item="'OP'" :label="operating.rows[0].n" />
    </div>
    <table data-pg="ref">
      <thead>
        <tr>
          <th></th>
          <th v-for="c in tonnage.cols" :key="c">{{ c }}</th>
          <th class="sum">견적서 합계<small>원화, 오늘 환율</small></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, band) in tonnage.rows" :key="r.n">
          <th>{{ r.n }}</th>
          <td v-for="(cd, i) in r.cds" :key="cd">
            <slot :item="cd" :label="priceRowName(tonnage, r, i)" />
            <small v-if="i === 0 && totals[band].testKrw != null" class="muted exchanged"
              >약 {{ num(totals[band].testKrw) }}원 ({{ rateText(cd) }})</small
            >
          </td>
          <td class="sum" :data-ref-sum="band">{{ sumText(totals[band]) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { num } from '@/domain/format';
import { LINE_NM } from '@/domain/order';
import { PRICE_GROUPS, priceRowName, referenceTotals } from '@/domain/priceGroups';
const props = defineProps({
  price: { type: Object, required: true }, // 입력 중인 가격 {항목 코드: {currency_cd, price_amt}}
  maxBand: { type: Number, required: true },
  fx: { type: Object, required: true } // 적용 환율
});
const operating = PRICE_GROUPS.find(g => g.key === 'op'),
  tonnage = PRICE_GROUPS.find(g => g.key === 'ref');
const numeric = computed(() =>
  Object.fromEntries(
    Object.entries(props.price).map(([cd, { currency_cd, price_amt }]) => {
      const digits = String(price_amt ?? '').replace(/,/g, '');
      return [cd, { currency_cd, price_amt: digits === '' ? null : Number(digits) }];
    })
  )
);
const totals = computed(() => referenceTotals(numeric.value, props.maxBand, props.fx));
const CURRENCY_NAME = { EUR: '유로', USD: '달러' };
const rateText = cd => {
  const currency = props.price[cd].currency_cd;
  return '1' + CURRENCY_NAME[currency] + ' = ' + num(props.fx[currency]) + '원';
};
const sumText = ({ state, total }) =>
  state === 'OK' ? num(total || 0) + '원' : state === 'INQUIRY' ? '별도 문의' : '판매 안 함';
</script>
<style scoped src="@/styles/price-box.css"></style>
<style scoped>
.common {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 8px;
  padding: 8px 0 12px;
  border-bottom: 1px solid #cbd5e1;
  font-size: 13.5px;
}
.common :deep(.pi) {
  width: 240px;
}
.common small {
  font-weight: 400;
}
tbody th,
tbody td {
  vertical-align: top;
}
tbody th {
  line-height: 36px;
  white-space: nowrap;
}
.exchanged {
  display: block;
  padding: 2px 8px 4px 0;
  font-size: 12px;
  text-align: right;
}
.pg.wide .sum {
  width: 130px;
  padding: 4px 10px;
  text-align: right;
  white-space: nowrap;
}
.sum small {
  display: block;
  font-weight: 400;
}
td.sum {
  background: #f0f5ff;
  color: #1e3a8a;
  font-weight: 700;
  line-height: 36px;
}
</style>
