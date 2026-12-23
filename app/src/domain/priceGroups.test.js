import { test, expect } from 'vitest';
import fs from 'node:fs';
import { PRICE_GROUPS } from './priceGroups';
test('모든 가격 항목이 묶음에 한 번씩만 들어 있다 (빠지면 화면에서 금액을 넣을 수 없음)', () => {
  const all = JSON.parse(fs.readFileSync('../data/tb_price_item.json', 'utf8')).rows.map(r => r.item_cd);
  const got = PRICE_GROUPS.flatMap(g => g.rows.flatMap(r => r.cds));
  expect(got.slice().sort()).toEqual(all.slice().sort());
});
