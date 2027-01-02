<!-- 발급한 수기 견적서의 물질 표. items: [{ name_ko, cas_no, hazard, simple, order, krw }] -->
<template>
  <table class="grid">
    <thead>
      <tr>
        <th>물질</th>
        <th>발암 여부</th>
        <th>간소화 여부</th>
        <th>등록 구분 · 톤수</th>
        <th>용도 수</th>
        <th>선택 항목</th>
        <th class="right">금액(부가세 별도)</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(x, i) in items" :key="i">
        <td>
          <b class="nm1" style="--nmw: 260px" :title="x.name_ko">{{ x.name_ko }}</b>
          <small class="muted">{{ x.cas_no }}</small>
        </td>
        <td>{{ x.hazard }}</td>
        <td>{{ x.simple }}</td>
        <td>{{ regFullNm(x.order.reg, x.order.use_kind) }} · {{ bandText(x.order) }}</td>
        <td>{{ usesText(x.order) }}</td>
        <td class="opts">{{ optText(x.order) }}</td>
        <td class="right">
          <b>{{ num(x.krw) }}원</b>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr>
        <th colspan="6">합계</th>
        <th class="right" id="mq-total">{{ num(items.reduce((sum, x) => sum + x.krw, 0)) }}원</th>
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
</style>
