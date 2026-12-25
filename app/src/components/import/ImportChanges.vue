<!-- 신규·갱신 상품의 바뀐 항목과 변경 전·후 (FR-42). rows = 검증 결과의 줄, kind = '신규'·'갱신'·''(모두) -->
<template>
  <h3 class="chg-head" id="xchg-head">
    {{ kind || '신규·갱신' }} {{ n(shown.length) }}건
    <small v-if="same" class="muted">바뀐 상품 {{ n(shown.length - same) }}건 · 내용이 같은 상품 {{ n(same) }}건</small>
  </h3>
  <AgList id="xchg" :cols="COLS" :rows="lines" :pager="lines.length > PAGE" find-ph="CAS·물질명 찾기">
    <template v-if="same" #tools
      ><select class="field" id="xchg-all" v-model="all" aria-label="보기">
        <option :value="false">바뀐 상품만</option>
        <option :value="true">모두</option>
      </select></template
    >
  </AgList>
</template>
<script setup>
import { ref, computed } from 'vue';
import AgList from '@/components/AgList.vue';
import { changeRows } from '@/composables/importReview';
const props = defineProps({
  rows: { type: Array, required: true },
  items: { type: Array, required: true }, // 가격 항목 (칸 이름에 씀)
  kind: { type: String, default: '' }
});
const PAGE = 20;
const COLS = [
  { key: 'cas_no', label: 'CAS No.' },
  { key: 'name_ko', label: '물질명', nm: true },
  { key: 'label', label: '바뀐 항목' },
  { key: 'before', label: '변경 전', cls: 'wrap' },
  { key: 'after', label: '변경 후', cls: 'wrap' }
];
const n = v => v.toLocaleString('ko-KR');
const all = ref(false);
const isSame = row => row.kind === '갱신' && !row.changes.length;
const shown = computed(() => props.rows.filter(r => r.kind !== '오류' && (!props.kind || r.kind === props.kind))),
  same = computed(() => shown.value.filter(isSame).length),
  lines = computed(() => changeRows(all.value ? shown.value : shown.value.filter(r => !isSame(r)), props.items));
</script>
<style scoped>
.chg-head {
  margin: 14px 0 6px;
  font-size: 15px;
}
.chg-head small {
  margin-left: 6px;
  font-weight: 400;
}
</style>
