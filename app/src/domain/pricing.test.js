import { describe, it, expect } from 'vitest';
import { calcQuote, bandOk } from './pricing';
const items = [
  ['OP', 1, null],
  ['T0', 1, 0],
  ['T1', 1, 1],
  ['T2', 1, 2],
  ['T3', 1, 3],
  ['RISK', 1, null],
  ['ADM', 1, null],
  ['DOC', 2, null],
  ['EXP', 2, null]
].map(([c, g, b]) => ({ item_cd: c, item_grp: g, item_nm: c, band_no: b }));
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
const fx = { EUR: 1500, USD: 1300 };
describe('견적 금액 계산', () => {
  it('1~10톤: 필수 항목만, 위해성 자료 없음, 외화 원화 환산', () => {
    const r = calcQuote({ product, prices, items, band: 0, fx });
    expect(r.lines.map(l => l.item_cd)).toEqual(['OP', 'T0', 'ADM']);
    expect(r.krw).toBe(1000 + 15000 + 200);
    expect(r.foreign).toBe(true);
  });
  it('10톤 이상: 위해성 자료 자동 포함, 선택 항목·전자수입인지', () => {
    const r = calcQuote({
      product,
      prices,
      items,
      band: 1,
      opt: { doc: true },
      fx,
      stampFee: 100000,
      sizeNm: '중소기업(중기업)'
    });
    expect(r.lines.map(l => l.item_cd)).toEqual(['OP', 'T1', 'RISK', 'ADM', 'DOC', 'STAMP']);
    expect(r.krw).toBe(1000 + 30000 + 300 + 200 + 50 + 100000);
  });
  it('노출 시나리오 금액 없음 = α, 합계 제외 (FR-63)', () => {
    const r = calcQuote({ product, prices, items, band: 1, opt: { exp: true }, fx });
    expect(r.alpha).toBe(true);
    expect(r.lines.find(l => l.item_cd === 'EXP').krw).toBe(0);
  });
  it('금액 없는 구간·최대 톤수 초과 구간은 판매 안 함 (FR-62)', () => {
    expect(bandOk(product, prices, 1)).toBe(true);
    expect(bandOk(product, prices, 2)).toBe(false);
    expect(bandOk(product, prices, 3)).toBe(false);
  });
});
