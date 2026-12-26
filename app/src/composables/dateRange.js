// 목록 기간 조회 (FR-32, 2026-12-20) — MockGrid(구매자 목록)·AgList(관리자 목록, AG Grid) 공용
// dateKey = 'reg_dt' 또는 [{ key, label }] (첫 번째가 기본). 라벨이 없으면 같은 이름(key)의 칸 제목(label)을 씀
// 빠른 버튼: 오늘·7일·전체 (12-26). 7일은 오늘을 포함한 최근 7일. 손으로 날짜를 바꾸면 버튼 표시를 끔. dateKeepEmpty: 날짜가 빈 줄도 늘 보임(날인본 대기 등)
import { ref, computed, watch } from 'vue';
import { localYmd } from '@/domain/format';
export const QUICK = [
  ['오늘', 1],
  ['7일', 7],
  ['전체', null]
];
/** 오늘을 포함한 최근 N일의 시작일과 종료일 */
export function recentDays(days, today = new Date()) {
  const start = new Date(today);
  start.setDate(start.getDate() - days + 1);
  return { from: localYmd(start), to: localYmd(today) };
}
export function useDateRange(props) {
  const dks = computed(() => {
    const d = props.dateKey;
    if (!d) return [];
    return (Array.isArray(d) ? d : [{ key: d }]).map(x => ({
      key: x.key,
      label: x.label || (props.cols.find(c => c.key === x.key) || {}).label || '기간'
    }));
  });
  const dk = ref(''),
    d1 = ref(''),
    d2 = ref(''),
    quick = ref('전체');
  watch(
    dks,
    v => {
      if (v.length && !v.some(x => x.key === dk.value)) dk.value = v[0].key;
    },
    { immediate: true }
  );
  let qv = { d1: '', d2: '' }; // 빠른 버튼이 넣은 값
  function setQuick(b) {
    quick.value = b[0];
    if (b[1] === null) {
      d1.value = '';
      d2.value = '';
    } else {
      const { from, to } = recentDays(b[1]);
      d1.value = from;
      d2.value = to;
    }
    qv = { d1: d1.value, d2: d2.value };
  }
  watch([d1, d2], ([a, b]) => {
    if (a !== qv.d1 || b !== qv.d2) quick.value = !a && !b ? '전체' : '';
  });
  const inDate = r => {
    if (!dks.value.length || (!d1.value && !d2.value)) return true;
    const v = String(r[dk.value] || '').slice(0, 10);
    if (!v) return props.dateKeepEmpty;
    return (!d1.value || v >= d1.value) && (!d2.value || v <= d2.value);
  };
  const range = computed(() => ({ key: dk.value, from: d1.value, to: d2.value })); // 지금 화면의 기간 조회 값 (엑셀 창이 '화면 조회 기간'으로 씀, 12-21)
  return { dks, dk, d1, d2, quick, QUICK, setQuick, inDate, range };
}
