<!-- AG Grid 무료판 목록 (관리자 화면, 2026-12-21). 쓰는 법은 MockGrid 와 같다 — 화면에서는 MockGrid → AgList 로 이름만 바꾸면 된다
     - props·칸 정의(cols: key·label·v·cls·nosort·nm)·칸 슬롯(#c0, #c1 …)·#tools·#tools-end·ref 로 읽는 visible·range 모두 MockGrid 와 같음
     - 위 도구 줄(기간 조회·표 안에서 찾기)과 아래 쪽 이동 막대(.psize·.prange·.pnav)도 MockGrid 와 같은 모양
     - AG Grid 가 더하는 것: 칸별 필터(머리글 ☰), 칸 너비 조절·순서 끌기, Shift+머리글로 여러 칸 정렬, 틀 고정(freeze → 왼쪽 고정)
     - 칸 id 는 'c' + 순서(c0, c1 …) → 화면 테스트는 [col-id=c3] 으로 칸을 찾는다
     - 칸 필터·정렬은 v/key 값으로 한다. 슬롯으로 코드를 글자로 바꿔 보여 주는 칸은 v 로 글자를 주면 필터·정렬·찾기가 그 글자로 된다
     - 서버 목록(api/server/pagedRows.js)이면 한 페이지씩 받는다: 정렬·칸 필터는 서버가 할 수 있는 칸만, 위쪽 조건은 filter 대신 query 로 (composables/serverRows.js)
     - 칸 안 글자는 AG Grid 가 글자로만 넣는다(HTML 해석 안 함). 슬롯 안은 Vue 가 그린다 -->
<template>
  <div class="ag-list" ref="root">
    <div v-if="!noFind || dks.length || $slots.tools || $slots['tools-end']" class="grid-tools">
      <span v-if="dks.length" class="drange" role="group" aria-label="기간 조회"
        ><select v-if="dks.length > 1" class="field dk" v-model="dk" aria-label="기간 기준">
          <option v-for="x in dks" :key="x.key" :value="x.key">{{ x.label }}</option></select
        ><span v-else class="dlbl">{{ dks[0].label }}</span>
        <input class="field d1" type="date" v-model="d1" aria-label="시작일" :max="d2 || null" /><span>~</span
        ><input class="field d2" type="date" v-model="d2" aria-label="종료일" :min="d1 || null" />
        <span class="dq"
          ><button v-for="b in QUICK" :key="b[0]" type="button" :class="{ on: quick === b[0] }" @click="setQuick(b)">
            {{ b[0] }}
          </button></span
        ></span
      >
      <slot name="tools" /><span class="spacer"></span>
      <button v-if="filtered" type="button" class="btn sm ghost ag-clear" @click="clearFilters">칸 필터 지우기</button>
      <input
        v-if="!noFind"
        class="field gq"
        type="search"
        v-model="q"
        :placeholder="findPh || '표 안에서 찾기'"
        :aria-label="findPh || '표 안에서 찾기'"
      /><slot name="tools-end" />
    </div>
    <AgGridVue
      class="ag-box"
      :theme="theme"
      :locale-text="AG_GRID_LOCALE_KR"
      :column-defs="colDefs"
      :row-data="list"
      :default-col-def="defaultCol"
      :get-row-id="rowKey ? p => String(p.data[rowKey]) : undefined"
      :pagination="pager && !paged"
      :suppress-multi-sort="paged"
      :pagination-page-size="size"
      :suppress-pagination-panel="true"
      :dom-layout="scrollsInside ? 'normal' : 'autoHeight'"
      :style="scrollsInside ? { height: fzH + 'px' } : null"
      :enable-cell-text-selection="true"
      :ensure-dom-order="true"
      :suppress-column-virtualisation="true"
      :suppress-drag-leave-hides-columns="true"
      :overlay-no-rows-template="
        '<span class=&quot;muted&quot;>' + escHtml(emptyText || '조건에 맞는 자료가 없습니다.') + '</span>'
      "
      @grid-ready="onReady"
      @filter-changed="onFilter"
      @sort-changed="onSort"
      @pagination-changed="sync"
      @row-data-updated="onData"
      @first-data-rendered="fit"
      @grid-size-changed="onSize"
    />
    <div v-if="pager" class="pager-bar">
      <label
        >페이지 크기
        <select class="psize" v-model.number="size">
          <option>10</option>
          <option>20</option>
          <option>50</option>
          <option>100</option>
          <option>1000</option>
        </select></label
      >
      <span class="prange">{{
        total ? from + 1 + ' ~ ' + Math.min(from + size, total) + ' / ' + total : '0 / 0'
      }}</span>
      <span class="pnav"
        ><button type="button" :disabled="page <= 1" @click="go(1)" aria-label="처음">|&lsaquo;</button
        ><button type="button" :disabled="page <= 1" @click="go(page - 1)" aria-label="이전">&lsaquo;</button
        ><span
          >페이지
          <input
            class="pno"
            type="number"
            min="1"
            :value="page"
            @change="go(+$event.target.value)"
            aria-label="페이지 번호"
          />
          / <b class="ptotal">{{ pages }}</b></span
        ><button type="button" :disabled="page >= pages" @click="go(page + 1)" aria-label="다음">&rsaquo;</button
        ><button type="button" :disabled="page >= pages" @click="go(pages)" aria-label="마지막">&rsaquo;|</button></span
      >
    </div>
  </div>
</template>
<script setup>
import { useWindowEvent } from '@/composables/adminTabs';
import { useDateRange } from '@/composables/dateRange';
import { useServerRows } from '@/composables/serverRows';
import { byFound } from '@/domain/search';
import { ref, computed, watch, shallowRef, useSlots, defineComponent, nextTick, h } from 'vue';
import { AgGridVue } from 'ag-grid-vue3';
import {
  ModuleRegistry,
  ClientSideRowModelModule,
  ClientSideRowModelApiModule,
  PaginationModule,
  TextFilterModule,
  LocaleModule,
  RowAutoHeightModule,
  CellStyleModule,
  ColumnAutoSizeModule,
  RenderApiModule,
  ColumnApiModule,
  ValidationModule,
  themeQuartz
} from 'ag-grid-community';
import { AG_GRID_LOCALE_KR } from '@ag-grid-community/locale';
import { escHtml } from '@/domain/format';
// 쓰는 기능만 등록해 화면 파일을 줄임. 새 기능(예: 숫자·날짜 칸 필터 NumberFilterModule·DateFilterModule)을 쓰면 여기에 더함 — 빠지면 개발 모드(npm run dev)에서 경고가 나옴
ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  ClientSideRowModelApiModule,
  PaginationModule,
  TextFilterModule,
  LocaleModule,
  RowAutoHeightModule,
  CellStyleModule,
  ColumnAutoSizeModule,
  RenderApiModule,
  ColumnApiModule,
  ...(import.meta.env.DEV ? [ValidationModule] : [])
]);
// 사이트 색·글꼴에 맞춤 (style.css·full.css 의 변수)
const theme = themeQuartz.withParams({
  accentColor: 'var(--navy)',
  borderColor: 'var(--line)',
  foregroundColor: 'var(--ink)',
  headerTextColor: 'var(--ink)',
  headerFontWeight: 700,
  headerBackgroundColor: 'var(--tint)',
  fontFamily: 'inherit',
  fontSize: 14,
  rowHoverColor: '#f8fafc',
  wrapperBorderRadius: 10,
  headerHeight: 42,
  rowHeight: 42,
  cellHorizontalPadding: 12
});
const props = defineProps({
  cols: Array,
  rows: [Array, Object],
  query: Object, // 서버 목록일 때 위쪽 조건 (배열 목록은 filter)
  pager: Boolean,
  noFind: Boolean,
  findPh: String,
  rowKey: String,
  emptyText: String,
  filter: Function,
  dateKey: [String, Array],
  dateKeepEmpty: Boolean,
  freeze: { type: Number, default: 0 },
  shrinkMin: { type: Number, default: 140 } // 표가 넘칠 때 글자 칸을 줄이는 최소 너비(px). 칸에 keep: true 를 주면 줄이지 않음
});
const slots = useSlots(),
  root = ref(null);
const val = (r, c) => (typeof c.v === 'function' ? c.v(r) : r[c.key]);
// 칸 슬롯을 AG Grid 칸 안에 그리는 부품 (router-link 등 앱 기능 그대로 씀)
// 슬롯 내용은 span 하나로 감쌈: AG Grid 는 칸 부품의 첫 요소만 붙이므로, 감싸지 않으면 버튼이 둘 이상일 때 첫 버튼만 보임
const SlotCell = defineComponent({
  props: { params: { type: Object, required: true } },
  setup(p) {
    return () => {
      const s = slots['c' + p.params.ci];
      return h(
        'span',
        { class: 'slot-cell' },
        s ? s({ row: (p.params.node && p.params.node.data) || p.params.data }) : []
      );
    };
  }
});
const nmCell = p => {
  const s = document.createElement('span');
  s.className = 'nm1';
  s.title = p.value ?? '';
  s.textContent = p.value ?? '';
  return s;
}; // 긴 이름: 한 줄 + 마우스를 올리면 전체
// 정렬은 오름 ↔ 내림만(MockGrid 와 같게), 정렬 아이콘은 늘 보임. 칸 필터는 머리글의 필터 아이콘(깔때기)을 눌러 엶 — 감사로그 시범(v0.57) 모양, 12-23 상무 확인
const defaultCol = {
  resizable: true,
  minWidth: 60,
  unSortIcon: true,
  sortingOrder: ['asc', 'desc'],
  suppressHeaderMenuButton: true
};
const FIND = { debounceMs: 250 },
  // 서버가 이미 거르고 정렬해 보낸 줄을 표가 다시 거르거나 섞지 않게 한다
  SERVER_FIND = { ...FIND, filterOptions: ['contains'], maxNumConditions: 1, textMatcher: () => true };
const keepOrder = () => 0;
const q = ref(''), // 표 안에서 찾기
  page = ref(1),
  pages = ref(1),
  total = ref(0),
  size = ref(20);
// 기간 조회: 공용 규칙 (composables/dateRange.js)
const { dks, dk, d1, d2, quick, QUICK, setQuick, inDate, range } = useDateRange(props);
const server = useServerRows(props, { q, range, page, size }),
  { paged } = server;
const colDefs = computed(() =>
  props.cols.map((c, i) => {
    const wrap = /\bwrap\b/.test(c.cls || ''),
      right = /\bright\b/.test(c.cls || ''),
      blank = !c.label && c.nosort;
    return {
      colId: 'c' + i,
      headerName: c.label || '',
      valueGetter: p => val(p.data, c),
      sortable: !c.nosort && server.canSort(c),
      comparator: paged.value ? keepOrder : undefined,
      filter: !c.nosort && server.canFind(c) ? 'agTextColumnFilter' : false,
      filterParams: paged.value ? SERVER_FIND : FIND,
      cellRenderer: slots['c' + i] ? SlotCell : wrap ? undefined : nmCell, // 글자 칸은 넘치면 … + 마우스를 올리면 전체(아래 fit 에서 긴 칸을 줄임)
      cellRendererParams: { ci: i },
      cellClass: [c.cls, right ? 'ag-right-aligned-cell' : ''].filter(Boolean),
      headerClass: right ? 'ag-right-aligned-header' : undefined,
      pinned: i < props.freeze ? 'left' : undefined,
      wrapText: wrap || undefined,
      autoHeight: wrap || undefined,
      flex: wrap ? 1 : undefined,
      minWidth: wrap ? 260 : blank ? 50 : 60,
      suppressMovable: blank
    };
  })
);
// 기간·화면 조건·표 안에서 찾기는 표에 넣기 전에 거르고(MockGrid 와 같은 규칙), 칸 필터·정렬·쪽 나누기는 AG Grid 가 함
const list = computed(() => {
  if (paged.value) return server.rows.value;
  let l = (props.rows || []).filter(r => (!props.filter || props.filter(r)) && inDate(r));
  l = byFound(l, q.value, r => props.cols.map(c => val(r, c)));
  return l;
});
const api = shallowRef(null),
  filtered = ref(false);
const from = computed(() => (page.value - 1) * size.value);
// 틀 고정 목록(freeze, 상품 목록): 예전처럼 표 안에서 세로로 넘기고 머리글 줄은 고정 — 높이 = 줄 수에 맞추되 화면 높이 - 250px 까지 (최소 240px)
const winH = ref(window.innerHeight);
useWindowEvent('resize', () => {
  winH.value = window.innerHeight;
});
// 출력할 때는 표 안에 가려진 줄까지 나오게 표를 끝까지 편다
const printing = ref(false);
useWindowEvent('beforeprint', () => (printing.value = true));
useWindowEvent('afterprint', () => (printing.value = false));
const scrollsInside = computed(() => props.freeze > 0 && !printing.value);
const fzH = computed(() => {
  const n = Math.max(1, props.pager ? Math.min(size.value, total.value - from.value) : total.value);
  return Math.max(240, Math.min(42 + 36 + n * 42 + 20, winH.value - 250));
});
function sync() {
  const a = api.value;
  if (!a) return;
  if (paged.value) {
    total.value = server.total.value;
    pages.value = server.pages.value;
    return;
  }
  total.value = a.getDisplayedRowCount();
  pages.value = props.pager ? Math.max(1, a.paginationGetTotalPages()) : 1;
  page.value = props.pager ? a.paginationGetCurrentPage() + 1 : 1;
}
function go(n) {
  const a = api.value;
  if (!a || !n) return;
  if (paged.value) {
    page.value = Math.min(Math.max(n, 1), pages.value);
    return;
  }
  a.paginationGoToPage(Math.min(Math.max(n, 1), pages.value) - 1);
  sync();
}
watch([server.total, server.pages], sync);
watch(size, v => {
  if (api.value) {
    api.value.setGridOption('paginationPageSize', v);
    nextTick(() => go(1));
  }
});
watch([q, d1, d2, dk], () => nextTick(() => go(1)));
// 행 안의 값이 바뀌면(같은 줄을 고쳐 저장 등) 글자 칸을 다시 그림 — 슬롯 칸은 Vue 가 알아서 다시 그림
watch(
  () => props.rows,
  () => api.value && api.value.refreshCells({ force: true }),
  { deep: true }
);
function onReady(e) {
  api.value = e.api;
  sync();
  setTimeout(fit, 0);
}
const serverNameOf = colId => server.serverName(props.cols[+colId.slice(1)]);
function onSort() {
  if (paged.value) {
    const by = api.value.getColumnState().find(c => c.sort);
    server.sort.value = by ? { sort: serverNameOf(by.colId), dir: by.sort } : { sort: '', dir: '' };
  }
  sync();
}
function onFilter() {
  filtered.value = !!api.value && api.value.isColumnFilterPresent();
  if (paged.value)
    server.find.value = Object.fromEntries(
      Object.entries(api.value.getFilterModel()).map(([colId, f]) => [serverNameOf(colId), f.filter])
    );
  nextTick(() => go(1));
}
function clearFilters() {
  api.value && api.value.setFilterModel(null);
}
// 칸 너비: 내용에 맞추고(머리글 포함), 표가 남으면 넓혀 채움. 숨은 탭(너비 0)에서는 보일 때 다시 함
let sized = false,
  fitting = false;
const cellsOf = (id, inner = '') =>
  root.value ? root.value.querySelectorAll('.ag-cell[col-id="' + id + '"]' + inner) : []; // 너비를 재기 전에 화면을 떠났으면 없음
/** 너비를 재는 사이에 화면을 떠나 표가 없어졌는지 */
const isGone = a => !api.value || a.isDestroyed();
const visibleCols = a => a.getColumns().filter(c => c.isVisible());
const widthSum = cols => cols.reduce((s, c) => s + c.getActualWidth(), 0);
/** 글꼴이 다 오고 칸 안 버튼(Vue)이 그려질 때까지. 먼저 재면 글자보다 좁아진다 */
async function waitForDraw() {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  } catch (e) {
    /* 글꼴 확인 못 해도 계속 */
  }
  await new Promise(r => setTimeout(r, 60));
}
/** 보정: 화면에 그려진 칸 내용이 칸보다 넓으면(버튼 묶음 등 AG Grid 측정이 놓치는 것) 그만큼 넓힌다 */
function widenToContent(a, keys) {
  const contentWidth = td =>
    [...td.querySelectorAll(':scope > *, :scope .btns')].reduce((m, e) => Math.max(m, e.scrollWidth), 0) + 26;
  const fix = [];
  for (const key of keys) {
    const need = [...cellsOf(key)].reduce((m, td) => Math.max(m, td.scrollWidth, contentWidth(td)), 0);
    const col = a.getColumn(key);
    if (col && need > col.getActualWidth()) fix.push({ key, newWidth: Math.ceil(need) });
  }
  if (fix.length) a.setColumnWidths(fix);
}
/** 표보다 넓으면(긴 글자 칸 때문에 오른쪽 칸이 화면 밖으로 밀림, 12-23) 긴 글자 칸부터 줄인다. 최소 shrinkMin 까지, 버튼 칸과 keep 칸은 그대로 */
function shrinkLongText(a, room) {
  const cols = visibleCols(a),
    over = widthSum(cols) - room;
  const min = props.shrinkMin,
    keeps = colDefs.value.filter((c, i) => props.cols[i].keep).map(c => c.colId);
  const isText = c =>
    c.getColDef().headerName &&
    !keeps.includes(c.getColId()) &&
    !cellsOf(c.getColId(), ' :is(.btn, .btns, button)').length;
  const long = cols.filter(c => isText(c) && c.getActualWidth() > min),
    extra = widthSum(long) - min * long.length;
  if (over <= 0 || extra <= 0) return;
  const rate = Math.min(1, over / extra);
  const shrunk = w => Math.floor(w - (w - min) * rate);
  a.setColumnWidths(long.map(c => ({ key: c.getColId(), newWidth: shrunk(c.getActualWidth()) })));
}
/** 표가 남으면 남는 너비를 글자 칸에 비율대로 나눈다(버튼만 있는 칸은 그대로). sizeColumnsToFit 은 칸을 똑같이 만들어 쓰지 않음 */
function fillRoom(a, room) {
  const cols = visibleCols(a),
    left = room - widthSum(cols);
  if (left <= 0 || colDefs.value.some(c => c.flex)) return;
  const grow = cols.filter(c => c.getColDef().headerName),
    rate = 1 + left / (widthSum(grow) || 1);
  a.setColumnWidths(grow.map(c => ({ key: c.getColId(), newWidth: Math.floor(c.getActualWidth() * rate) })));
}
async function fit() {
  const el = root.value && root.value.querySelector('.ag-root');
  if (!api.value || sized || fitting || !el || !el.clientWidth) return;
  const a = api.value;
  fitting = true;
  await waitForDraw();
  fitting = false;
  if (!el.clientWidth || isGone(a)) return;
  const keys = colDefs.value.filter(c => !c.flex).map(c => c.colId);
  a.autoSizeColumns(keys, false);
  sized = list.value.length > 0; // 자료가 없으면 칸 제목에 맞추고, 자료가 오면 다시 맞춤
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (isGone(a)) return; // AG Grid 가 너비를 화면에 적용한 뒤
  const room = el.clientWidth - 2;
  widenToContent(a, keys);
  shrinkLongText(a, room);
  fillRoom(a, room);
}
// 새 자료가 오면(저장 뒤 다시 읽기 등) 칸 안 버튼(슬롯)도 새 줄 값으로 다시 그림 — 안 그러면 [수정]이 옛 값을 엶
function onData() {
  sync();
  if (api.value) api.value.refreshCells({ force: true });
  if (!sized) setTimeout(fit, 0);
}
function onSize(e) {
  if (!sized && e.clientWidth > 0) fit();
}
function visibleRows() {
  const out = [];
  if (api.value) api.value.forEachNodeAfterFilterAndSort(n => n.data && out.push(n.data));
  else out.push(...list.value);
  return out;
}
// visible: 화면에 걸러진 줄 전체(칸 필터·정렬까지), range: 지금 기간 조회 값 — MockGrid 와 같은 이름
defineExpose({
  get visible() {
    return visibleRows();
  },
  visibleRows,
  allRows: async () => (paged.value ? server.all() : visibleRows()), // 조건에 맞는 줄 전체 (엑셀)
  range
});
</script>
<!-- 칸 안 버튼 줄은 한 줄로: 칸 너비를 재는 AG Grid 측정 상자는 이 부품 밖에 있어 전역 규칙으로 둠 -->
<style>
.ag-cell .btns {
  flex-wrap: nowrap;
}
.ag-cell .btn {
  white-space: nowrap;
}
.ag-cell .slot-cell {
  white-space: nowrap;
  min-width: 0;
}
.ag-cell .slot-cell:has(.nm1) {
  overflow: hidden;
}
.ag-cell .nm1 {
  display: block;
  min-width: 0;
}
.ag-cell-wrapper,
.ag-cell-value {
  min-width: 0;
  max-width: 100%;
} /* 줄인 칸의 … 가 옆 칸에 붙지 않게 칸 안(여백 안쪽)에서 자름 */
.ag-cell-wrap-text .slot-cell {
  white-space: normal;
}
/* 오른쪽 정렬(금액) 머리글도 글자 → 정렬 → 필터 순서로: AG Grid 기본은 필터가 글자 왼쪽 (12-23) */
.ag-header-cell.ag-right-aligned-header .ag-cell-label-container {
  flex-direction: row-reverse;
}
.ag-header-cell.ag-right-aligned-header .ag-header-cell-label {
  flex-direction: row;
  justify-content: flex-end;
}
.ag-header-cell.ag-right-aligned-header .ag-sort-indicator-icon {
  padding-left: var(--ag-spacing, 6px);
  padding-right: 0;
}
.ag-header-cell.ag-right-aligned-header .ag-header-cell-filter-button {
  margin-left: var(--ag-spacing, 6px);
  margin-right: 0;
}
</style>
<style scoped>
.ag-box {
  width: 100%;
}
.ag-box :deep(.ag-cell) {
  display: flex;
  align-items: center;
  line-height: 1.4;
}
.ag-box :deep(.ag-cell-wrap-text) {
  line-height: 1.5;
  padding-top: 9px;
  padding-bottom: 9px;
}
.ag-box :deep(.ag-right-aligned-cell) {
  justify-content: flex-end;
}
.ag-box :deep(.nm1) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ag-box :deep(.ag-floating-filter-input input) {
  font-size: 13px;
}
.ag-box :deep(.ag-layout-auto-height .ag-center-cols-viewport),
.ag-box :deep(.ag-layout-auto-height .ag-center-cols-container) {
  min-height: 44px;
} /* 줄이 적을 때 아래 빈 공간 줄임(자료 없음 안내는 보임) */
.ag-box :deep(.ag-floating-filter-input input::placeholder) {
  color: #b6bcc6;
}
</style>
