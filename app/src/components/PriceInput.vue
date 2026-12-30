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
      placeholder="-"
      @input="onInput"
      @blur="+String(amt).replace(/,/g, '') === 0 && $emit('update:amt', '')"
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
  const right = e.target.value.length - e.target.selectionStart; // 커서 오른쪽에 남은 글자 수
  e.target.value = v;
  e.target.setSelectionRange(Math.max(0, v.length - right), Math.max(0, v.length - right));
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
