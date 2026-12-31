<!-- 상품의 견적서 비고 (상품 수정 ③, FR-85): 공통 비고를 늘 보여 주고 그 아래에 이 물질의 문구를 적는다. 공통과 같거나 비슷한 문구를 적으면 알린다 -->
<template>
  <div class="tri" :class="{ 'is-hide': mode === 'hide' }" :data-f="field">
    <div class="tri-h">
      <b>{{ title }}</b><span class="seg3"
        ><label v-for="[value, name] in QUOTE_NOTE_MODES" :key="value"
          ><input v-model="mode" type="radio" :name="'mode-' + field" :value="value" /> {{ name }}</label
        ></span
      >
    </div>
    <div v-if="mode === 'hide'" class="inh" :id="'i-' + field">이 상품의 견적서에는 비고 문구를 넣지 않습니다.</div>
    <template v-else>
      <div class="qn-common" :class="{ off: mode === 'cus' }" :id="'i-' + field">
        <b>{{
          mode === 'cus'
            ? '공통 비고 · 이 물질의 견적서에는 넣지 않습니다 (참고용)'
            : '공통 비고 · 견적서에 자동으로 들어갑니다. 아래 칸에 다시 적지 마세요'
        }}</b>{{ common || '(공통 비고 없음)' }}
      </div>
      <label :for="field" class="qn-label">{{
        mode === 'cus' ? '공통 비고 대신 넣을 문구' : '이 물질만의 문구 (없으면 비워 두세요)'
      }}</label>
      <textarea :id="field" v-model="text" class="field qn-text" :class="{ warned: found.length }"></textarea>
      <div v-if="found.length" class="qn-warn" :id="'w-' + field" role="alert">
        <b>⚠ 공통 비고와 {{ found.every(x => x.same) ? '같은' : '비슷한' }} 문구가 있습니다. 확인해 주세요.</b>
        <ul>
          <li v-for="(x, i) in found" :key="i">
            <span class="qn-kind">{{ x.same ? '같음' : '비슷함' }}</span> 입력: {{ x.line }}<br /><small
              >공통: {{ x.common }}</small
            >
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { QUOTE_NOTE_MODES } from '@/domain/noteMode';
import { similarNotes } from '@/domain/noteSimilar';
const props = defineProps({
  field: { type: String, required: true }, // 칸의 id
  title: { type: String, required: true },
  common: { type: String, default: '' }
});
const mode = defineModel('mode', { type: String, required: true }),
  text = defineModel('text', { type: String, required: true });
const found = computed(() => similarNotes(text.value, props.common));
</script>
<style scoped>
.qn-common {
  padding: 8px 12px;
  border: 1px dashed #93c5fd;
  border-radius: 6px;
  background: #eff6ff;
  color: #334155;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.qn-common b {
  display: block;
  margin-bottom: 4px;
  color: #1e3a8a;
}
.qn-common.off {
  border-color: #cbd5e1;
  background: #f8fafc;
  color: #94a3b8;
}
.qn-common.off b {
  color: #64748b;
}
.qn-label {
  display: block;
  margin: 8px 0 4px;
  font-weight: 700;
}
.tri .qn-text {
  min-height: 84px;
}
.tri .qn-text.warned {
  border-color: #ea580c;
}
.qn-warn {
  margin-top: 6px;
  padding: 8px 12px;
  border-left: 4px solid #ea580c;
  border-radius: 6px;
  background: #fff7ed;
  color: #9a3412;
  font-size: 13px;
  line-height: 1.5;
}
.qn-warn ul {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.qn-warn li + li {
  margin-top: 4px;
}
.qn-kind {
  padding: 0 6px;
  border-radius: 4px;
  background: #ea580c;
  color: #fff;
  font-size: 12px;
}
</style>
