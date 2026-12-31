<!-- 미리보기에서 고르는 6가지 칸: 화산협·비화산협 × 후발등록·톤수 상향·용도 추가. max가 1톤 미만이면 톤수 상향은 고를 수 없다 -->
<template>
  <select v-model="value" class="field" aria-label="미리볼 양식과 등록 구분" style="max-width: 330px">
    <optgroup v-for="org in PREVIEW_CASES" :key="org.title" :label="org.title">
      <option v-for="c in org.cases" :key="c.value" :value="c.value" :disabled="c.reg === 'UP' && max < 1">
        {{ c.label }}
      </option>
    </optgroup>
  </select>
</template>
<script setup>
import { PREVIEW_CASES } from '@/domain/previewCase';
defineProps({ max: { type: Number, default: 3 } });
const value = defineModel({ type: String, required: true });
</script>
