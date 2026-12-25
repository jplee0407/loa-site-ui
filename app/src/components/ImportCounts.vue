<!-- 엑셀 일괄 등록의 건수 상자: boxes = [{ key, label, count, tone }]. pick 이 있으면 누를 수 있고 고른 상자를 표시. tone(warn·bad)은 건수가 있을 때만 색을 넣음 -->
<template>
  <div class="import-counts">
    <component
      :is="clickable ? 'button' : 'div'"
      v-for="b in boxes"
      :key="b.key"
      :type="clickable ? 'button' : null"
      :data-count="b.key"
      :aria-pressed="clickable ? picked === b.key : null"
      :class="[b.count ? b.tone : '', { sel: picked === b.key }]"
      @click="clickable && $emit('pick', b.key)"
    >
      {{ b.label }}<b>{{ b.count.toLocaleString('ko-KR') }}</b>
    </component>
  </div>
</template>
<script setup>
defineProps({
  boxes: { type: Array, required: true },
  picked: { type: String, default: '' },
  clickable: Boolean
});
defineEmits(['pick']);
</script>
<style scoped>
.import-counts {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 10px;
  margin: 14px 0;
}
.import-counts > * {
  padding: 12px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  color: #64748b;
  font: inherit;
  font-size: 13px;
  text-align: left;
}
.import-counts b {
  display: block;
  margin-top: 2px;
  color: #0f172a;
  font-size: 22px;
}
.import-counts button {
  cursor: pointer;
}
.import-counts button b {
  text-decoration: underline;
  text-decoration-color: #cbd5e1;
  text-underline-offset: 4px;
}
.import-counts .warn {
  border-color: #fde68a;
  background: #fffbeb;
}
.import-counts .warn b {
  color: #b45309;
}
.import-counts .bad {
  border-color: #fecaca;
  background: #fef2f2;
}
.import-counts .bad b {
  color: #dc2626;
}
.import-counts .sel {
  outline: 2px solid #2563eb;
  outline-offset: -1px;
}
</style>
