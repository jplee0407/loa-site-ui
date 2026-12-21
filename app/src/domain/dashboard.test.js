import { describe, it, expect } from 'vitest';
import { weekRanges, countSeries } from './dashboard';
describe('대시보드 건수 규칙 (FR-76)', () => {
  it('최근 12주: 월~일, 맨 끝이 이번 주', () => {
    const w = weekRanges('2026-12-20'); // 일요일
    expect(w.length).toBe(12);
    expect(w[11]).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(w[10]).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekRanges('2026-12-14')[11]).toEqual({ from: '2026-12-14', to: '2026-12-20' }); // 월요일
    expect(weekRanges('2026-01-01')[11].from).toBe('2025-12-29'); // 해를 넘는 주
  });
  it('이번 달(1일~오늘)·지난달(전체)·주별 건수', () => {
    const r = countSeries(
      [
        '2026-12-01T09:00:00',
        '2026-12-20T23:59:59',
        '2026-12-21T00:00:00',
        '2026-11-30T10:00:00',
        '2026-11-01T00:00:00',
        '2026-10-31T00:00:00',
        null
      ],
      '2026-12-20'
    );
    expect(r.month).toBe(2);
    expect(r.prev).toBe(2);
    expect(r.weeks[11].n).toBe(1);
    expect(r.weeks[9]).toEqual({ from: '2026-11-30', to: '2026-12-06', n: 2 });
  });
  it('1월이면 지난달은 전년 12월', () => {
    expect(countSeries(['2025-12-15T00:00:00', '2026-01-02T00:00:00'], '2026-01-05')).toMatchObject({
      month: 1,
      prev: 1
    });
  });
});
