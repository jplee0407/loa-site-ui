// 환율 기준일 규칙 (FR-75) — 운영 서버도 같은 규칙. 날짜는 'YYYY-MM-DD', 시각은 now() 형식('YYYY-MM-DDTHH:mm:ss', 한국 시간)
// 영업일은 월~금 (공휴일은 운영에서 목록으로 반영). 매매기준율은 영업일 11시 무렵 고시.
export const FX_STALE_DAYS = 2; // 마지막 고시일이 영업일 기준 이만큼 지나면 '갱신 안 됨'
const day = s => new Date(s.slice(0, 10) + 'T00:00:00Z');
const ymd = d => d.toISOString().slice(0, 10);
const weekday = d => { const w = d.getUTCDay(); return w !== 0 && w !== 6; };
const prev = d => new Date(d.getTime() - 86400000);
// 지금 시각 기준으로 나와 있어야 할 가장 최근 고시일
export function expectedNoticeDay(nowIso) {
  let d = day(nowIso); const beforeNotice = Number(nowIso.slice(11, 13)) < 11;
  if (beforeNotice || !weekday(d)) { d = prev(d); while (!weekday(d)) d = prev(d); }
  return ymd(d);
}
// 고시일이 기대 고시일보다 영업일로 며칠 늦었는지 (0 = 최신)
export function fxLagDays(noticeDt, nowIso) {
  const exp = day(expectedNoticeDay(nowIso)); let d = day(noticeDt), n = 0;
  while (d < exp) { d = new Date(d.getTime() + 86400000); if (weekday(d)) n++; }
  return n;
}
export const fxStale = (noticeDt, nowIso) => fxLagDays(noticeDt, nowIso) >= FX_STALE_DAYS;
