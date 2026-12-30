<!-- α 안내 문구 미리 보기: 문장은 양식 그대로, 금액은 상품 가격 (상품 수정 ④, FR-63) -->
<template>
  <div class="alpha-preview" :class="{ dim: inherited }">
    <div v-for="(line, i) in lines" :key="i">
      <template v-for="(part, j) in line.split(AMOUNT)" :key="j"
        ><b v-if="j % 2">{{ part }}</b
        ><template v-else>{{ part }}</template></template
      >
    </div>
  </div>
</template>
<script setup>
defineProps({
  lines: { type: Array, required: true },
  inherited: Boolean // 공통 양식을 따르는 문구라 희미하게
});
const AMOUNT = /([€$] [\d,]+|[\d,]+만?원|별도 문의|(?<= )-(?= )|-(?=\())/;
</script>
<style scoped>
.alpha-preview {
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid #94a3b8;
  border-radius: 6px;
  background: #fff;
  color: #1e293b;
  font-size: 13px;
  line-height: 1.75;
}
.alpha-preview.dim {
  border: 1px dashed #cbd5e1;
  background: #f8fafc;
  color: #64748b;
}
</style>
