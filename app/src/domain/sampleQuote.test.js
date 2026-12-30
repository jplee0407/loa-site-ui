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

test('통합 미리보기는 화산협과 비화산협을 하나씩, 물질별은 하나', () => {
  const list = [product(1, true), product(2, true), product(3, false)];
  expect(ids(sampleProducts(list, true))).toEqual([1, 3]);
  expect(ids(sampleProducts(list, false))).toEqual([1]);
  expect(ids(sampleProducts(list.slice(0, 2), true))).toEqual([1, 2]);
});
test('팔지 않거나 가격이 없는 물질은 예시로 쓰지 않는다', () => {
  const list = [
    product(1, true, { sale: false }),
    product(2, true, { status: '판매중지' }),
    product(3, true, { price: {} })
  ];
  expect(sampleProducts(list, true)).toEqual([]);
});
