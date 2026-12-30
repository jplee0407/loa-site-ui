<!-- 수기 견적서의 물질 표: 발급하기 전(조건 변경·빼기)과 발급한 뒤가 함께 쓴다. items: [{ name_ko, cas_no, order, krw }] -->
<template>
  <table class="grid">
    <thead>
      <tr>
        <th>물질</th>
        <th>등록 구분 · 톤수</th>
        <th>용도 수</th>
        <th>선택 항목</th>
        <th class="right">금액(부가세 별도)</th>
        <th v-if="$slots.act"></th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(x, i) in items" :key="i">
        <td>
          <b class="nm1" style="--nmw: 260px" :title="x.name_ko">{{ x.name_ko }}</b>
          <small class="muted">{{ x.cas_no }}</small>
        </td>
        <td>{{ regFullNm(x.order.reg, x.order.use_kind) }} · {{ bandText(x.order) }}</td>
        <td>{{ usesText(x.order) }}</td>
        <td class="opts">{{ optText(x.order) }}</td>
        <td class="right">
          <b>{{ num(x.krw) }}원</b>
        </td>
        <td v-if="$slots.act" class="act"><slot name="act" :item="x" :index="i" /></td>
      </tr>
      <tr v-if="!items.length">
        <td :colspan="$slots.act ? 6 : 5" class="muted empty-row">위에서 물질을 찾아 조건을 골라 주세요.</td>
      </tr>
    </tbody>
    <tfoot v-if="items.length">
      <tr>
        <th colspan="4">합계</th>
        <th class="right" id="mq-total">{{ num(items.reduce((sum, x) => sum + x.krw, 0)) }}원</th>
        <th v-if="$slots.act"></th>
      </tr>
    </tfoot>
  </table>
</template>
<script setup>
import { num } from '@/domain/format';
import { bandText, optText, regFullNm, usesText } from '@/domain/order';
defineProps({ items: { type: Array, required: true } });
</script>
<style scoped>
.right {
  text-align: right;
}
.opts {
  white-space: normal;
  min-width: 130px;
}
.act {
  text-align: right;
  white-space: nowrap;
}
.empty-row {
  text-align: center;
  padding: 18px;
}
</style>
