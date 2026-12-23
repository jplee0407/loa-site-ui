import { describe, it, expect } from 'vitest';
import { bandOk } from './pricing';
const product = { max_band: 2 };
const prices = {
  OP: { currency_cd: 'KRW', price_amt: 1000 },
  T0: { currency_cd: 'EUR', price_amt: 10 },
  T1: { currency_cd: 'EUR', price_amt: 20 },
  T2: { currency_cd: 'EUR', price_amt: null },
  RISK: { currency_cd: 'KRW', price_amt: 300 },
  ADM: { currency_cd: 'KRW', price_amt: 200 },
  DOC: { currency_cd: 'KRW', price_amt: 50 },
  EXP: { currency_cd: 'KRW', price_amt: null }
};
describe('판매 톤수', () => {
  it('금액 없는 구간·최대 톤수 초과 구간은 판매 안 함 (FR-62)', () => {
    expect(bandOk(product, prices, 1)).toBe(true);
    expect(bandOk(product, prices, 2)).toBe(false);
    expect(bandOk(product, prices, 3)).toBe(false);
  });
});
