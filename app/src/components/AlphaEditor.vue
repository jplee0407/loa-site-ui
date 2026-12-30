<!-- 신청서 α 안내의 공통 문구 편집 (SCR-A-08, FR-63): 양식 4종이 함께 쓴다 -->
<template>
  <div class="panel" id="f-alpha">
    <h2>α(노출 시나리오) 안내 박스 <small class="muted">양식 4종 공통</small></h2>
    <p class="muted" style="margin: -4px 0 12px; font-size: 13px">
      비고에 (α)가 포함된 문장의 하단에 들어갑니다. 상품에 표시한 비발암·발암에 따라 아래 문구 가운데 하나가 나옵니다.
    </p>
    <div class="ae-kinds" role="radiogroup" aria-label="문구 종류">
      <label v-for="[k, name] in ALPHA_KINDS" :key="k"
        ><input type="radio" name="alpha-kind" :value="k" v-model="kind" /> {{ name }}</label
      >
    </div>
    <div class="ae-two">
      <div>
        <div class="ae-slots">
          <span class="muted">금액 자리 넣기</span
          ><button v-for="slot in slots" :key="slot" type="button" class="btn sm ghost" @click="insert(slot)">
            {{ '{' + slot + '}' }}
          </button>
        </div>
        <textarea
          ref="box"
          class="field"
          id="alpha-text"
          v-model="texts[kind]"
          rows="6"
          aria-label="α 안내 문구"
        ></textarea>
        <p v-if="wrong.length" class="err" id="alpha-err">{{ wrong[0] }} 자리는 이 문구에 쓸 수 없습니다.</p>
        <p v-else class="hint">
          한 줄에 한 문장. { } 자리에는 물질마다 등록한 가격이 들어가고, 가격이 0이면 -로 나옵니다.
        </p>
      </div>
      <div>
        <p class="ae-pv">나오는 모양 <small class="muted">금액은 예시</small></p>
        <AlphaPreview id="alpha-pv" :lines="shown" />
      </div>
    </div>
    <div class="btns end">
      <span v-if="dirty" class="muted" style="font-size: 13px">저장하지 않은 변경이 있습니다</span
      ><button type="button" class="btn" id="alpha-reset" @click="texts[kind] = DEFAULT_ALPHA_TEXTS[kind].join('\n')">
        처음 문구로</button
      ><button
        type="button"
        class="btn primary"
        id="alpha-save"
        :disabled="busy || !dirty || wrong.length > 0"
        @click="save"
      >
        α 문구 저장
      </button>
    </div>
  </div>
</template>
<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import AlphaPreview from './AlphaPreview.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { ALPHA_KINDS, DEFAULT_ALPHA_TEXTS, fillAlpha, unknownSlots } from '@/domain/alphaBox';

const props = defineProps({ saved: { type: Object, required: true } }); // 저장된 문구
const emit = defineEmits(['saved', 'dirty']);
const SAMPLE = { EXP: 3000000, EXPC: 3500000, CU: 1000000 };
const samplePrices = Object.fromEntries(
  Object.entries(SAMPLE).map(([cd, price_amt]) => [cd, { price_amt, currency_cd: 'KRW' }])
);
const kind = ref('cn'),
  busy = ref(false),
  box = ref(null),
  before = ref(''),
  texts = reactive({});
const linesOf = text =>
  String(text || '')
    .split('\n')
    .map(t => t.trim())
    .filter(Boolean);
const slots = computed(() => ALPHA_KINDS.find(k => k[0] === kind.value)[2]);
const wrong = computed(() => unknownSlots(texts[kind.value] || '', kind.value));
const shown = computed(() => fillAlpha(linesOf(texts[kind.value]), samplePrices, { reg: 'NEW' }));
const dirty = computed(() => JSON.stringify(texts) !== before.value);
watch(
  () => props.saved,
  saved => {
    ALPHA_KINDS.forEach(([k]) => (texts[k] = (saved[k] || DEFAULT_ALPHA_TEXTS[k]).join('\n')));
    before.value = JSON.stringify(texts);
  },
  { immediate: true }
);
watch(dirty, v => emit('dirty', v));
/** 커서가 있는 자리에 금액 자리를 넣는다 */
async function insert(slot) {
  const { selectionStart: from, selectionEnd: to } = box.value,
    text = texts[kind.value],
    mark = '{' + slot + '}';
  texts[kind.value] = text.slice(0, from) + mark + text.slice(to);
  await nextTick();
  box.value.focus();
  box.value.setSelectionRange(from + mark.length, from + mark.length);
}
async function save() {
  busy.value = true;
  try {
    const lines = Object.fromEntries(ALPHA_KINDS.map(([k]) => [k, linesOf(texts[k])]));
    await run(() => api.saveAlphaTexts({ texts: lines }), 'α 안내 문구를 저장했습니다. 다음 신청서부터 적용됩니다.');
    emit('saved', lines);
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.ae-kinds {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}
.ae-kinds label {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
}
.ae-kinds label:has(input:checked) {
  border-color: var(--navy);
  background: var(--tint);
  font-weight: 600;
}
.ae-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.ae-slots {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  font-size: 13px;
}
.ae-two textarea {
  width: 100%;
  line-height: 1.7;
}
.ae-pv {
  margin: 5px 0 0;
  font-size: 13px;
}
</style>
