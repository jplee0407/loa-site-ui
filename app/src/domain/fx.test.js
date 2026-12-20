import { describe, it, expect } from 'vitest';
import { expectedNoticeDay, fxLagDays, fxStale } from './fx';
describe('환율 기준일 (FR-75)', () => {
  it('11시 전·주말은 직전 영업일이 기대 고시일', () => {
    expect(expectedNoticeDay('2026-12-21T10:59:00')).toBe('2026-12-18'); // 월요일 오전 → 금요일
    expect(expectedNoticeDay('2026-12-21T11:00:00')).toBe('2026-12-21');
    expect(expectedNoticeDay('2026-12-20T15:00:00')).toBe('2026-12-18'); // 일요일 → 금요일
  });
  it('영업일 기준 2일 이상 늦으면 갱신 안 됨', () => {
    expect(fxLagDays('2026-12-18', '2026-12-20T15:00:00')).toBe(0);
    expect(fxStale('2026-12-18', '2026-12-22T12:00:00')).toBe(true); // 월·화 2일
    expect(fxStale('2026-12-18', '2026-12-21T12:00:00')).toBe(false); // 월 1일
  });
});
