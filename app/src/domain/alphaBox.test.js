import { test, expect } from 'vitest';
import fs from 'node:fs';
import { alphaLines, commonAlphaLines, DEFAULT_ALPHA_TEXTS, ownAlphaLines } from './alphaBox';
import { createV2 } from './docs-v2';

const LINES = Object.fromEntries(
  JSON.parse(fs.readFileSync('../data/tb_app_alpha.json', 'utf8')).rows.map(r => [r.alpha_cd, JSON.parse(r.lines_json)])
);
const won = price_amt => ({ price_amt, currency_cd: 'KRW' });
const PRICES = {
  EXP: won(3200000),
  EXPC: won(3800000),
  ADD: won(2100000),
  ADDC: won(2200000),
  REEXP: won(1500000),
  REEXPC: won(1755500),
  CU: won(1200000)
};
const NEW = { reg: 'NEW' };

test('후발등록: 비발암·발암·소비자 용도·제조 금액이 등록 가격으로 바뀌고 문장은 그대로', () => {
  expect(alphaLines(LINES.NCC, PRICES, NEW, false)).toEqual([
    '비발암물질인 경우, 등록하려는 용도 당(α) : 320만원 (부가세 별도)',
    '발암물질인 경우, 등록하려는 용도 당(α) : 380만원 (부가세 별도)',
    '* 전문가/소비자 용도가 있는 경우, 용도 당(α) : 120만원 추가 (부가세 별도)',
    '* 제조는 등록하려는 용도로 간주 : 320만원(비발암) 혹은 380만원(발암) 추가'
  ]);
  expect(alphaLines(LINES.TO, PRICES, NEW, false).map(t => t.split('α = ')[1])).toEqual(['320만원', '380만원']);
});
test('원본에 적힌 금액이 모두 등록 가격으로 바뀐다', () => {
  for (const lines of Object.values(LINES)) expect(alphaLines(lines, {}, NEW, false).join()).not.toMatch(/\d만원/);
});
test('변경등록: 견적서가 쓰는 항목과 같다 (용도 변경없음은 재작성, 용도 신규추가와 용도 추가는 용도 추가 금액)', () => {
  const amount = order => alphaLines(LINES.TOC, PRICES, order, false)[0].split(' : ')[1];
  expect(amount({ reg: 'UP', from: 1, use_kind: 'SAME' })).toBe('150만원 (부가세 별도)');
  expect(amount({ reg: 'UP', from: 0, use_kind: 'SAME' })).toBe('150만원 (부가세 별도)');
  expect(amount({ reg: 'UP', from: 1, use_kind: 'ADD' })).toBe('210만원 (부가세 별도)');
  expect(amount({ reg: 'ADD' })).toBe('210만원 (부가세 별도)');
});
test('물질마다 정한 α 안내: 비발암만, 발암만, 둘 다', () => {
  const texts = { nc: LINES.NC, ncc: LINES.NCC },
    first = m => ownAlphaLines(texts, m, PRICES, NEW).map(t => t.split(',')[0]);
  expect(first({ noncarc: true })[0]).toBe('비발암물질인 경우');
  expect(first({ noncarc: true }).join()).not.toContain('발암물질인 경우,발암');
  expect(ownAlphaLines(texts, { carc: true }, PRICES, NEW)[0]).toMatch(/^발암물질인 경우.*380만원/);
  expect(ownAlphaLines(texts, { carc: true }, PRICES, NEW).join()).not.toContain('비발암');
  expect(first({ carc: true, noncarc: true }).slice(0, 2)).toEqual(['비발암물질인 경우', '발암물질인 경우']);
  expect(ownAlphaLines(texts, { noncarc: true, simple: true }, PRICES, NEW)).toEqual([]);
  expect(ownAlphaLines(texts, { noncarc: true }, {}, NEW)).toEqual([]);
});
test('문서 버전 5까지의 변경등록: 10톤 미만에서 올리면 신규 작성', () => {
  const amount = (order, simple = false) => alphaLines(LINES.TOC, PRICES, order, simple, true)[0].split(' : ')[1];
  expect(amount({ reg: 'UP', from: 1 })).toBe('150만원 (부가세 별도)');
  expect(amount({ reg: 'UP', from: 0 })).toBe('320만원 (부가세 별도)');
  expect(amount({ reg: 'UP', from: 1 }, true)).toBe('320만원 (부가세 별도)');
  expect(amount({ reg: 'ADD' })).toBe('210만원 (부가세 별도)');
});
test('만원 단위가 아니면 원까지, 가격이 없으면 별도 문의', () => {
  expect(alphaLines(LINES.NCC, PRICES, { reg: 'UP', from: 2 }, false)[1]).toContain(': 1,755,500원 (');
  expect(alphaLines(LINES.NC, { EXP: won(null), CU: won(0) }, NEW, false)).toEqual([
    '비발암물질인 경우, 등록하려는 용도 당(α) : 별도 문의 (부가세 별도)',
    '* 전문가/소비자 용도가 있는 경우, 용도 당(α) : 0원 추가 (부가세 별도)',
    '* 제조는 등록하려는 용도로 간주하여 별도 문의 추가'
  ]);
});
test('이미 발급한 신청서(문서 버전 2)는 발급한 때의 문구 그대로', () => {
  const app = { foot: { v: '' }, notes: { v: [] }, alpha: { v: 'nc' }, hide: [] };
  const product = { id: 1, name: '니켈', cas: '7440-02-0', max: 3, kcia: true, price: { exp: [3200000, 'KRW'] } };
  const st = { reg: 'NEW', band: 1, opt: {}, b: { co: '', addr: '', ceo: '', date: '2026-12-26' } };
  const draw = v =>
    createV2({ v, ALPHA: { nc: LINES.NC }, APPFORMS: {} }, { resolveApp: () => app, itemName: () => '' }).fullApp(
      product,
      st,
      ''
    );
  expect(draw(2)).toContain('용도 당(α) : 110만원');
  expect(draw(3)).toContain('용도 당(α) : 320만원');
});
test('공통 문구: 물질의 표시에 맞는 문구 하나에 등록 가격을 넣고, 0원과 빈칸은 -', () => {
  const lines = (m, prices = PRICES) => commonAlphaLines({}, m, prices, NEW);
  expect(lines({ noncarc: true })[0]).toBe('비발암물질인 경우, 등록하려는 용도 당(α) : 320만원 (부가세 별도)');
  expect(lines({ carc: true }).join()).not.toContain('비발암');
  expect(lines({ carc: true, noncarc: true })[3]).toContain('320만원(비발암) 혹은 380만원(발암)');
  const blank = lines({ carc: true, noncarc: true }, { EXP: won(3200000), EXPC: won(null), CU: won(0) });
  expect(blank[1]).toContain(': - (부가세 별도)');
  expect(blank[2]).toContain(': - 추가');
});
test('공통 문구: 표시 안 함, 간소화, 노출평가 가격 없음은 넣지 않는다', () => {
  expect(commonAlphaLines({}, { noncarc: true, alpha_off: true }, PRICES, NEW)).toEqual([]);
  expect(commonAlphaLines({}, { noncarc: true, simple: true }, PRICES, NEW)).toEqual([]);
  expect(commonAlphaLines({}, { noncarc: true }, {}, NEW)).toEqual([]);
});
test('테스트 자료의 공통 문구는 화면의 처음 문구와 같다', () => {
  expect({ cn: LINES.CN, cc: LINES.CC, cb: LINES.CB }).toEqual(DEFAULT_ALPHA_TEXTS);
});
