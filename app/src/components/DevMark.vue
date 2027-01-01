<!-- 개발서버 표시 (NFR-11): 로고 옆의 "개발". 개발서버용으로 만들 때(make-release.ps1 -Dev)만 VITE_DEV_SITE=on 으로 켠다 -->
<template>
  <span v-if="MARK" class="dev-mark" :title="MARK.tip">{{ MARK.label }}</span>
</template>
<script setup>
// 이 안내 글은 운영용 파일 검사(check-prod.mjs)가 찾는 글자다. 바꾸면 그쪽도 함께 바꾼다
const MARK = import.meta.env.VITE_DEV_SITE === 'on' ? { label: '개발', tip: '시험용 개발서버입니다' } : null;
</script>
<style scoped>
.dev-mark {
  flex: none;
  padding: 5px 8px;
  border-radius: 6px;
  background: #f59e0b;
  color: #1f2937;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
}
</style>
