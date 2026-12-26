import { describe, expect, it } from 'vitest';
import { QUICK, recentDays } from './dateRange';

describe('목록의 빠른 기간 버튼', () => {
  it('버튼은 오늘·7일·전체', () => {
    expect(QUICK.map(([label]) => label)).toEqual(['오늘', '7일', '전체']);
  });
  it('오늘은 하루, 7일은 오늘을 포함한 7일', () => {
    const today = new Date(2026, 11, 26, 0, 30);
    expect(recentDays(1, today)).toEqual({ from: '2026-12-26', to: '2026-12-26' });
    expect(recentDays(7, today)).toEqual({ from: '2026-12-20', to: '2026-12-26' });
  });
  it('달과 해가 바뀌어도 7일', () => {
    expect(recentDays(7, new Date(2027, 0, 3, 23, 50))).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
});
