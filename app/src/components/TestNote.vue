<!-- 테스트 버전 전용 안내 상자: 실제 서비스 문구와 섞이지 않도록 모양을 따로 두고, 운영(rest)에서는 그리지 않는다 -->
<template>
  <component :is="tag" v-if="IS_TEST" class="test-note" :class="{ plain }" data-test-only data-prerender-skip
    ><span v-if="!plain" class="tn-label">테스트 버전</span> <slot
  /></component>
</template>
<script setup>
import { IS_TEST } from '@/config';
defineProps({
  tag: { type: String, default: 'p' },
  plain: Boolean // 메일 대신 보여 주는 인증코드·임시 비밀번호: '테스트 버전' 표시 없이 값만
});
</script>
<style scoped>
.test-note {
  margin: 10px 0 0;
  padding: 7px 10px;
  border: 1px dashed #d97706;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
  font-size: 12.5px;
  line-height: 1.55;
}
.test-note.plain {
  border: 1px solid var(--line);
  background: var(--tint);
  color: inherit;
  font-size: 13.5px;
}
.test-note .tn-label {
  display: inline-block;
  padding: 0 6px;
  margin-right: 4px;
  border-radius: 4px;
  background: #d97706;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}
</style>
