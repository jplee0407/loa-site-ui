<!-- 엑셀 일괄 등록의 건수 상자: 전체·신규·갱신·(주의 또는 제외)·실패(확인 단계에서는 오류). 있을 때만 색을 넣음 -->
<template>
  <div class="import-counts">
    <div>
      전체<b>{{ n(total) }}</b>
    </div>
    <div>
      신규<b>{{ n(created) }}</b>
    </div>
    <div>
      갱신<b>{{ n(updated) }}</b>
    </div>
    <div v-if="extra" :class="{ warn: extra.count }">
      {{ extra.label }}<b>{{ n(extra.count) }}</b
      ><small v-if="extra.note">{{ extra.note }}</small>
    </div>
    <div :class="{ bad: failed }">
      {{ failedLabel }}<b>{{ n(failed) }}</b>
    </div>
  </div>
</template>
<script setup>
defineProps({
  total: { type: Number, required: true },
  created: { type: Number, required: true },
  updated: { type: Number, required: true },
  failed: { type: Number, required: true },
  extra: { type: Object, default: null }, // { label, count, note }: 주의(확인 단계), 제외(완료)
  failedLabel: { type: String, default: '실패' }
});
const n = v => v.toLocaleString('ko-KR');
</script>
<style scoped>
.import-counts {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 10px;
  margin: 14px 0;
}
.import-counts div {
  position: relative;
  padding: 12px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  color: #64748b;
  font-size: 13px;
}
.import-counts b {
  display: block;
  margin-top: 2px;
  color: #0f172a;
  font-size: 22px;
}
.import-counts small {
  position: absolute;
  top: 13px;
  right: 12px;
  font-size: 11px;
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
</style>
