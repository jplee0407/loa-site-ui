import { describe, it, expect } from 'vitest';
import { priceSig, quoteValidUntil } from './docs';
const calc = (fxEur, v = 5800) => ({
  lines: [
    { k: 'op', v: 9800000, cur: 'KRW', alpha: false, krw: 9800000 },
    { k: 't1', v, cur: 'EUR', alpha: false, krw: v * fxEur },
    { k: 'exp', v: null, cur: 'KRW', alpha: true, krw: 0 }
  ]
});
describe('견적 가격 비교·유효기간 (FR-17, FR-24)', () => {
  it('환율만 바뀌면 같은 값, 외화 금액이 바뀌면 다른 값', () => {
    expect(priceSig(calc(1450))).toBe(priceSig(calc(1462)));
    expect(priceSig(calc(1450))).not.toBe(priceSig(calc(1450, 6000)));
  });
  it('견적유효기간: 1개월·30일·2주, 못 읽으면 1개월', () => {
    expect(quoteValidUntil('2026-12-19T10:00:00', '1개월')).toBe('2027-01-19');
    expect(quoteValidUntil('2026-12-19T10:00:00', '30일')).toBe('2027-01-18');
    expect(quoteValidUntil('2026-12-19T10:00:00', '2주')).toBe('2027-01-02');
    expect(quoteValidUntil('2026-12-19T10:00:00', '협의')).toBe('2027-01-19');
  });
});
