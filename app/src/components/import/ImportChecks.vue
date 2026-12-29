<!-- 검증 항목 안내 (FR-42): 무엇을 보는지와 통과·건수. 건수를 누르면 아래 표에 그 항목만 보인다 -->
<template>
  <div class="checks" id="xchecks">
    <div v-for="g in GROUPS" :key="g.title" :class="g.tone">
      <h3>
        {{ g.title }} <small>{{ g.note }}</small>
      </h3>
      <p v-for="c in g.list" :key="c.key" :class="{ hit: counts[c.key] }" :data-check="c.key">
        <i aria-hidden="true">{{ counts[c.key] ? '!' : '✓' }}</i><b>{{ c.name }}</b
        ><span>{{ c.what }}</span
        ><button
          v-if="counts[c.key]"
          type="button"
          :aria-pressed="picked === c.key"
          :class="{ sel: picked === c.key }"
          @click="$emit('pick', c.key)"
        >
          {{ counts[c.key].toLocaleString('ko-KR') }}건</button
        ><em v-else-if="c.byList && !listInUse" class="skip">목록 없음</em><em v-else>통과</em>
      </p>
    </div>
  </div>
  <p class="muted checks-note">
    국문 물질명이 CAS 번호와 맞는지는 확인하지 못합니다. 특히 신규 상품은 직접 확인해 주세요.
  </p>
</template>
<script setup>
import { onMounted, ref } from 'vue';
import { api } from '@/api';
import { CHECKS } from '@/domain/productImport';
import { OK_WORD } from '@/composables/importReview';
defineProps({ counts: { type: Object, required: true }, picked: { type: String, default: '' } }); // counts: { 항목: 건수 }
defineEmits(['pick']);
const listInUse = ref(true); // 기존화학물질 목록을 아직 올리지 않았으면 '통과'로 보이지 않게 한다 (FR-90)
onMounted(async () => (listInUse.value = (await api.matchSubstance({})).in_use));
const GROUPS = [
  { title: '오류 검사', note: '고쳐야 등록할 수 있음', tone: 'bad', list: CHECKS.errors },
  { title: '주의 검사', note: `맞으면 엑셀에서 "${OK_WORD}"을 고름`, tone: 'warn', list: CHECKS.warns }
];
</script>
<style scoped>
.checks p em.skip {
  color: #64748b;
}
.checks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 14px 0 8px;
}
.checks > div {
  padding: 10px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.checks h3 {
  margin: 0 0 6px;
  font-size: 14px;
}
.checks small {
  color: #64748b;
  font-weight: 400;
}
.checks p {
  display: grid;
  grid-template-columns: 20px 112px 1fr auto;
  align-items: center;
  min-height: 31px;
  margin: 0;
  border-top: 1px solid #f1f5f9;
  font-size: 13px;
}
.checks span {
  color: #64748b;
}
.checks i,
.checks em {
  color: #15803d;
  font-style: normal;
}
.checks button {
  padding: 2px 8px;
  border: 1px solid currentcolor;
  border-radius: 6px;
  background: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.checks button.sel {
  outline: 2px solid #2563eb;
}
.bad .hit :is(i, button) {
  color: #dc2626;
}
.warn .hit :is(i, button) {
  color: #b45309;
}
.checks-note {
  margin: 0 0 12px;
  font-size: 13px;
}
</style>
