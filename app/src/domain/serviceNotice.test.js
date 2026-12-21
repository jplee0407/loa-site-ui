// 서비스 중지 안내 상태 규칙 (FR-80) — 운영 서버도 같은 규칙
import { describe, it, expect } from 'vitest';
import { noticeState, periodText } from './serviceNotice';
const n = (o = {}) => ({ use_yn: 'Y', start_dt: '2026-12-24T02:00', end_dt: '2026-12-24T06:00', pre_days: 3, ...o });
describe('noticeState', () => {
  it('사용 안 함·시작 시각 없음 = OFF', () => {
    expect(noticeState(n({ use_yn: 'N' }), '2026-12-24T03:00')).toBe('OFF');
    expect(noticeState(n({ start_dt: null }), '2026-12-24T03:00')).toBe('OFF');
  });
  it('예고 기간 전 WAIT, 시작 3일 전부터 NOTICE', () => {
    expect(noticeState(n(), '2026-12-20T23:59')).toBe('WAIT');
    expect(noticeState(n(), '2026-12-21T02:00')).toBe('NOTICE');
    expect(noticeState(n({ pre_days: 0 }), '2026-12-24T01:59')).toBe('WAIT');
  });
  it('시작 ≤ 지금 < 끝 = ACTIVE, 끝 이후 ENDED, 끝 없으면 계속 ACTIVE', () => {
    expect(noticeState(n(), '2026-12-24T02:00:10')).toBe('ACTIVE');
    expect(noticeState(n(), '2026-12-24T06:00')).toBe('ENDED');
    expect(noticeState(n({ end_dt: null }), '2027-01-30T00:00')).toBe('ACTIVE');
  });
  it('기간 글자: 같은 날은 끝 시각만', () => {
    expect(periodText(n())).toBe('2026-12-24(목) 02:00 ~ 06:00');
    expect(periodText(n({ end_dt: '' }))).toContain('작업이 끝나는 대로');
  });
});
