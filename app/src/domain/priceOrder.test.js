import { expect, test } from 'vitest';
import { calcOrder } from './order';
import { governmentGaps, priceOrderErrors } from './priceOrder';
import { importErrors } from './productImport';

const FX = { EUR: 1500, USD: 1400 };
const won = price_amt => ({ price_amt, currency_cd: 'KRW' });
const wrong = (prices, fx = FX) => priceOrderErrors(prices, fx).map(x => x.item);

test('높은 톤수가 더 싸면 그 구간을 알린다. 같은 값은 괜찮다', () => {
  expect(wrong({ T0: won(12000000), T1: won(11000000), T2: won(11506000), T3: won(11000000) })).toEqual(['T1', 'T3']);
  expect(wrong({ T0: won(100), T1: won(100), T2: won(200) })).toEqual([]);
});
test('빈칸과 0원은 건너뛰고 가격이 있는 바로 아래 구간과 견준다', () => {
  expect(wrong({ T0: won(300), T1: won(null), T2: won(0), T3: won(200) })).toEqual(['T3']);
  expect(wrong({ T0: won(300) })).toEqual([]);
});
test('시험자료와 정부생산자료는 따로 견준다', () => {
  expect(wrong({ T0: won(100), T1: won(900), G0: won(50), G1: won(40) })).toEqual(['G1']);
});
test('통화가 다르면 적용 환율로 바꿔 견주고, 환율이 없으면 견주지 않는다', () => {
  const prices = { T0: won(2000000), T1: { price_amt: 1000, currency_cd: 'EUR' } };
  expect(wrong(prices)).toEqual(['T1']);
  expect(wrong(prices, {})).toEqual([]);
});
test('정부생산자료만 없는 높은 톤수는 알리기만 한다. 팔지 않는 톤수는 알리지 않는다', () => {
  const prices = { T0: won(1000), T1: won(1300), T2: won(0), G0: won(200), G1: won(0) };
  expect(governmentGaps(prices).map(x => x.item)).toEqual(['G1']);
  expect(wrong(prices)).toEqual([]);
});
test('엑셀은 칸이 없는 항목의 기존 금액까지 합쳐 견준다', () => {
  const cells = (prices, saved) =>
    importErrors({ prices }, saved && { prices: saved }, [], {}, FX)
      .filter(e => e.check === 'PRICE_ORDER')
      .map(e => e.cell);
  expect(cells({ T0: ['1,200', 'KRW'], T1: ['1,100', 'KRW'] }, null)).toEqual(['price:T1']);
  expect(cells({ T1: ['1100', 'KRW'] }, { T0: [1200, 'KRW'] })).toEqual(['price:T1']);
  expect(cells({ T0: ['1200', 'KRW'], T1: ['0', 'KRW'], T2: ['1300', 'KRW'] }, null)).toEqual([]);
});
test('톤수 상향의 차액은 0원과 마이너스도 그대로, 이미 발급한 문서는 예전처럼 계산한다', () => {
  const product = { max_band: 3, noncarc_yn: 'Y', carc_yn: 'N', simple_yn: 'N' },
    order = { reg: 'UP', from: 0, band: 1, uses: 1, opt: { risk: false } };
  const ref = (prices, floorUpgrade) => calcOrder({ product, prices, order, fx: FX, floorUpgrade }).lines[0].krw;
  const same = { T0: won(1000), T1: won(1000) },
    gap = { T0: won(1000), T1: won(1300), G0: won(400) };
  expect([ref(same), ref(gap)]).toEqual([0, -100]);
  expect([ref(same, true), ref(gap, true)]).toEqual([null, 300]);
});
