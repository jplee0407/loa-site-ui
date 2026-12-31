<!-- 상품 가격 설정의 상자 하나 (FR-43): 항목 이름과 금액 칸. 금액 칸은 쓰는 화면이 넣는다 -->
<template>
  <div class="pg" :data-pg="group.key">
    <h4>
      {{ group.t }} <small v-if="group.note" class="muted">{{ group.note }}</small>
    </h4>
    <table>
      <thead v-if="group.cols">
        <tr>
          <th></th>
          <th v-for="c in group.cols" :key="c">{{ c }}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="r in group.rows" :key="r.n">
          <tr v-if="r.sec" class="pg-sec">
            <th :colspan="(group.cols ? group.cols.length : 1) + 1">{{ r.sec }}</th>
          </tr>
          <tr>
            <th>
              {{ r.n }} <small v-for="tag in ROW_TAGS[r.cds[0]]" :key="tag" class="tag-note">{{ tag }}</small>
            </th>
            <td v-for="(cd, i) in r.cds" :key="cd">
              <slot :item="cd" :label="group.t + ' ' + priceRowName(group, r, i)" />
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>
<script setup>
import { priceRowName } from '@/domain/priceGroups';
defineProps({ group: { type: Object, required: true } }); // PRICE_GROUPS의 하나
/** 항목 이름 옆의 짧은 안내 (줄의 첫 항목 코드로 찾음) */
const ROW_TAGS = {
  RISK: ['10톤 이상'],
  ADD: ['용도 신규추가', '용도 추가'],
  REEXP: ['용도 변경없음'],
  DOC: ['후발등록'],
  REDOC: ['변경등록'],
  F26: ['용도 1개당']
};
</script>
<style scoped src="@/styles/price-box.css"></style>
<style scoped>
/* 옆 상자와 높이를 맞출 때 표가 남는 높이를 채운다 */
.pg {
  display: flex;
  flex-direction: column;
}
.pg table {
  flex: 1;
}
.pg td {
  width: 146px;
}
.pg[data-pg='cu'] td,
.pg[data-pg='doc'] td {
  width: 190px;
}
.pg[data-pg='exp'] td {
  width: 152px;
}
.pg[data-pg='exp'] tbody th {
  padding-right: 0;
  white-space: nowrap;
}
.pg[data-pg='ref2'] th {
  font-size: 13px;
}
.pg-sec th {
  background: #f8fafc;
  color: #1e3a8a;
  font-weight: 700;
}
.pg th .tag-note {
  display: inline-block;
  margin-left: 4px;
  padding: 0 7px;
  border-radius: 9px;
  background: #eef2f7;
  color: #475569;
  font-size: 11.5px;
  line-height: 1.6;
  white-space: nowrap;
}
</style>
