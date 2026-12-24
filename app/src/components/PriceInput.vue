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
      :disabled="disabled"
      placeholder="금액 없음"
      @input="onInput"
  /></span>
</template>
<script setup>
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
function onInput(e) {
  const v = props.format ? props.format(e.target.value) : e.target.value;
  e.target.value = v; // 숫자가 아닌 글자는 칸에서도 바로 지움
  emit('update:amt', v);
}
</script>
<style scoped>
.pi {
  display: flex;
  gap: 6px;
}
.won {
  flex: none;
  width: 28px;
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
  height: 36px;
  padding: 4px 8px;
}
</style>
