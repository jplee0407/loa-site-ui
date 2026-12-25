<!-- 일괄 등록 2단계: 검증 결과 (FR-42). 오류나 확인하지 않은 주의가 있으면 색칠한 엑셀을 받아 고치게 하고, 없으면 다음으로 -->
<template>
  <h2>2. 검증 결과</h2>
  <ImportCounts id="xcounts" :boxes="boxes" :picked="picked" clickable @pick="picked = $event" />
  <p v-if="blocked" class="stop" id="xstop">
    <b>{{ blockText }} 있어 등록할 수 없습니다.</b><br />
    아래 엑셀을 내려받아 색칠된 칸을 고친 뒤 파일 업로드부터 다시 진행해 주세요. 값이 맞는 주의는 엑셀의 '{{
      REVIEW_SHEET
    }}' 시트에서 [{{ OK_WORD }}]을 고르면 됩니다.
  </p>
  <p v-else class="pass" id="xpass">
    <b>모든 검증을 통과했습니다.</b
    >{{ confirmedCount ? ` 맞음으로 확인한 주의 ${n(confirmedCount)}건이 있습니다.` : '' }}
    [다음]을 누르면 등록합니다. 엑셀에 없는 상품은 바뀌지 않습니다.
  </p>
  <ImportChecks :counts="checkCounts" :picked="picked" @pick="picked = $event" />
  <template v-if="showsIssues">
    <h3 class="issue-head">
      {{ issueTitle }} {{ n(shownIssues.length) }}건
      <button v-if="picked !== 'issues'" type="button" class="link" id="xissue-all" @click="picked = 'issues'">
        오류·주의 모두 보기
      </button>
    </h3>
    <AgList id="xres" :cols="COLS" :rows="shownIssues" :pager="shownIssues.length > PAGE" no-find
      ><template #c0="{ row }"
        ><span class="tag" :class="row.kind === '오류' ? 'no' : 'warn'">{{ row.kind }}</span></template
      ></AgList
    >
  </template>
  <ImportChanges v-else :key="picked" :rows="rows" :items="items" :kind="KINDS[picked] || ''" />
  <div class="btns" style="margin-top: 12px">
    <button class="btn ghost" type="button" id="xback" @click="$emit('back')">이전</button
    ><button
      v-if="blocked"
      class="btn primary"
      type="button"
      id="xfixxls"
      :disabled="downloading"
      @click="$emit('download')"
    >
      {{ downloading ? '엑셀을 만드는 중' : '색칠된 엑셀 다운로드' }}</button
    ><button
      class="btn"
      :class="{ primary: !blocked }"
      type="button"
      id="xcommit"
      :disabled="blocked"
      @click="$emit('next')"
    >
      다음
    </button>
  </div>
</template>
<script setup>
import { ref, computed } from 'vue';
import AgList from '@/components/AgList.vue';
import ImportCounts from '@/components/ImportCounts.vue';
import ImportChecks from './ImportChecks.vue';
import ImportChanges from './ImportChanges.vue';
import { CHECKS } from '@/domain/productImport';
import { issueRows, pendingWarns, OK_WORD, REVIEW_SHEET } from '@/composables/importReview';
const props = defineProps({
  rows: { type: Array, required: true }, // 검증 결과 (confirmed 를 붙인 것)
  items: { type: Array, required: true },
  downloading: Boolean
});
defineEmits(['back', 'next', 'download']);
const PAGE = 20,
  KINDS = { created: '신규', updated: '갱신' },
  ISSUE_KINDS = { errors: '오류', warns: '주의' };
const COLS = [
  { key: 'kind', label: '구분', nosort: true },
  { key: 'row_no', label: '엑셀 줄', nosort: true },
  { key: 'cas_no', label: 'CAS No.', nosort: true },
  { key: 'name_ko', label: '물질명', nm: true, nosort: true },
  { key: 'label', label: '칸', nosort: true },
  { key: 'text', label: '사유', cls: 'wrap', nosort: true }
];
const n = v => v.toLocaleString('ko-KR');
const count = test => props.rows.filter(test).length;
const errorCount = computed(() => count(r => r.kind === '오류')),
  warnCount = computed(() => count(r => pendingWarns(r).length)),
  confirmedCount = computed(() => props.rows.reduce((sum, r) => sum + r.confirmed.length, 0)),
  blocked = computed(() => errorCount.value + warnCount.value > 0),
  blockText = computed(() => {
    const errors = errorCount.value && `오류 상품 ${n(errorCount.value)}건`,
      warns = warnCount.value && `주의 상품 ${n(warnCount.value)}건`;
    return (errors && warns ? `${errors}과 ${warns}` : errors || warns) + '이';
  });
const boxes = computed(() => [
  { key: 'all', label: '전체', count: props.rows.length },
  { key: 'created', label: '신규', count: count(r => r.kind === '신규') },
  { key: 'updated', label: '갱신', count: count(r => r.kind === '갱신') },
  { key: 'warns', label: '주의', count: warnCount.value, tone: 'warn' },
  { key: 'errors', label: '오류', count: errorCount.value, tone: 'bad' }
]);
const issues = computed(() => issueRows(props.rows, props.items)),
  checkCounts = computed(() => {
    const counts = {};
    for (const x of issues.value) counts[x.check] = (counts[x.check] || 0) + 1;
    return counts;
  });
// 고른 것: 건수 상자(all·created·updated·warns·errors), 검증 항목(CAS …), issues(오류·주의 모두)
const picked = ref(blocked.value ? 'issues' : 'all');
const check = computed(() => [...CHECKS.errors, ...CHECKS.warns].find(c => c.key === picked.value)),
  showsIssues = computed(() => !!check.value || picked.value === 'issues' || picked.value in ISSUE_KINDS),
  issueTitle = computed(() => (check.value ? check.value.name : ISSUE_KINDS[picked.value] || '오류·주의')),
  shownIssues = computed(() =>
    issues.value.filter(x =>
      check.value ? x.check === picked.value : picked.value === 'issues' || x.kind === ISSUE_KINDS[picked.value]
    )
  );
</script>
<style scoped>
.stop,
.pass {
  margin: 0;
  padding: 12px 14px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.7;
}
.stop {
  background: #fef2f2;
  color: #991b1b;
}
.pass {
  background: #f0fdf4;
  color: #166534;
}
.issue-head {
  margin: 14px 0 6px;
  font-size: 15px;
}
.issue-head .link {
  margin-left: 8px;
  font-size: 13px;
}
</style>
