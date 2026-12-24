import { agreeRows, formAmount, hasUnlistedData } from './applicationTable';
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
/** 한 양식에서 견적 줄마다 [별지 2] 표시와 동의 항목의 묶음을 구한다 */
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
    form: Object.fromEntries(
      shown.map(l => {
        const f = formAmount(l, costRows, o);
        return [l.item_cd, f.same ? '같음' : f.texts.join(' / ')];
      })
    ),
    group: Object.fromEntries(rows.map(r => [r.key, r.group]))
  };
}

describe('[별지 2] 표시: 네 가지 양식 (FR-24, FR-87)', () => {
  it('화산협 후발등록', () => {
    expect(view(material(), order()).form).toEqual({
      REF: '운영비용 7,500,000 / 시험자료 € 6,900',
      ADM: '같음',
      RISK: '같음',
      STAMP: '없음',
      EXP: 'α (금액 없음)',
      DOC: '같음',
      F26: '없음'
    });
  });
  it('티오이십일 후발등록: 유해성 파트는 α, 노출평가 줄은 없음', () => {
    expect(view(material({ kcia: false }), order()).form).toMatchObject({
      ADM: '같음',
      RISK: 'α (금액 없음)',
      EXP: '없음'
    });
  });
  it('화산협 톤수 상향: 시험자료 차액을 외화로', () => {
    expect(view(material(), order({ reg: 'UP', from: 1, band: 2 })).form).toMatchObject({
      REF: '시험자료 € 7,300',
      STAMP: '없음',
      EXP: 'α (금액 없음)',
      DOC: '같음'
    });
  });
  it('티오이십일 톤수 상향: 노출평가 줄은 없음. 원화 가격이면 시험자료 차액도 같음', () => {
    const price = { ...PRICE, t1: [6000000, 'KRW'], t2: [9000000, 'KRW'] };
    const { form } = view(material({ kcia: false, price }), order({ reg: 'UP', from: 1, band: 2 }));
    expect(form).toMatchObject({ REF: '같음', EXP: '없음', DOC: '같음' });
  });
  it('양식에서 뺀 항목은 없음', () => {
    expect(view(material({ app: { hide: ['risk'] } }), order()).form.RISK).toBe('없음');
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

it('[별지 2]에 없는 자료 비용은 후발등록에 금액이 있을 때만', () => {
  const prices = pricesOf(material());
  expect(hasUnlistedData(prices, order())).toBe(true);
  expect(hasUnlistedData(prices, order({ band: 0 }))).toBe(false);
  expect(hasUnlistedData(prices, order({ reg: 'ADD' }))).toBe(false);
});
