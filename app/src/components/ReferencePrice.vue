<!-- 상품 가격 설정의 '협의체 참조권' 상자 (FR-43): 견적서에 한 줄로 합쳐지는 운영비용·시험자료·정부생산자료와 톤수별 합계 -->
<template>
  <div class="pg" id="ref-price">
    <h4>{{ LINE_NM.REF }} <small class="muted">견적서에는 ①②③을 더한 금액 한 줄로 나옵니다</small></h4>
    <div class="common" data-pg="op">
      <b
        ><i class="no">1</i>{{ operating.rows[0].n }}
        <small class="muted">한 번만 입력하면 모든 톤수에 똑같이 더해집니다</small></b
      >
      <slot :item="'OP'" :label="operating.rows[0].n" />
    </div>
    <div class="scroll">
      <table data-pg="ref">
        <thead>
          <tr>
            <th class="tonnage">톤수</th>
            <th class="operating"><i class="no">1</i>운영비용</th>
            <template v-for="(c, i) in tonnage.cols" :key="c">
              <th class="sign"></th>
              <th>
                <i class="no">{{ i + 2 }}</i>{{ c }}
              </th>
            </template>
            <th class="sign"></th>
            <th class="sum">합계<small>① + ② + ③</small></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, band) in tonnage.rows" :key="r.n">
            <th>{{ r.n }}</th>
            <td class="operating">{{ num(numeric.OP?.price_amt || 0) }}원</td>
            <template v-for="(cd, i) in r.cds" :key="cd">
              <td class="sign">+</td>
              <td :class="{ wrong: wrongItems.has(cd) }">
                <slot :item="cd" :label="priceRowName(tonnage, r, i)" />
                <small v-if="i === 0 && totals[band].testKrw != null" class="muted exchanged"
                  >약 {{ num(totals[band].testKrw) }}원 ({{ rateText(cd) }})</small
                >
              </td>
            </template>
            <td class="sign">=</td>
            <td class="sum" :data-ref-sum="band">{{ sumText(totals[band]) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="wrong.length" class="order-err" id="price-order" role="alert">
      <b>톤수가 높은 구간의 가격이 더 쌉니다. 고쳐야 저장할 수 있습니다.</b>
      <ul>
        <li v-for="x in wrong" :key="x.item">{{ x.msg }}</li>
      </ul>
    </div>
    <div v-if="gaps.length" class="order-err gap" id="price-gap" role="status">
      <b>확인해 주세요. 이대로 저장할 수 있습니다.</b>
      <ul>
        <li v-for="x in gaps" :key="x.item">{{ x.msg }}</li>
      </ul>
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { num } from '@/domain/format';
import { LINE_NM } from '@/domain/order';
import { governmentGaps, priceOrderErrors } from '@/domain/priceOrder';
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
const wrong = computed(() => priceOrderErrors(numeric.value, props.fx)),
  gaps = computed(() => governmentGaps(numeric.value)),
  wrongItems = computed(() => new Set(wrong.value.map(x => x.item)));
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
  margin-bottom: 4px;
  padding: 2px 0 6px;
  border-bottom: 1px solid #cbd5e1;
  font-size: 13.5px;
}
.common :deep(.pi) {
  width: 150px;
}
.common small {
  font-weight: 400;
}
#ref-price :deep(.pi select) {
  width: 52px;
  padding-right: 2px;
  padding-left: 6px;
}
#ref-price td :deep(.pi input) {
  padding-right: 6px;
  padding-left: 4px;
}
.wrong :deep(input) {
  border-color: #dc2626;
  background: #fef2f2;
}
.order-err {
  margin-top: 8px;
  padding: 8px 12px;
  border-left: 4px solid #dc2626;
  border-radius: 6px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
}
.order-err.gap {
  border-color: #ea580c;
  background: #fff7ed;
  color: #9a3412;
}
.order-err ul {
  margin: 4px 0 0;
  padding-left: 18px;
}
.no {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-right: 5px;
  border-radius: 50%;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
  font-style: normal;
  font-weight: 700;
}
/* 톤수마다 ① + ② + ③ = 합계 식으로 보이게. ①②③은 너비를 정하지 않아 남는 폭을 똑같이 나눈다. 아주 좁으면 옆으로 밀어 봄 */
.scroll {
  overflow-x: auto;
}
.pg table {
  min-width: 760px;
  table-layout: fixed;
}
.pg thead th {
  color: #0f172a;
  font-weight: 700;
  vertical-align: bottom;
  white-space: nowrap;
}
.pg tbody th,
.pg tbody td {
  line-height: 29px;
  vertical-align: top;
  white-space: nowrap;
}
.tonnage {
  width: 82px;
}
.pg .sign {
  width: 20px;
  padding: 2px 0;
  color: #2563eb;
  font-size: 18px;
  font-weight: 700;
  text-align: center;
}
.pg .operating,
.pg .sum {
  padding: 2px 6px;
  text-align: right;
}
.pg .sum {
  width: 23%; /* ①②③보다 조금 길게 */
}
.pg td.operating {
  background: #f8fafc;
  color: #475569;
}
.pg th.sum {
  color: #1e3a8a;
}
.pg td.sum {
  background: #f0f5ff;
  color: #1e3a8a;
  font-weight: 700;
}
.sum small {
  display: block;
  font-size: 11px;
  font-weight: 400;
}
.pg .exchanged {
  display: block;
  padding: 2px 8px 4px 0;
  font-size: 12px;
  line-height: 1.6;
  text-align: right;
}
</style>
