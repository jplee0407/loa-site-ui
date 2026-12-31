<!-- 가격 한 칸: 통화 + 금액 (상품 수정의 가격 묶음 표, FR-43) -->
<template>
  <span class="pi"
    ><span v-if="wonOnly && cur === 'KRW'" class="won">원</span
    ><select
      v-else
      class="field"
      :aria-label="label + ' 통화'"
      :value="cur"
      :disabled="disabled"
      @change="$emit('update:cur', $event.target.value)"
    >
      <option value="KRW">원</option>
      <option value="EUR">유로</option>
      <option value="USD">달러</option></select
    ><input
      class="field right"
      :data-item="item"
      :aria-label="label + ' 금액'"
      :value="amt"
      inputmode="numeric"
      :maxlength="AMOUNT_LENGTH"
      :disabled="disabled"
      placeholder="-"
      @input="$emit('update:amt', typeAmount($event, AMOUNT_DIGITS))"
      @blur="tidy"
  /></span>
</template>
<script setup>
import { typeAmount } from '@/composables/inputMask';
import { AMOUNT_DIGITS } from '@/domain/priceGroups';
const AMOUNT_LENGTH = AMOUNT_DIGITS + Math.floor((AMOUNT_DIGITS - 1) / 3); // 쉼표까지 센 글자 수
const props = defineProps({
  item: String,
  label: String,
  cur: String,
  amt: [String, Number],
  disabled: Boolean,
  wonOnly: Boolean, // 통화를 고르지 않고 원화로만 받는 항목
  format: Function
});
const emit = defineEmits(['update:cur', 'update:amt']);
/** 칸을 떠날 때 맨 앞의 0을 정리한다. 0원은 빈칸으로 */
function tidy() {
  const text = props.format ? props.format(props.amt) : String(props.amt);
  emit('update:amt', Number(text.replace(/,/g, '')) ? text : '');
}
</script>
<style scoped>
.pi {
  display: flex;
  gap: 6px;
}
.won {
  flex: none;
  width: 18px;
  align-self: center;
  color: #475569;
  text-align: center;
}
.pi select {
  width: 76px;
  flex: none;
}
.pi input {
  flex: 1;
  min-width: 90px;
  text-align: right;
}
.pi .field {
  height: 29px;
  padding: 4px 8px;
}
</style>
