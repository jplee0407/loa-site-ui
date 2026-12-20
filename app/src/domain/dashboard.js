// 관리자 대시보드 건수 규칙 (FR-76, docs/screens/SCR-A-15.md) — 운영 서버도 같은 규칙으로 센다
// 이번 달 = 1일 ~ 오늘, 지난달 = 1일 ~ 말일, 주 = 월요일 ~ 일요일, 최근 12주(맨 끝이 이번 주)
const z = x => ('0' + x).slice(-2);
const ymd = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const WEEKS = 12;
// today: 'YYYY-MM-DD' (서버 시각 기준). 반환: 주마다 { from, to } (YYYY-MM-DD)
export function weekRanges(today, n = WEEKS) {
  const [y, m, d] = today.split('-').map(Number); const t = new Date(y, m - 1, d);
  const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7)); // 이번 주 월요일
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const a = new Date(mon); a.setDate(mon.getDate() - 7 * i); const b = new Date(a); b.setDate(a.getDate() + 6); out.push({ from: ymd(a), to: ymd(b) }); }
  return out;
}
// dates: 일시 문자열 목록('YYYY-MM-DDTHH:mm:ss'). 반환: { month, prev, weeks: [{ from, to, n }] }
export function countSeries(dates, today) {
  const ds = dates.filter(Boolean).map(x => String(x).slice(0, 10));
  const ym = today.slice(0, 7); const [y, m] = ym.split('-').map(Number); const pd = new Date(y, m - 2, 1); const pym = `${pd.getFullYear()}-${z(pd.getMonth() + 1)}`;
  return {
    month: ds.filter(x => x.slice(0, 7) === ym && x <= today).length,
    prev: ds.filter(x => x.slice(0, 7) === pym).length,
    weeks: weekRanges(today).map(w => ({ ...w, n: ds.filter(x => x >= w.from && x <= w.to).length }))
  };
}
