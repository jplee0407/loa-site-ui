<!-- 상품의 바뀐 항목과 변경 전·후 (FR-42). rows = 검증 결과의 줄, kind = '신규'·'변경'·'변경 없음'·''(모두) -->
<template>
  <h3 class="chg-head" id="xchg-head">
    {{ kind || '신규·변경·변경 없음' }} {{ n(shown.length) }}건
    <small v-if="HINTS[kind]" class="muted">{{ HINTS[kind] }}</small>
  </h3>
  <AgList
    id="xchg"
    :cols="COLS"
    :rows="lines"
    :pager="lines.length > PAGE"
    find-ph="CAS·물질명 찾기"
    empty-text="해당하는 상품이 없습니다."
  />
</template>
<script setup>
import { computed } from 'vue';
import AgList from '@/components/AgList.vue';
import { changeRows, groupOf, CHANGED, SAME } from '@/composables/importReview';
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
const HINTS = {
  [CHANGED]: '이미 등록된 상품 가운데 값이 하나라도 달라진 상품',
  [SAME]: '이미 등록된 내용과 엑셀의 내용이 같은 상품'
};
const n = v => v.toLocaleString('ko-KR');
const shown = computed(() => props.rows.filter(r => r.kind !== '오류' && (!props.kind || groupOf(r) === props.kind))),
  lines = computed(() => changeRows(shown.value, props.items));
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
