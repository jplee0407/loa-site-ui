import { availableOrder, changedAmounts, changedConditions, closestOrder, formMark, sameOrder } from './quoteChange';
const product = { max_band: 3, carc_yn: 'N', simple_yn: 'N' };
const order = (over = {}, opt = {}) => ({
  reg: 'NEW',
  from: null,
  band: 1,
  uses: 1,
  cu: false,
  ...over,
  opt: { exp: false, doc: false, f26: false, risk: true, stamp: true, ...opt }
});
const line = (item_cd, krw) => ({ item_cd, grp: 1, name: item_cd, unit: krw, cnt: 1, krw, raw: '' });
describe('견적서와 신청서 조건 비교 (FR-24)', () => {
  it('정부수입인지만 다르면 같은 조건', () => {
    expect(sameOrder(product, order(), order({}, { stamp: false }))).toBe(true);
  });
  it('용도 수·소비자 용도·선택 항목이 바뀌면 다른 조건', () => {
    const now = order({ uses: 3, cu: true }, { doc: true });
    expect(changedConditions(product, order(), now).map(c => c.name)).toEqual([
      '용도 수',
      '소비자 용도',
      '서류 작성 대행'
    ]);
  });
  it('유해성 파트는 10톤 이상일 때만 비교', () => {
    expect(sameOrder(product, order(), order({}, { risk: false }))).toBe(false);
    expect(sameOrder(product, order({ band: 0 }), order({ band: 0 }, { risk: false }))).toBe(true);
  });
  it('등록 구분이 다르면 다른 조건', () => {
    expect(sameOrder(product, order(), order({ reg: 'ADD' }))).toBe(false);
  });
  it('가격이 없는 선택 항목은 고르지 않은 것으로 봄', () => {
    expect(availableOrder(product, {}, order({}, { doc: true, exp: true })).opt).toMatchObject({
      doc: false,
      exp: false
    });
  });
  it('가장 비슷한 견적 줄을 고름', () => {
    const far = order({ band: 3, uses: 5 }),
      near = order({ uses: 2 });
    expect(closestOrder(product, [far, near], order())).toBe(near);
    expect(closestOrder(product, [], order())).toBe(null);
  });
  it('항목별 추가·제외·변경', () => {
    const before = [line('REF', 100), line('DOC', null), line('F26', 20), line('EXP', null)],
      after = [line('REF', 150), line('DOC', 30), line('F26', null), line('EXP', null)];
    expect(changedAmounts(before, after).map(l => [l.item_cd, l.tag])).toEqual([
      ['REF', '변경'],
      ['DOC', '추가'],
      ['F26', '제외']
    ]);
  });
});

describe('견적 항목이 신청서에 나오는지 (FR-87)', () => {
  it('정부수입인지·별지 26호·별도 시험은 모든 양식에 없음', () => {
    for (const cd of ['STAMP', 'F26', 'ETC']) expect(formMark(cd, { kcia: true, reg: 'NEW' })).toBe('NONE');
  });
  it('노출평가: 화산협은 금액만 없고 티오이십일은 줄 자체가 없음', () => {
    expect(formMark('EXP', { kcia: true, reg: 'NEW' })).toBe('AMOUNT');
    expect(formMark('EXP', { kcia: false, reg: 'UP' })).toBe('NONE');
  });
  it('참조권·행정비용은 그대로 나오고, 양식에서 뺀 항목은 없음', () => {
    expect(formMark('REF', { kcia: true, reg: 'NEW' })).toBe('');
    expect(formMark('RISK', { kcia: true, reg: 'NEW', hide: ['risk'] })).toBe('NONE');
  });
});
