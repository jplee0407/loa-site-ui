<!-- 신청서 ③ 금액 확인: 견적서와 같은 구분·금액 옆에 구매신청서 [별지 2] 표시를 나란히 (FR-24) -->
<template>
  <div id="amounts">
    <table class="sheet amount">
      <thead>
        <tr>
          <th>구매항목</th>
          <th>톤수구간</th>
          <th class="right">{{ quoted ? '견적서 금액' : '예상 금액' }}</th>
          <th class="right form-cost">구매신청서<br />[별지 2] 표시</th>
        </tr>
      </thead>
      <tbody v-for="g in groups" :key="g.no">
        <tr class="group">
          <td colspan="4">{{ g.no }}. {{ g.name }}</td>
        </tr>
        <tr v-for="l in g.lines" :key="l.item_cd" :data-item="l.item_cd">
          <td>
            {{ l.label.name }}
            <small v-if="l.label.note">{{ l.label.note }}</small>
            <small v-if="l.item_cd === 'REF' && unlisted">[별지 2]에 없는 자료 비용 포함</small>
          </td>
          <td>{{ l.label.bandName }}</td>
          <td class="right">
            {{ won(l.krw) }}
            <small v-if="l.cnt > 1">{{ won(l.unit) }} × {{ l.cnt }}</small>
            <small class="on-phone" :class="{ diff: !l.form.same }"
              ><template v-if="l.form.same">[별지 2] 금액 같음</template
              ><template v-else
                >[별지 2] <span v-for="t in l.form.texts" :key="t">{{ t }}</span></template
              ></small
            >
          </td>
          <td class="right form-cost" :class="{ diff: !l.form.same }">
            <template v-if="l.form.same">금액 같음</template
            ><template v-else
              ><span v-for="t in l.form.texts" :key="t">{{ t }}</span></template
            >
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th colspan="2">
            {{ quoted ? '견적금액' : '예상 견적금액' }} <small v-if="quoted">견적서 합계와 같음</small>
          </th>
          <th class="right" id="amount-sum">{{ won(krw) }}</th>
          <th class="right form-cost">없음</th>
        </tr>
        <tr class="vat">
          <th colspan="2">부가세 10%</th>
          <th class="right">+ {{ won(withVat(krw) - krw) }}</th>
          <th class="right form-cost">없음</th>
        </tr>
        <tr class="due">
          <th colspan="2">{{ quoted ? '청구 금액' : '예상 청구 금액' }} <small>부가세 포함</small></th>
          <th class="right" id="amount-due">{{ won(withVat(krw)) }}</th>
          <th class="right form-cost">없음</th>
        </tr>
      </tfoot>
    </table>
    <div class="foot">
      <p>
        <b>청구는 견적서 금액으로 합니다.</b><br />구매신청서 [별지 2]는 정해진 양식이라 합계와 일부 금액이 나오지
        않습니다.
      </p>
      <button v-if="quoted" class="btn sm" type="button" @click="$emit('view')">견적서 원본 보기</button>
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { num, withVat } from '@/domain/format';
import { ORDER_GROUPS, bandText } from '@/domain/order';
import { formAmount } from '@/domain/applicationTable';
const props = defineProps({
  lines: { type: Array, required: true }, // 견적서 금액 줄
  krw: { type: Number, required: true },
  order: { type: Object, required: true },
  costRows: { type: Array, required: true }, // 구매신청서 [별지 2]의 줄
  unlisted: Boolean, // 협의체 참조권에 [별지 2]에 없는 자료 비용이 들어 있음
  quoted: Boolean // 유효한 견적서의 금액인지(아니면 예상 금액)
});
defineEmits(['view']);
const RISK_MATERIAL = '위해성에 관한 자료';
/** 표에 보일 이름·설명·톤수구간 */
function labelOf(line) {
  if (line.item_cd === 'REF') return { name: '협의체 참조권', bandName: bandText(props.order) };
  if (line.item_cd === 'RISK') return { name: RISK_MATERIAL, note: '유해성 파트 참조권', bandName: '10톤 이상' };
  if (line.item_cd === 'EXP')
    return { name: RISK_MATERIAL, note: line.name.replace(/^.*\((.*)\)/, '$1'), bandName: '10톤 이상' };
  const [name, companySize] = line.name.split(' · '); // 정부수입인지 이름 뒤의 기업 구분
  return { name, note: companySize, bandName: '-' };
}
const groups = computed(() =>
  Object.entries(ORDER_GROUPS)
    .map(([no, name]) => ({
      no,
      name,
      lines: props.lines
        .filter(l => l.grp === Number(no) && l.krw != null)
        .map(l => ({ ...l, label: labelOf(l), form: formAmount(l, props.costRows, props.order) }))
    }))
    .filter(g => g.lines.length)
);
const won = v => num(v) + '원';
</script>
<style scoped>
.form-cost {
  border-left: 1px solid #cbd5e1;
  color: #475569;
  font-size: 13.5px;
}
.form-cost span,
.on-phone span {
  display: block;
  white-space: nowrap;
}
td.form-cost.diff {
  background: #fff7ed;
  color: #9a3412;
  font-weight: 600;
}
/* 공통 .sheet 의 작은 글씨(display: block)보다 우선해야 PC에서 숨겨짐 */
.amount tbody td small.on-phone {
  display: none;
}
tfoot .form-cost {
  font-weight: 400;
  font-size: 13.5px;
}
.due .form-cost {
  color: #dbeafe;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 14px;
}
.foot p {
  flex: 1 1 240px;
  margin: 0;
}
@media (max-width: 600px) {
  .form-cost {
    display: none;
  }
  .amount tbody td small.on-phone {
    display: block;
    line-height: 1.5;
    white-space: normal;
  }
  .on-phone span {
    display: inline-block;
    margin-left: 4px;
  }
  .on-phone.diff {
    color: #9a3412;
    font-weight: 600;
  }
}
</style>
