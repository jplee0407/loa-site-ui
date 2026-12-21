<!-- AG Grid 무료판 목록 (2026-12-21 시범: 감사로그). 쓰는 법은 MockGrid와 비슷하게 맞춤
     - 위 도구 줄(기간 조회·조건 칸·표 안에서 찾기)은 MockGrid와 같은 모양
     - 표 = AG Grid: 머리글 정렬(Shift+클릭 여러 칸), 칸별 필터(머리글 ☰), 칸 너비 조절·순서 끌기, 페이지 크기
     - cols = AG Grid columnDefs 그대로 (valueGetter 로 화면에 보일 글자를 주면 정렬·필터·찾기가 같은 글자를 씀)
     - 화면에 걸러진 줄 = visibleRows() (엑셀 내려받기용, 칸 필터·정렬까지 반영) -->
<template>
  <div class="ag-list">
    <div v-if="!noFind || dks.length || $slots.tools || $slots['tools-end']" class="grid-tools">
      <span v-if="dks.length" class="drange" role="group" aria-label="기간 조회"><select v-if="dks.length > 1" class="field dk" v-model="dk" aria-label="기간 기준"><option v-for="x in dks" :key="x.key" :value="x.key">{{ x.label }}</option></select><span v-else class="dlbl">{{ dks[0].label }}</span>
        <input class="field d1" type="date" v-model="d1" aria-label="시작일" :max="d2 || null"><span>~</span><input class="field d2" type="date" v-model="d2" aria-label="종료일" :min="d1 || null">
        <span class="dq"><button v-for="b in QUICK" :key="b[0]" type="button" :class="{ on: quick === b[0] }" @click="setQuick(b)">{{ b[0] }}</button></span></span>
      <slot name="tools" /><span class="spacer"></span>
      <button v-if="filtered" type="button" class="btn sm ghost ag-clear" @click="clearFilters">칸 필터 지우기</button>
      <input v-if="!noFind" class="field gq" type="search" v-model="q" :placeholder="findPh || '표 안에서 찾기'" :aria-label="findPh || '표 안에서 찾기'"><slot name="tools-end" /></div>
    <AgGridVue class="ag-box" :theme="theme" :locale-text="AG_GRID_LOCALE_KR" :column-defs="cols" :row-data="list" :default-col-def="defaultCol" :get-row-id="rowKey ? p => String(p.data[rowKey]) : undefined"
      :quick-filter-text="q" :pagination="true" :pagination-page-size="20" :pagination-page-size-selector="[10, 20, 50, 100, 1000]" dom-layout="autoHeight"
      :enable-cell-text-selection="true" :ensure-dom-order="true" :overlay-no-rows-template="'<span class=&quot;muted&quot;>' + (emptyText || '조건에 맞는 자료가 없습니다.') + '</span>'"
      @grid-ready="onReady" @filter-changed="onFilter" />
  </div>
</template>
<script setup>
import { ref, computed, watch, shallowRef } from 'vue';
import { AgGridVue } from 'ag-grid-vue3';
import { ModuleRegistry, ClientSideRowModelModule, ClientSideRowModelApiModule, PaginationModule, TextFilterModule, QuickFilterModule, LocaleModule, RowAutoHeightModule, CellStyleModule, ValidationModule, themeQuartz } from 'ag-grid-community';
import { AG_GRID_LOCALE_KR } from '@ag-grid-community/locale';
// 쓰는 기능만 등록해 화면 파일을 줄임. 새 기능(예: 숫자·날짜 칸 필터 NumberFilterModule·DateFilterModule)을 쓰면 여기에 더함 — 빠지면 개발 모드(npm run dev)에서 경고가 나옴
ModuleRegistry.registerModules([ClientSideRowModelModule, ClientSideRowModelApiModule, PaginationModule, TextFilterModule, QuickFilterModule, LocaleModule, RowAutoHeightModule, CellStyleModule, ...(import.meta.env.DEV ? [ValidationModule] : [])]);
// 사이트 색·글꼴에 맞춤 (style.css·full.css 의 변수)
const theme = themeQuartz.withParams({ accentColor: 'var(--navy)', borderColor: 'var(--line)', foregroundColor: 'var(--ink)', headerTextColor: 'var(--ink)', headerFontWeight: 700, headerBackgroundColor: 'var(--tint)', fontFamily: 'inherit', fontSize: 14, rowHoverColor: '#f8fafc', wrapperBorderRadius: 10, headerHeight: 42, rowHeight: 40 });
const props = defineProps({ cols: Array, rows: Array, noFind: Boolean, findPh: String, rowKey: String, emptyText: String, filter: Function, dateKey: [String, Array], dateKeepEmpty: Boolean });
const defaultCol = { sortable: true, resizable: true, filter: true, floatingFilter: false, minWidth: 90, unSortIcon: true, sortingOrder: ['asc', 'desc'] }; // 정렬은 오름 ↔ 내림만(MockGrid 와 같게, '정렬 없음' 단계 없음)
// 기간 조회: MockGrid 와 같은 규칙 (dateKey = 'reg_dt' 또는 [{ key, label }], 빠른 버튼 1개월·3개월·전체)
const dks = computed(() => { const d = props.dateKey; if (!d) return []; return (Array.isArray(d) ? d : [{ key: d }]).map(x => ({ key: x.key, label: x.label || ((props.cols.find(c => c.field === x.key || c.colId === x.key) || {}).headerName) || '기간' })); });
const dk = ref(''), d1 = ref(''), d2 = ref(''), quick = ref('전체'), q = ref('');
watch(dks, v => { if (v.length && !v.some(x => x.key === dk.value)) dk.value = v[0].key; }, { immediate: true });
const z = x => ('0' + x).slice(-2), day = t => t.getFullYear() + '-' + z(t.getMonth() + 1) + '-' + z(t.getDate());
const QUICK = [['1개월', 'm1'], ['3개월', 'm3'], ['전체', null]];
let qv = { d1: '', d2: '' };
function setQuick(b) { quick.value = b[0]; if (b[1] === null) { d1.value = ''; d2.value = ''; } else { const t = new Date(), f = new Date(t); f.setMonth(t.getMonth() - +b[1].slice(1)); d1.value = day(f); d2.value = day(t); } qv = { d1: d1.value, d2: d2.value }; }
watch([d1, d2], ([a, b]) => { if (a !== qv.d1 || b !== qv.d2) quick.value = !a && !b ? '전체' : ''; });
const inDate = r => { if (!dks.value.length || (!d1.value && !d2.value)) return true; const v = String(r[dk.value] || '').slice(0, 10); if (!v) return props.dateKeepEmpty; return (!d1.value || v >= d1.value) && (!d2.value || v <= d2.value); };
// 기간·화면 조건 칸은 표에 넣기 전에 거르고, 칸 필터·정렬·찾기는 AG Grid 가 함
const list = computed(() => (props.rows || []).filter(r => (!props.filter || props.filter(r)) && inDate(r)));
const api = shallowRef(null), filtered = ref(false);
function onReady(e) { api.value = e.api; }
function onFilter() { filtered.value = !!api.value && api.value.isColumnFilterPresent(); }
function clearFilters() { api.value && api.value.setFilterModel(null); }
function visibleRows() { const out = []; if (api.value) api.value.forEachNodeAfterFilterAndSort(n => n.data && out.push(n.data)); else out.push(...list.value); return out; }
defineExpose({ visibleRows, range: computed(() => ({ key: dk.value, from: d1.value, to: d2.value })) });
</script>
<style scoped>
.ag-box { width: 100%; }
.ag-box :deep(.tag) { line-height: 1.6; }
</style>
