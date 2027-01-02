// 개별 견적서 항목 번호 (FR-85, 2027-01-02): 묶음 번호와 묶음 안의 순서. 금액이 없는 항목에도 적는다
import { expect, it } from 'vitest';
import { DOC_VERSION } from '../../src/domain/docShared';
import { quoteDoc } from '../../src/domain/quoteBody';

/** 정답: 번호와 항목 이름의 앞부분 */
const ANSWER = [
  ['1.1', '협의체 참조권 ('],
  ['1.2', '협의체 참조권 판매 행정비용'],
  ['1.3', '위해성에 관한 자료(유해성 파트)'],
  ['1.4', '별도 시험 비용'],
  ['2.1', '정부수입인지 구매비용'],
  ['3.1', '위해성에 관한 자료(노출평가 파트)'],
  ['3.2', '전문가/소비자 용도 추가금액'],
  ['3.3', /^(개별서류작성 컨설팅|변경등록 서류 작성대행)/],
  ['3.4', '별지 26호 서식 작성']
];
const won = amount => [amount, 'KRW'];
const price = {
  op: won(1),
  t0: won(10),
  t1: won(20),
  adm: won(3),
  risk: won(4),
  etc: won(5),
  exp: won(6),
  reexp: won(6)
};
const product = {
  id: 1,
  name: '톨루엔',
  en: 'Toluene',
  cas: '108-88-3',
  max: 3,
  kcia: true,
  noncarc: true,
  qm: {},
  price: { ...price, add: won(6), cu: won(7), doc: won(8), redoc: won(8), f26: won(9) }
};
const ALL = { exp: true, cu: true, doc: true, f26: true, stamp: true };
const ORDERS = [
  { reg: 'NEW', band: 0 },
  { reg: 'NEW', band: 1 },
  { reg: 'UP', from: 0, band: 1, use_kind: 'SAME' },
  { reg: 'UP', from: 0, band: 1, use_kind: 'ADD' },
  { reg: 'ADD', band: 1 }
].flatMap(order => [ALL, {}].map(opt => ({ ...order, opt, mid: 1, uses: 2, con: 1 })));

function quote(items, version = DOC_VERSION) {
  const ctx = {
    v: version,
    products: [product],
    ITEMS: [],
    ME: { size: '중소기업(중기업)' },
    SELLER: {},
    FX: {},
    QSET: {}
  };
  return quoteDoc(ctx, items, 'Q-1', items.length > 1 ? '통합' : '물질별');
}
const itemCells = html => [...html.matchAll(/<td class="ind">([^]*?)<\/td>/g)].map(found => found[1]);

it('모든 등록 구분에서 항목 9줄에 순서대로 번호가 나온다(금액이 없는 항목도)', () => {
  expect(ORDERS.length).toBe(10);
  for (const order of ORDERS) {
    const cells = itemCells(quote([order])).map(cell => /^<span class="lno">([\d.]+)<\/span> (.+)$/.exec(cell));
    expect(
      cells.map(cell => cell?.[1]),
      JSON.stringify(order)
    ).toEqual(ANSWER.map(([number]) => number));
    ANSWER.forEach(([, name], i) => expect(cells[i][2]).toMatch(typeof name === 'string' ? startsWith(name) : name));
  }
});
it('이미 발급한 견적서(문서 버전 11까지)와 통합 견적서에는 번호가 없다', () => {
  expect(itemCells(quote([ORDERS[0]], 11))[0]).toMatch(/^협의체 참조권/);
  expect(quote([ORDERS[0]], 11)).not.toContain('lno');
  expect(quote([ORDERS[0], ORDERS[2]])).not.toContain('lno');
});
function startsWith(text) {
  return new RegExp('^' + text.replace(/[()/]/g, '\\$&'));
}
