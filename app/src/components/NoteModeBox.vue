<!-- 문구를 공통 따름 / 직접 입력 / 표시 안 함으로 고르는 상자 (상품 수정 ④ 신청서 비고). 견적서 비고는 QuoteNoteBox -->
<template>
  <div class="tri" :class="{ 'is-cus': mode === 'cus', 'is-hide': mode === 'hide' }" :data-f="field">
    <div class="tri-h">
      <b>{{ title }}</b> <small v-if="mode === 'cus'" class="muted">{{ help }}</small><span class="seg3"
        ><label v-for="[value, name] in NOTE_MODES" :key="value"
          ><input v-model="mode" type="radio" :name="'mode-' + field" :value="value" /> {{ name }}</label
        ></span
      >
    </div>
    <textarea
      v-if="mode === 'cus'"
      :id="field"
      v-model="text"
      class="field nm-text"
      :aria-label="title + ' 직접 입력'"
      :placeholder="placeholder"
    ></textarea>
    <div v-else-if="mode === 'inh'" class="nm-common" :id="'i-' + field">
      <b class="nm-src">{{ commonFrom }}</b>{{ common || '(공통 문구 없음)' }}
    </div>
    <div v-else class="inh" :id="'i-' + field">{{ hiddenText }}</div>
  </div>
</template>
<script setup>
import { NOTE_MODES } from '@/domain/noteMode';
defineProps({
  field: { type: String, required: true }, // 칸의 id
  title: { type: String, required: true },
  help: { type: String, default: '' },
  common: { type: String, default: '' }, // 공통 문구 전체
  commonFrom: { type: String, required: true }, // 공통 문구를 어디서 고치는지
  hiddenText: { type: String, required: true },
  placeholder: { type: String, default: '' }
});
const mode = defineModel('mode', { type: String, required: true }),
  text = defineModel('text', { type: String, required: true });
</script>
<style scoped>
.tri .nm-text {
  min-height: 120px;
}
.nm-common {
  padding: 8px 12px;
  border: 1px dashed #cbd5e1;
  border-radius: 6px;
  background: #f8fafc;
  color: #475569;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.nm-src {
  display: block;
  margin-bottom: 4px;
  color: #1e3a8a;
}
</style>
