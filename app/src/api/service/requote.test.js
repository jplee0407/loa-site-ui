// 신청서의 견적서 다시 받기 (FR-24, 12-24): 화면을 거치지 않고 불러도 서비스가 막는지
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
  audit: async () => {}
}));
import { addCart, getApplication, issueApplicationDoc, issueQuote, reissueQuote, saveApplication } from './trade';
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
describe('신청서 조건을 바꾸면 견적서를 다시 받음 (FR-24)', () => {
  it('견적서와 조건이 다르면 저장을 막고, 같으면 저장', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    await expect(saveApplication({ ...application(THREE_USES), cart_item_id })).rejects.toMatchObject({
      code: 'QUOTE_DIFF'
    });
    expect(store.tb_application).toHaveLength(0);
    await saveApplication({ ...application(ONE_USE), cart_item_id });
    expect(store.tb_application).toHaveLength(1);
  });
  it('카트 번호 없이는 새 신청서를 만들지 않음', async () => {
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    await expect(saveApplication(application(ONE_USE))).rejects.toThrow('견적 카트에서');
  });
  it('소비자 용도가 있으면 그 수를 꼭 받음', async () => {
    const noCount = { ...THREE_USES, cu: true };
    await expect(addCart(noCount)).rejects.toThrow('용도 수');
    await expect(issueQuote({ kind: 'SINGLE', items: [noCount] })).rejects.toThrow('용도 수');
  });
  it('다시 받으면 새 번호로 발급하고 카트 줄을 맞춤. 청구 금액은 정부수입인지를 넣은 견적서 금액', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    const first = await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    const second = await reissueQuote({ ...THREE_USES, prev_quote_no: first.quote_no, cart_item_id });
    expect(second.quote_no).not.toBe(first.quote_no);
    expect(store.tb_quote).toHaveLength(2);
    expect(store.tb_cart_item[0].use_cnt).toBe(3);
    const { app_id } = await saveApplication({ ...application(THREE_USES), cart_item_id });
    const { quote, amount_krw } = await getApplication({ app_id });
    expect(quote).toEqual({
      quote_no: second.quote_no,
      prev_quote_no: first.quote_no,
      bill_krw: second.snapshot.items[0].krw
    });
    expect(quote.bill_krw).toBeGreaterThan(amount_krw);
  });
  it('유해성 파트를 뺀 조건도 견적서와 카트에 남음', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    const order = { ...ONE_USE, opt: { ...ONE_USE.opt, risk: false } };
    const { snapshot } = await reissueQuote({ ...order, cart_item_id });
    expect(snapshot.items[0].lines.find(l => l.item_cd === 'RISK').krw).toBe(null);
    expect(store.tb_cart_item[0].opt_risk_yn).toBe('N');
  });
  it('정부수입인지만 바꿔도 견적서를 다시 받아야 저장', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    const noStamp = { ...ONE_USE, opt: { ...ONE_USE.opt, stamp: false } };
    await expect(saveApplication({ ...application(noStamp), cart_item_id })).rejects.toMatchObject({
      code: 'QUOTE_DIFF'
    });
    const { snapshot } = await reissueQuote(noStamp);
    const { app_id } = await saveApplication({ ...application(noStamp), cart_item_id });
    const { quote, amount_krw, opt } = await getApplication({ app_id });
    expect(opt.stamp).toBe(false);
    expect(quote.bill_krw).toBe(snapshot.items[0].krw);
    expect(quote.bill_krw).toBe(amount_krw);
  });
  it('정부수입인지를 저장하지 않던 예전 신청서도 PDF를 받을 수 있음', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    const { app_id } = await saveApplication({ ...application(ONE_USE), cart_item_id });
    const { stamp, ...old } = JSON.parse(store.tb_application[0].opt_json);
    expect(stamp).toBe(true);
    store.tb_application[0].opt_json = JSON.stringify(old);
    await expect(issueApplicationDoc({ app_id })).resolves.toHaveProperty('doc_no');
  });
  it('다른 회원의 견적번호로는 다시 받을 수 없음', async () => {
    const { quote_no } = await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    member.id = 2;
    await expect(reissueQuote({ ...THREE_USES, prev_quote_no: quote_no })).rejects.toThrow('찾을 수 없습니다');
    expect(store.tb_quote).toHaveLength(1);
  });
  it('예전에 다른 조건으로 저장한 신청서는 PDF 발급을 막음', async () => {
    const { cart_item_id } = await addCart(ONE_USE);
    await issueQuote({ kind: 'SINGLE', items: [ONE_USE] });
    const { app_id } = await saveApplication({ ...application(ONE_USE), cart_item_id });
    store.tb_application[0].use_cnt = 3;
    await expect(issueApplicationDoc({ app_id })).rejects.toMatchObject({ code: 'QUOTE_DIFF' });
    expect((await getApplication({ app_id })).quote.bill_krw).toBeGreaterThan(0);
  });
});
