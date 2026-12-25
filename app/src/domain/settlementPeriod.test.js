import { describe, it, expect } from 'vitest';
import { settlementPeriod, SETTLEMENT_LIMIT_ERROR, SETTLEMENT_ORDER_ERROR } from './settlementPeriod';

const TODAY = '2026-12-25';

describe('정산 보고서 조회 기간 (FR-37)', () => {
  it('비워 두면 오늘까지 최근 1년', () => {
    expect(settlementPeriod('', '', TODAY)).toEqual({ from: '2025-12-25', to: TODAY, error: '' });
  });
  it('시작일만 비우면 종료일의 1년 전부터', () => {
    expect(settlementPeriod('', '2026-03-31', TODAY).from).toBe('2025-03-31');
  });
  it('딱 1년은 되고 하루라도 넘으면 막는다', () => {
    expect(settlementPeriod('2025-12-25', TODAY, TODAY).error).toBe('');
    expect(settlementPeriod('2025-12-24', TODAY, TODAY).error).toBe(SETTLEMENT_LIMIT_ERROR);
  });
  it('1년보다 오래된 자료도 기간이 1년 안이면 된다', () => {
    expect(settlementPeriod('2024-01-01', '2024-12-31', TODAY).error).toBe('');
  });
  it('시작일이 종료일보다 늦으면 막는다', () => {
    expect(settlementPeriod('2026-12-26', '', TODAY).error).toBe(SETTLEMENT_ORDER_ERROR);
  });
  it('2월 29일의 1년 전은 2월 28일', () => {
    expect(settlementPeriod('', '2028-02-29', TODAY).from).toBe('2027-02-28');
  });
});
