<!-- 수기 발급 이력 (FR-91): tab이 quote면 견적서 이력, app이면 신청서 이력 -->
<template>
  <div id="mq-list" class="panel subpanel">
    <div class="grid-tools">
      <span class="drange" role="group" aria-label="기간 조회"
        ><span class="dlbl">{{ tab === 'quote' ? '발급일시' : '작성일시' }}</span>
        <input v-model="search.from" class="field d1" type="date" aria-label="시작일" :max="search.to || null" /><span
          >~</span
        ><input v-model="search.to" class="field d2" type="date" aria-label="종료일" :min="search.from || null" />
        <span class="dq"
          ><button
            v-for="[name, period] in PERIODS"
            :key="name"
            type="button"
            :class="{ on: search.from === period.from && search.to === period.to }"
            @click="Object.assign(search, period)"
          >
            {{ name }}
          </button></span
        ></span
      ><span class="spacer"></span
      ><input
        id="mq-find"
        v-model="search.q"
        class="field gq mq-word"
        type="search"
        placeholder="업체명 · 물질명 · CAS · 번호"
        aria-label="업체명, 물질명, CAS, 번호로 찾기"
      /><button class="btn sm" id="mq-xls" type="button" @click="excel">엑셀 내려받기</button>
    </div>
    <MockGrid
      v-if="tab === 'quote'"
      id="mq-quo"
      ref="grid"
      key="quote"
      :cols="QUOTE_COLS"
      :rows="foundQuotes"
      :query="search"
      row-key="quote_no"
      pager
      no-find
    >
      <template #c2="{ row }"
        ><b class="nm1 mq-nm" :title="row.items.map(i => i.name_ko).join(', ')">{{ row.items[0].name_ko }}</b
        ><span v-if="row.items.length > 1"> 외 {{ row.items.length - 1 }}건</span><br /><small class="muted">{{
          row.items[0].cas_no
        }}</small></template
      >
      <template #c6="{ row }"
        ><a href="#" class="qno" title="견적서 보기" @click.prevent="view(row.quote_no)">{{
          row.quote_no
        }}</a></template
      >
      <template #c7="{ row }"
        ><span v-if="row.expired" class="tag no">만료</span
        ><template v-else>{{ row.valid_until }}까지</template></template
      >
      <template #c9="{ row }"
        ><button
          class="btn sm"
          type="button"
          :disabled="!!busy"
          @click="save(row.quote_no, saveManualQuote, row.quote_no)"
        >
          {{ busy === row.quote_no ? progress : '견적서 다운로드' }}</button
        ><button v-if="row.has_application" class="btn sm ghost" type="button" @click="showApplications(row.quote_no)">
          신청서 보기</button
        ><button v-else-if="!row.expired" class="btn sm primary" type="button" @click="$emit('open', row.quote_no)">
          신청서 만들기
        </button></template
      >
    </MockGrid>
    <MockGrid
      v-else
      id="mq-app"
      ref="grid"
      key="application"
      :cols="APP_COLS"
      :rows="foundApplications"
      :query="search"
      row-key="manual_app_id"
      pager
      no-find
    >
      <template #c2="{ row }"
        ><b class="nm1 mq-nm" :title="row.name_ko">{{ row.name_ko }}</b
        ><br /><small class="muted">{{ row.cas_no }}</small></template
      >
      <template #c6="{ row }"
        ><a href="#" class="qno" title="견적서 보기" @click.prevent="view(row.quote_no)">{{
          row.quote_no
        }}</a></template
      >
      <template #c9="{ row }"
        ><button
          class="btn sm"
          type="button"
          :disabled="!!busy"
          @click="save(row.doc_no, saveManualApplication, row.manual_app_id)"
        >
          {{ busy === row.doc_no ? progress : '신청서 다운로드' }}</button
        ><button v-if="!row.expired" class="btn sm ghost" type="button" @click="$emit('open', row.quote_no, true)">
          고치기
        </button></template
      >
    </MockGrid>
  </div>
  <QuoteModal
    v-if="shown"
    :snapshot="shown"
    :parts="quoteParts(shown)"
    :download="() => run(() => saveManualQuote(shown.no))"
    @close="shown = null"
  />
</template>
<script setup>
import { computed, ref, watch } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { saveManualApplication, saveManualQuote } from '@/composables/manualDocs';
import { run } from '@/composables/ui';
import { downloadXlsx } from '@/composables/xlsx';
import { num, ymdhm } from '@/domain/format';
import { recentDays } from '@/composables/dateRange';
import { findHistory, quoteParts, recentMonths } from '@/domain/manualQuote';
import { bandText, regFullNm } from '@/domain/order';

const tab = defineModel('tab', { type: String, required: true }),
  search = defineModel('search', { type: Object, required: true }); // 찾는 조건 { q, from, to }. 바꾸면 바로 찾는다
defineEmits(['open']);

const PERIODS = [
  ['오늘', recentDays(1)],
  ['7일', recentDays(7)],
  ['3개월', recentMonths(3)],
  ['전체', { from: '', to: '' }]
];
const band = i => bandText({ reg: i.reg_cd, from: i.from_band_no, band: i.band_no });
const won = v => num(v) + '원';
/** 물질마다 다를 수 있는 값: 첫 물질의 값에 '외'를 붙인다 */
const firstOf = (row, text) => {
  const all = [...new Set(row.items.map(text))];
  return all[0] + (all.length > 1 ? ' 외' : '');
};
const QUOTE_COLS = [
  { label: '발급일시', v: r => ymdhm(r.issue_dt) },
  { label: '업체명', key: 'company_nm', nm: true },
  { label: '물질명', v: r => r.items[0].name_ko },
  { label: '등록 구분', v: r => firstOf(r, i => regFullNm(i.reg_cd, i.use_kind_cd)) },
  { label: '톤수', v: r => firstOf(r, band) },
  { label: '견적금액', key: 'total_krw', v: r => won(r.total_krw), cls: 'right' },
  { label: '견적번호', key: 'quote_no' },
  { label: '유효기간', key: 'valid_until' },
  { label: '발급한 관리자', key: 'admin_nm' },
  { label: '문서', cls: 'mq-act' }
].map(c => ({ ...c, nosort: true }));
const APP_COLS = [
  { label: '작성일시', v: r => ymdhm(r.reg_dt) },
  { label: '업체명', key: 'company_nm', nm: true },
  { label: '물질명', key: 'name_ko' },
  { label: '등록 구분', v: r => regFullNm(r.reg_cd, r.use_kind_cd) },
  { label: '톤수', v: band },
  { label: '견적금액', v: r => won(r.amount_krw), cls: 'right' },
  { label: '기준 견적서', key: 'quote_no' },
  { label: '계약일', key: 'contract_dt' },
  { label: '작성한 관리자', key: 'admin_nm' },
  { label: '문서', cls: 'mq-act' }
].map(c => ({ ...c, nosort: true }));

const quotes = ref([]),
  applications = ref([]),
  grid = ref(null),
  shown = ref(null);
/** 서버 목록은 서버가 조건대로 찾아 보낸다 */
const found = (rows, dateKey, wordsOf) =>
  Array.isArray(rows) ? findHistory(rows, search.value, r => r[dateKey], wordsOf) : rows;
const foundQuotes = computed(() =>
  found(quotes.value, 'issue_dt', r => [r.quote_no, r.company_nm, ...r.items.flatMap(i => [i.name_ko, i.cas_no])])
);
const foundApplications = computed(() =>
  found(applications.value, 'reg_dt', r => [r.doc_no, r.company_nm, r.name_ko, r.cas_no])
);

async function load() {
  if (tab.value === 'quote') quotes.value = await run(() => api.listManualQuotes());
  else applications.value = await run(() => api.listManualApplications());
}
watch(tab, load, { immediate: true });
function showApplications(quoteNo) {
  Object.assign(search.value, { q: quoteNo, from: '', to: '' });
  tab.value = 'app';
}
async function view(quoteNo) {
  shown.value = (await run(() => api.getManualQuote({ quote_no: quoteNo }))).snapshot;
}

const busy = ref(''), // 만드는 중인 문서 번호
  progress = ref('');
async function save(no, make, ...what) {
  busy.value = no;
  progress.value = '만드는 중';
  try {
    await run(() =>
      make(...what, (done, all) => (progress.value = all > 1 ? `만드는 중 (${done}/${all})` : '만드는 중'))
    );
  } finally {
    busy.value = '';
  }
}

async function excel() {
  const rows = await run(() => grid.value.allRows());
  if (tab.value === 'quote')
    await downloadXlsx(
      '수기 견적서 이력.xlsx',
      ['발급일시', '견적번호', '업체명', '물질명', 'CAS', '등록 구분', '톤수', '금액(원)', '유효기간', '발급한 관리자'],
      rows.flatMap(r =>
        r.items.map(i => [
          ymdhm(r.issue_dt),
          r.quote_no,
          r.company_nm,
          i.name_ko,
          i.cas_no,
          regFullNm(i.reg_cd, i.use_kind_cd),
          band(i),
          i.amount_krw,
          r.valid_until,
          r.admin_nm
        ])
      )
    );
  else
    await downloadXlsx(
      '수기 신청서 이력.xlsx',
      ['작성일시', '문서번호', '업체명', '물질명', 'CAS', '등록 구분', '톤수', '금액(원)', '계약일', '작성한 관리자'],
      rows.map(r => [
        ymdhm(r.reg_dt),
        r.doc_no,
        r.company_nm,
        r.name_ko,
        r.cas_no,
        regFullNm(r.reg_cd, r.use_kind_cd),
        band(r),
        r.amount_krw,
        r.contract_dt,
        r.admin_nm
      ])
    );
}
</script>
<style scoped>
#mq-list :deep(td) {
  white-space: nowrap;
}
.mq-word {
  width: 260px;
}
.mq-nm {
  max-width: min(180px, 8.5vw);
  vertical-align: bottom;
}
.qno {
  color: var(--navy);
  font-weight: 600;
  text-decoration: underline;
}
#mq-list :deep(.mq-act .btn + .btn) {
  margin-left: 6px;
}
</style>
