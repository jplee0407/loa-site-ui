<!-- 완성된 주소 미리보기 (FR-57): 상세주소를 입력하는 동안 저장될 주소 전체를 보여 준다. 견적서에 나오는 순서와 같다 -->
<template>
  <p v-if="road" class="addr-full" aria-live="polite">
    <small>완성된 주소</small><span>{{ full }}</span>
  </p>
</template>
<script setup>
import { computed } from 'vue';
const props = defineProps({
  zip: { type: String, default: '' },
  road: { type: String, default: '' },
  detail: { type: String, default: '' }, // 동·층·호
  refText: { type: String, default: '' } // 참고항목 (서초동, 동아빌라트)
});
const full = computed(() =>
  [props.zip && `(${props.zip})`, props.road, props.detail.trim(), props.refText].filter(Boolean).join(' ')
);
</script>
<style scoped>
.addr-full {
  display: flex;
  gap: 10px;
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--tint);
  font-size: 14px;
  line-height: 1.5;
}
.addr-full small {
  flex: none;
  color: var(--muted);
  line-height: inherit;
}
.addr-full span {
  font-weight: 600;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
