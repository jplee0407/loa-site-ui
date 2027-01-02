import { agreeRows } from './applicationTable';
import { createV2, orderProduct, pricesOf } from './docs-v2';

const PRICE = {
  op: [7500000, 'KRW'],
  t0: [5800, 'EUR'],
  t1: [6900, 'EUR'],
  t2: [14200, 'EUR'],
  g1: [400000, 'KRW'],
  adm: [2000000, 'KRW'],
  risk: [1300000, 'KRW'],
  exp: [3000000, 'KRW'],
  reexp: [1500000, 'KRW'],
  doc: [1000000, 'KRW'],
  redoc: [700000, 'KRW'],
  f26: [500000, 'KRW']
};
const material = over => ({ id: 1, kcia: true, max: 2, price: PRICE, app: { hide: [] }, ...over });
const order = (over = {}, opt = {}) => ({
  reg: 'NEW',
  from: null,
  band: 1,
  uses: 1,
  cu: false,
  ...over,
  opt: { exp: true, doc: true, f26: true, stamp: true, risk: true, ...opt }
});
/** 한 양식에서 견적 금액, [별지 2]의 비용, 동의 항목의 묶음을 구한다 */
function view(m, o) {
  const ctx = {
    products: [m],
    FX: { EUR: 1500 },
    QSET: { stm: 100000, stcm: 25000 },
    ME: { size: '중소기업(중기업)' }
  };
  const D = createV2(ctx, { resolveApp: x => x.app, itemName: () => '' });
  const costRows = D.costRows(m, { ...o, cu: 'X' });
  const quote = D.calc(m, o);
  const shown = quote.lines.filter(l => l.krw != null);
  const rows = agreeRows({
    product: orderProduct(m),
    prices: pricesOf(m),
    order: o,
    formKeys: costRows.map(r => r.k),
    hasAmount: cd => shown.some(l => l.item_cd === cd)
  });
  return {
    quote,
    cost: Object.fromEntries(costRows.map(r => [r.k, r.c])),
    group: Object.fromEntries(rows.map(r => [r.key, r.group])),
    optional: rows.filter(r => !r.required).map(r => r.key)
  };
}

describe('[별지 2] 톤수 상향의 시험자료 차액 (FR-84, FR-87)', () => {
  const upgrade = order({ reg: 'UP', from: 1, band: 2 });
  it('통화가 같으면 외화 차액', () => expect(view(material(), upgrade).cost.t).toBe('€ 7,300'));
  it('통화가 다르면 원화 차액. 견적서에만 있는 정부생산자료 차액은 넣지 않는다', () => {
    const price = { ...PRICE, t1: [6000000, 'KRW'], t2: [8000, 'EUR'], g2: [600000, 'KRW'] };
    const { cost, quote } = view(material({ price }), upgrade);
    expect(cost.t).toBe('6,000,000');
    expect(quote.lines[0].krw).toBe(6200000);
  });
});

describe('구매 동의사항 줄 (FR-24)', () => {
  it('화산협 후발등록: 양식 순서대로, 양식에 없는 항목은 추가 선택', () => {
    const { group } = view(material(), order());
    expect(Object.keys(group)).toEqual(['op', 't0', 't1', 't2', 't3', 'risk', 'adm', 'doc', 'exp', 'stamp', 'f26']);
    expect(group).toMatchObject({ risk: 'REFERENCE', exp: 'CONSULTING', stamp: 'FORM_EXTRA', f26: 'FORM_EXTRA' });
  });
  it('티오이십일은 노출평가가 양식에 없으므로 추가 선택', () => {
    expect(view(material({ kcia: false }), order()).group.exp).toBe('FORM_EXTRA');
  });
  it('필수 표시: 구매자가 견적할 때 고르는 항목만 선택. 티오이십일은 노출평가도 필수', () => {
    const optional = kcia => view(material({ kcia }), order()).optional;
    expect(optional(true)).toEqual(['doc', 'exp', 'stamp', 'f26']);
    expect(optional(false)).toEqual(['doc', 'stamp', 'f26']);
  });
  it('변경등록은 운영비용·행정비용을 다시 받지 않으므로 줄이 없음', () => {
    const { group } = view(material(), order({ reg: 'UP', from: 1, band: 2 }));
    expect(Object.keys(group)).toEqual(['ref', 'doc', 'exp', 'stamp', 'f26']);
  });
  it('유해성 파트는 10톤 미만에서 처음 10톤 이상으로 올릴 때만', () => {
    expect(view(material(), order({ reg: 'UP', from: 0, band: 1 })).group.risk).toBe('REFERENCE');
  });
  it('10톤 미만은 위해성 자료 줄이 없음', () => {
    const { group } = view(material(), order({ band: 0 }));
    expect(group).not.toHaveProperty('risk');
    expect(group).not.toHaveProperty('exp');
  });
});
