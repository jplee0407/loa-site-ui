// 견적 카트의 버튼 순서와 접수 뒤 카트에서 빠지는 규칙 (FR-14·16·59, 12-26)
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import cryptoColumns from '../../../../db/crypto-columns.json';
import { decryptRows } from '../secure/fieldCrypto';
import { TEST_KEYS } from '../secure/testKeys';
const store = vi.hoisted(() => ({}));
const member = vi.hoisted(() => ({ type: 'MEMBER', id: 1, login_id: 'hong01' }));
vi.mock('../store/db', async original => ({
  ...(await original()),
  rows: async name => structuredClone(store[name] || []),
  mutate: async (name, change) => {
    const key = Object.keys(store[name][0] || {}).find(k => k.endsWith('_id'));
    return change(store[name], () => Math.max(0, ...store[name].map(r => r[key])) + 1);
  }
}));
vi.mock('./common', async original => ({
  ...(await original()),
  requireMember: () => member,
  session: () => member,
  audit: async () => {},
  mail: async () => {}
}));
vi.mock('./files', async original => ({
  ...(await original()),
  storeFile: async () => ({ file_id: 1 })
}));
import {
  addCart,
  cancelApplication,
  issueApplicationDoc,
  issueQuote,
  loadCart,
  saveApplication,
  uploadSigned
} from './trade';
const DATA = '../data/';
const ONE_USE = { product_id: 2, reg: 'NEW', band: 1, uses: 1, cu: false, opt: { exp: true, stamp: true } };
const THREE_USES = { ...ONE_USE, uses: 3 };
const BUYER = { co: '예시화학(주)', addr: '서울', ceo: '김대표', date: '2026-12-24' };
const application = order => ({ ...order, cu: 'X', buyer: BUYER });
beforeEach(async () => {
  member.id = 1;
  for (const file of readdirSync(DATA).filter(f => f.endsWith('.json'))) {
    const { table, rows } = JSON.parse(readFileSync(DATA + file, 'utf8'));
    store[table] = ['tb_member', 'tb_product_price', 'tb_admin'].includes(table)
      ? await decryptRows(cryptoColumns, TEST_KEYS, table, rows, new Map())
      : rows;
  }
});
const quoteNos = async () => (await loadCart()).map(row => row.quote_no);
async function received() {
  const { cart_item_id } = await addCart(ONE_USE);
  await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
  const { app_id } = await saveApplication({ ...application(ONE_USE), cart_item_id });
  await issueApplicationDoc({ app_id });
  expect(await loadCart()).toHaveLength(1);
  await uploadSigned({ app_id, file: {} });
  return app_id;
}
describe('견적서를 받아야 신청서를 작성 (FR-16)', () => {
  it('조건이 같은 견적서만 쓸 수 있고, 통합 견적서도 된다', async () => {
    const other = { ...ONE_USE, product_id: 1 };
    await addCart(ONE_USE);
    await addCart(other);
    expect(await quoteNos()).toEqual(['', '']);
    await issueQuote({ kind: 'SINGLE', items: [THREE_USES] });
    expect(await quoteNos()).toEqual(['', '']);
    const { quote_no } = await issueQuote({ kind: 'COMBINED', items: [ONE_USE, other] });
    expect(await quoteNos()).toEqual([quote_no, quote_no]);
  });
  it('견적유효기간이 지나면 다시 받아야 한다', async () => {
    await addCart(ONE_USE);
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    store.tb_quote[0].issue_dt = '2026-01-02T09:00:00';
    expect(await quoteNos()).toEqual(['']);
  });
});
describe('새로 담으면 새로 견적 (FR-16)', () => {
  it('담기 전에 받은 견적서는 쓸 수 없고, 새로 받으면 쓸 수 있다', async () => {
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    const { cart_item_id } = await addCart(ONE_USE);
    store.tb_quote[0].issue_dt = store.tb_cart_item[0].reg_dt.slice(0, 10) + 'T00:00:00';
    store.tb_cart_item[0].reg_dt = store.tb_cart_item[0].reg_dt.slice(0, 10) + 'T00:00:01';
    expect(await quoteNos()).toEqual(['']);
    const form = { ...application(ONE_USE), cart_item_id };
    await expect(saveApplication(form)).rejects.toMatchObject({ code: 'QUOTE_NONE' });
    const { quote_no } = await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    expect(await quoteNos()).toEqual([quote_no]);
    await expect(saveApplication(form)).resolves.toHaveProperty('app_id');
  });
});
describe('접수되면 카트에서 빠짐 (FR-59)', () => {
  it('올리면 빠지고, 취소해도 돌아오지 않는다', async () => {
    const app_id = await received();
    expect(await loadCart()).toHaveLength(0);
    await cancelApplication({ app_id });
    expect(await loadCart()).toHaveLength(0);
  });
  it('접수한 물질은 묻고 담고, 취소한 뒤에는 묻지 않는다', async () => {
    const app_id = await received();
    await expect(addCart(ONE_USE)).rejects.toMatchObject({ code: 'CART_DUP', items: [{ done_yn: 'Y' }] });
    await cancelApplication({ app_id });
    await addCart(ONE_USE);
    expect(await loadCart()).toHaveLength(1);
  });
});
