import { expect, test } from 'vitest';
import { sampleProducts } from './sampleQuote';

const product = (id, kcia, more = {}) => ({
  id,
  kcia,
  sale: true,
  status: '판매중',
  max: 3,
  price: { t1: [100] },
  ...more
});
const ids = list => list.map(m => m.id);
const KCIA = { kcia: true, reg: 'NEW' },
  OTHER = { kcia: false, reg: 'NEW' };

test('고른 구분의 물질을 먼저 쓴다. 통합은 두 개, 물질별은 하나', () => {
  const list = [product(1, true), product(2, false), product(3, true), product(4, false)];
  expect(ids(sampleProducts(list, true, KCIA))).toEqual([1, 3]);
  expect(ids(sampleProducts(list, true, OTHER))).toEqual([2, 4]);
  expect(ids(sampleProducts(list, false, OTHER))).toEqual([2]);
});
test('고른 구분의 물질이 모자라면 다른 물질을 그 구분으로 보여 준다', () => {
  const picked = sampleProducts([product(1, true), product(2, false)], true, OTHER);
  expect(picked.map(m => [m.id, m.kcia])).toEqual([
    [2, false],
    [1, false]
  ]);
});
test('톤수 상향은 가격이 있는 구간이 둘 이상인 물질만 쓴다', () => {
  const list = [product(1, true), product(2, true, { price: { t0: [50], t1: [100] } })];
  expect(ids(sampleProducts(list, true, { kcia: true, reg: 'UP' }))).toEqual([2]);
});
test('팔지 않거나 가격이 없는 물질은 예시로 쓰지 않는다', () => {
  const list = [
    product(1, true, { sale: false }),
    product(2, true, { status: '판매중지' }),
    product(3, true, { price: {} })
  ];
  expect(sampleProducts(list, true, KCIA)).toEqual([]);
});
