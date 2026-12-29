// 서버 목록을 한 페이지씩 받는 공용 규칙 — MockGrid(구매자 목록)·AgList(관리자 목록) 공용
// 검색·기간·정렬·칸 찾기가 바뀌면 첫 페이지부터, 화면이 rows 를 새로 넘기면(저장 뒤 다시 읽기) 보던 페이지를 다시 받는다
import { ref, shallowRef, computed, watch, onUnmounted } from 'vue';
import { isPaged, allRows } from '@/api/server/pagedRows';
import { toast, errMsg } from './ui';

const TYPING_MS = 250;
const NO_COLUMNS = { sort: [], find: [] };

/**
 * @param {{rows: any, query?: object, rowKey?: string}} props query = 화면 위쪽 조건 { mine, is: {칸: 값}, has: {칸: 글자}, q, from, to }. q·기간은 목록 부품에 찾기·기간 칸이 없는 화면만 준다
 * @param {{q: any, range: any, page: any, size: any}} view 찾기 글자·기간·페이지 (목록 부품의 ref)
 */
export function useServerRows(props, { q, range, page, size }) {
  const paged = computed(() => isPaged(props.rows));
  const columns = computed(() => (paged.value ? props.rows.columns : NO_COLUMNS));
  const rows = shallowRef([]),
    total = ref(0),
    sort = ref({ sort: '', dir: '' }),
    find = ref({}); // 머리글에서 칸별로 찾는 글자
  const pages = computed(() => Math.max(1, Math.ceil(total.value / size.value)));

  const boxed = computed(() => Object.keys(props.query?.has || {}).join()); // 표 위에 찾기 칸이 따로 있는 칸
  const serverName = column => column.srv || column.key;
  const canSort = column => !paged.value || columns.value.sort.includes(serverName(column));
  const canFind = column =>
    !paged.value ||
    (columns.value.find.includes(serverName(column)) && !boxed.value.split(',').includes(serverName(column)));

  const conditions = computed(() => ({
    ...props.query,
    has: { ...props.query?.has, ...find.value },
    q: q.value.trim() || props.query?.q || '',
    by: range.value.key,
    from: range.value.from || props.query?.from || '',
    to: range.value.to || props.query?.to || '',
    ...sort.value
  }));

  let turn = 0,
    timer = 0;
  async function load() {
    const mine = ++turn;
    try {
      const answer = await props.rows.fetchPage({ ...conditions.value, page: page.value, size: size.value });
      if (mine !== turn) return; // 그 사이 조건이 또 바뀌었으면 늦게 온 답은 버린다
      rows.value = answer.rows;
      total.value = answer.total;
      if (page.value > pages.value) page.value = pages.value;
    } catch (e) {
      if (mine === turn) toast(errMsg(e), true);
    }
  }
  function loadSoon(wait) {
    turn++;
    clearTimeout(timer);
    timer = setTimeout(load, wait);
  }
  watch(
    () => paged.value && JSON.stringify(conditions.value),
    now => {
      if (!now) return;
      page.value = 1;
      loadSoon(TYPING_MS);
    }
  );
  watch(
    [() => props.rows, page, size],
    () => {
      if (paged.value) loadSoon(0);
    },
    { immediate: true }
  );
  onUnmounted(() => {
    turn++;
    clearTimeout(timer);
  });

  const all = () => allRows(props.rows, conditions.value, props.rowKey);
  return { paged, rows, total, pages, sort, find, serverName, canSort, canFind, all };
}
