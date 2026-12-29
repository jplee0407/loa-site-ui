<!-- 고객 회사 정보 칸. locked: 신청서에 적히지 않아 견적서를 발급한 뒤에는 고칠 필요가 없는 칸을 잠근다 -->
<template>
  <div class="mq-fields">
    <template v-for="[key, label, required, inApplication] in COMPANY_FIELDS" :key="key">
      <label :class="{ req: required && !(locked && !inApplication) }" :for="'mq-' + key">{{ label }}</label>
      <input
        v-if="key === 'bizno'"
        :id="'mq-' + key"
        v-model="company[key]"
        v-bizno
        class="field"
        placeholder="000-00-00000"
        :disabled="disabled || locked"
      />
      <input
        v-else
        :id="'mq-' + key"
        v-model="company[key]"
        class="field"
        :class="{ invalid: tried && required && !String(company[key] || '').trim() }"
        maxlength="200"
        :placeholder="required ? '' : '선택'"
        :disabled="disabled || (locked && !inApplication)"
      />
    </template>
    <slot />
  </div>
</template>
<script setup>
import { COMPANY_FIELDS } from '@/domain/manualQuote';
defineProps({ locked: Boolean, disabled: Boolean, tried: Boolean });
const company = defineModel({ type: Object, required: true });
</script>
<style>
/* 발급한 뒤의 신청서 칸도 같은 모양이라 전역 이름으로 둔다 */
.mq-fields {
  display: grid;
  grid-template-columns: 130px 1fr 130px 1fr;
  gap: 8px 14px;
  align-items: center;
}
.mq-fields .field {
  width: 100%;
}
.mq-fields .req::after,
.mq-kind .req::after {
  content: ' *';
  color: #e11d48;
}
.mq-kind {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  margin: 12px 0 0;
  font-size: 14px;
}
</style>
