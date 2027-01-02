// 환경공단 안내, α 상자, 용도 수 표기 (FR-63·67·85, 2026-12-28 결정). 이미 발급한 문서(버전 5까지)는 예전 모양 그대로
import { createDocs } from './docs-render';
import { withKeco, withGovernmentNote } from './docs-v2';
import { DOC_VERSION } from './docShared';

describe("[별지 2]에서 받지 않는 위해성 자료는 '-' (FR-67, 문서 버전 9부터)", () => {
  const RISK = { t1: [100, 'KRW'], risk: [600, 'KRW'], exp: [300, 'KRW'] };
  const costs = (v, m, st = {}) => {
    const rows = createDocs(context(v)).costRows(m, { reg: 'NEW', band: 1, uses: 1, cu: 'X', opt: {}, ...st });
    return Object.fromEntries(rows.filter(r => ['risk', 'exp'].includes(r.k)).map(r => [r.k, r.c]));
  };
  const simple = kcia => product(kcia, { simple: true, price: RISK });
  it('간소화 물질은 전문가/소비자 용도가 있을 때만 비용을 적는다', () => {
    expect(costs(9, simple(true))).toEqual({ risk: '-', exp: '-' });
    expect(costs(9, simple(false))).toEqual({ risk: '-' });
    expect(costs(9, simple(true), { uses: 2, con: 1, cu: 'O' })).toEqual({ risk: '600', exp: 'α' });
  });
  it('이미 발급한 신청서(버전 8)는 예전 모양 그대로', () => {
    expect(costs(8, simple(true))).toEqual({ risk: '600', exp: 'α' });
    expect(costs(8, product(false))).toEqual({ risk: 'α' });
  });
});

describe('비고에 환경공단 안내 넣기', () => {
  it("'위해성에 관한 자료' 비고 바로 앞에 넣고 뒤 번호를 민다", () => {
    const r = withGovernmentNote([
      '1. 가',
      '2. ‘운영비용’과 ‘위해성에 관한 자료’는',
      '3. ‘위해성에 관한 자료’ 비용',
      '4. 라'
    ]);
    expect(r.map(t => t.slice(0, 5))).toEqual(['1. 가', '2. ‘운', '3. ‘시', '* 단, ', '4. ‘위', '5. 라']);
  });
  it('그 비고가 없으면 맨 끝에, 이미 적혀 있으면 그대로', () => {
    expect(withGovernmentNote(['1. 가'])[1]).toMatch(/^2\. ‘시험자료/);
    expect(withGovernmentNote([])[0]).toMatch(/^1\. ‘시험자료/);
    expect(withGovernmentNote(['3. 한국환경공단 안내'])).toEqual(['3. 한국환경공단 안내']);
  });
  it('예전 문서: 3번 자리에 넣고 뒤 번호를 민다', () => {
    const r = withKeco(['1. 가', '2. 나', '3. 다', '* 다의 단서']);
    expect(r.map(t => t.slice(0, 4))).toEqual(['1. 가', '2. 나', '3. ‘', '* 단,', '4. 다', '* 다의']);
  });
});

const NOTES = {
  foot: '',
  notes: ['1. 가', '2. ‘위해성에 관한 자료’ 비용에는 별도의 비용이 발생한다.', '3. 끝'],
  alpha: 'nc'
};
const context = v => ({
  v,
  products: [],
  COMMONAPP: { kc: NOTES, kcc: NOTES, to: NOTES, toc: { ...NOTES, alpha: 'toc' } },
  ALPHA: { nc: ['상자nc 1만원'], ncc: ['상자ncc 1만원'], to: ['상자to 1만원'], toc: ['상자toc 1만원'] },
  APPFORMS: {}
});
const product = (kcia, more = {}) => ({
  id: 1,
  name: '니켈',
  en: 'Nickel',
  cas: '7440-02-0',
  max: 3,
  kcia,
  qm: {},
  price: { t1: [100, 'KRW'], g1: [1, 'KRW'], g2: [0, 'KRW'], exp: [3200000, 'KRW'], add: [2100000, 'KRW'] },
  ...more
});
const BUYER = { co: '회사', addr: '서울', ceo: '대표', date: '2026-12-29', no: '' };
const application = (v, m, st) =>
  createDocs(context(v)).fullApp(m, { reg: 'NEW', band: 1, uses: 1, cu: 'X', opt: {}, b: BUYER, ...st }, '');
const GUIDE = '한국환경공단에 업체 단위로 직접 구매';

const OWN = {
  foot: { m: 'cus', t: '이 물질만의 각주' },
  notes: { m: 'cus', list: ['1. 가', '2. 별도의 비용(α)이 발생한다.', '3. 끝'] },
  notes_chg: { m: 'cus', list: ['1. 변경등록 비고(α)'] },
  hide: []
};
describe('구매신청서: 물질마다 정한 대로 (문서 버전 6, 12-30)', () => {
  it('환경공단 안내는 네 양식 모두, 고른 톤수에 정부생산자료 가격이 있을 때. 용도 추가는 뺀다', () => {
    for (const kcia of [true, false]) {
      expect(application(6, product(kcia))).toContain(GUIDE);
      expect(application(6, product(kcia), { reg: 'UP', from: 0 })).toContain(GUIDE);
      expect(application(6, product(kcia), { reg: 'ADD' })).not.toContain(GUIDE);
      expect(application(6, product(kcia), { band: 2 })).not.toContain(GUIDE);
    }
  });
  it('물질에 적은 환경공단 문구가 있으면 그 문구', () => {
    const html = application(6, product(true, { keco_note: '첫 줄 안내\n* 둘째 줄' }));
    expect(html).toContain('첫 줄 안내');
    expect(html).toContain('* 둘째 줄');
    expect(html).not.toContain(GUIDE);
  });
  it('비우고 저장한 환경공단 안내는 버전 7부터 넣지 않는다. 저장한 적이 없으면 기본 문구', () => {
    expect(application(7, product(true, { keco_note: '' }))).not.toContain(GUIDE);
    expect(application(7, product(true, { keco_note: null }))).toContain(GUIDE);
    expect(application(6, product(true, { keco_note: '' }))).toContain(GUIDE);
  });
  it('버전 7부터 α 상자는 공통 문구, 표시 안 함이면 없음', () => {
    const html = application(7, product(true, { noncarc: true, app: OWN }));
    expect(html).toContain('비발암물질인 경우');
    expect(html).not.toContain('상자nc');
    expect(application(7, product(true, { noncarc: true, alpha_off: true, app: OWN }))).not.toContain('abox');
  });
  it('α 상자는 비고에 (α)가 있는 물질에만, 그 비고 바로 아래', () => {
    expect(application(6, product(true, { noncarc: true }))).not.toContain('abox');
    const html = application(6, product(true, { noncarc: true, app: OWN }));
    expect(html).toMatch(/별도의 비용\(α\)이 발생한다\.<\/p><table class="abox[^>]*><tr><td><div>상자nc /);
    expect(application(6, product(true, { noncarc: true, carc: true, app: OWN }))).toContain('상자ncc ');
  });
  it('버전 10부터 (α)를 모양이 비슷한 글자로 적어도 α 상자를 넣는다. 그 전 문서는 그대로', () => {
    const withMark = mark =>
      product(true, { noncarc: true, app: { ...OWN, notes: { m: 'cus', list: ['1. 가', '2. 별도의 비용' + mark] } } });
    for (const mark of ['(α)', '(\u0251)', '( α )', '（α）', '(\u{1d6fc})'])
      expect(application(10, withMark(mark)), mark).toMatch(/2\. 별도의 비용[^<]*<\/p><table class="abox/);
    for (const mark of ['', 'α', '(a)']) expect(application(10, withMark(mark)), mark).not.toContain('abox');
    expect(application(9, withMark('(\u0251)'))).not.toContain('abox');
  });
  it('각주는 물질에 적은 것만 표 바로 아래, 변경등록은 변경등록 비고', () => {
    const html = application(6, product(true, { app: OWN }));
    expect(html).toContain('foot2">이 물질만의 각주');
    const changed = application(6, product(true, { app: OWN }), { reg: 'ADD' });
    expect(changed).toContain('1. 변경등록 비고(α)');
    expect(changed).not.toContain('별도의 비용(α)');
    expect(application(5, product(true, { app: OWN }), { reg: 'ADD' })).not.toContain('변경등록 비고');
  });
  it("0원은 '-'로 적는다. 버전 5까지는 적힌 그대로", () => {
    const free = product(true, { price: { t1: [100, 'KRW'], adm: [0, 'KRW'] } });
    expect(application(6, free)).not.toMatch(/>\D?0</);
    expect(application(5, free)).toMatch(/>\D?0</);
  });
});

describe('구매신청서', () => {
  it('버전 5: 환경공단 안내는 티오이십일 후발등록에서 고른 톤수에 정부생산자료 가격이 있을 때만', () => {
    expect(application(5, product(false))).toContain('2. ‘시험자료 참조권’ 비용은');
    expect(application(5, product(false), { band: 2 })).not.toContain(GUIDE);
    expect(application(5, product(false), { band: 3 })).not.toContain(GUIDE);
    expect(application(5, product(false), { reg: 'UP', from: 0 })).not.toContain(GUIDE);
    expect(application(5, product(true))).not.toContain(GUIDE);
  });
  it('버전 5: α 상자는 화산협 구분으로 정하고, 상품에 예전에 골라 둔 값은 쓰지 않는다', () => {
    const chosen = { app: { foot: { m: 'inh' }, notes: { m: 'inh' }, alpha: { m: 'hide' }, hide: ['doc'] } };
    for (const reg of ['NEW', 'ADD']) {
      expect(application(5, product(true, chosen), { reg })).toContain('상자ncc ');
      expect(application(5, product(false), { reg })).toContain('상자to ');
    }
    expect(application(5, product(true))).toContain('상자ncc 320만원');
    expect(application(5, product(true))).toMatch(/2\. ‘위해성에 관한 자료’[^<]*<\/p><table class="abox/);
  });
  it("화산협: 노출평가 가격이 없으면 줄은 남기고 '-'로 적으며 α 상자를 넣지 않는다", () => {
    const html = application(DOC_VERSION, product(true, { price: { t1: [100, 'KRW'] } }));
    expect(html).toContain('노출 시나리오');
    expect(html).not.toContain('α');
    expect(html).not.toContain('abox');
  });
  it('<참조권 구매자>는 양식 4종 모두 아래', () => {
    for (const kcia of [true, false])
      for (const reg of ['NEW', 'ADD'])
        expect(application(DOC_VERSION, product(kcia), { reg })).toMatch(/공동제출의무자<br><b>&lt;참조권 구매자&gt;/);
  });
  it('버전 4 신청서는 그대로: 체크한 물질의 안내, 고른 α 상자, 뺀 줄, 구매자 위치', () => {
    const app = { foot: { m: 'inh' }, notes: { m: 'inh' }, alpha: { m: 'inh', type: 'nc' }, hide: ['doc'] };
    const old = application(4, product(true, { keco: true, app }));
    expect(old).toContain(GUIDE);
    expect(old).toContain('상자nc ');
    expect(old).not.toContain('개별등록서류');
    expect(application(4, product(false))).not.toContain(GUIDE);
    expect(application(4, product(false), { reg: 'ADD' })).toMatch(/&lt;참조권 구매자&gt;<\/b><br>/);
  });
});

const line = (item_cd, krw, grp = 3) => ({ item_cd, grp, name: item_cd, unit: krw, cnt: 1, krw });
const item = (mid, more) => ({
  mid,
  reg: 'NEW',
  from: null,
  band: 1,
  uses: 3,
  con: 1,
  cu: true,
  lines: [line('EXP', 300), line('CU', 50)],
  krw: 350,
  foreign: true,
  ...more
});
const quote = (v, items, first = {}) => {
  const products = [product(true, first), product(false, { id: 2, en: 'Zinc', price: {} })];
  return createDocs({ ...context(v), products, QSET: {}, ME: { size: '대기업' }, FX: {} }).quoteDoc(items, 'Q-1');
};

describe('견적서', () => {
  it('환경공단 안내는 환율 줄 앞, 통합이면 해당 물질 이름만', () => {
    const one = quote(DOC_VERSION, [item(1)]);
    expect(one).toContain('산업적(전문적) 용도 2개 · 전문가/소비자 용도 1개');
    expect(quote(5, [item(1)])).toContain('산업적(전문적) 용도 2개 · 소비자 용도 1개');
    expect(one.indexOf(GUIDE)).toBeGreaterThan(0);
    expect(one.indexOf(GUIDE)).toBeLessThan(one.indexOf('※ 적용 환율'));
    expect(one).not.toContain('[한국환경공단 자료]');
    expect(quote(DOC_VERSION, [item(1), item(2)])).toContain('[한국환경공단 자료] Nickel (CAS No. ');
    expect(quote(DOC_VERSION, [item(2)])).not.toContain(GUIDE);
    const long = 'Reaction mass of '.repeat(12);
    const both = quote(DOC_VERSION, [item(1), item(2)], { en: long });
    expect(both).toMatch(/\[한국환경공단 자료\] Reaction mass[^<]*… \(CAS No\. [^<]*\)</); // 긴 물질명은 견적서에서 줄인다
    expect(both).not.toContain(long.trim());
    expect(quote(DOC_VERSION, [item(1, { reg: 'ADD' })])).not.toContain(GUIDE);
  });
  it('통합 견적서는 등록 구분과 톤수만 적는다', () => {
    const html = quote(DOC_VERSION, [item(1), item(2)]);
    expect(html).toContain('등록 구분<br>톤수</th>');
    expect(html).not.toContain('용도 3');
  });
  it('이미 발급한 견적서는 그대로: 서버는 버전 2, 테스트 사이트는 4', () => {
    for (const v of [2, 4]) {
      expect(quote(v, [item(1)])).toContain('용도 3개 · 소비자 용도 있음');
      expect(quote(v, [item(1)])).not.toContain(GUIDE);
      const html = quote(v, [item(1), item(2)]);
      expect(html).toContain('톤수·용도');
      expect(html).toContain('용도 3 · 소비자 있음');
    }
  });
});
