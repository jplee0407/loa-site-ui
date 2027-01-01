<template>
  <router-link class="full-text-link" :to="to" target="_blank" :aria-label="name + ' 전문 보기 (새 창)'"
    >전문 보기<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg
  ></router-link>
</template>
<script setup>
// 동의 상자의 오른쪽 위에서 약관 전문을 새 창으로 여는 단추
defineProps({ to: { type: String, required: true }, name: { type: String, required: true } });
</script>
<style scoped>
.full-text-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 7px 11px 7px 13px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
}
.full-text-link:hover,
.full-text-link:focus-visible {
  border-color: var(--navy);
  color: var(--navy);
}
.full-text-link svg {
  width: 13px;
  height: 13px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
