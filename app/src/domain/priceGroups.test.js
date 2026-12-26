import { test, expect } from 'vitest';
import fs from 'node:fs';
import { PRICE_GROUPS, isWonOnly, referenceTotals } from './priceGroups';
test('모든 가격 항목이 묶음에 한 번씩만 들어 있다 (빠지면 화면에서 금액을 넣을 수 없음)', () => {
  const all = JSON.parse(fs.readFileSync('../data/tb_price_item.json', 'utf8')).rows.map(r => r.item_cd);
  const got = PRICE_GROUPS.flatMap(g => g.rows.flatMap(r => r.cds));
  expect(got.slice().sort()).toEqual(all.slice().sort());
});
test('협의체 참조권 합계: 운영비용 + 시험자료(외화는 환산) + 정부생산자료', () => {
  const won = price_amt => ({ price_amt, currency_cd: 'KRW' });
  const prices = { OP: won(7500000), T1: { price_amt: 6900, currency_cd: 'EUR' }, G1: won(400000), T2: won(null) };
  const totals = referenceTotals(prices, 2, { EUR: 1500 });
  expect(totals[1]).toEqual({ state: 'OK', total: 18250000, testKrw: 10350000 });
  expect(totals[2]).toEqual({ state: 'INQUIRY', total: null, testKrw: null });
});
test('시험자료 참조권만 통화를 고르고 나머지는 원화 고정', () => {
  expect(['OP', 'G0', 'ADM', 'EXPC', 'CU', 'F26', 'T0', 'T3'].map(isWonOnly)).toEqual([
    ...Array(6).fill(true),
    false,
    false
  ]);
});
