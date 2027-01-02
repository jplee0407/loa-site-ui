// 견적서와 신청서의 비고: 나올 수 있는 모든 설정을 정답(expectedNotes.js)과 비교한다
import { describe, expect, it } from 'vitest';
import { createDocs } from '../../src/domain/docs-render';
import { DEFAULT_ALPHA_TEXTS } from '../../src/domain/alphaBox';
import { DOC_VERSION } from '../../src/domain/docShared';
import { quoteDoc } from '../../src/domain/quoteBody';
import { expectedFormNotes, expectedQuoteNotes, OFFICIAL } from './expectedNotes';

globalThis.HTMLCanvasElement.prototype.getContext = () => null; // 시험 환경에는 그림 칸이 없다. 안내가 수만 줄 나오는 것을 막음
/** 고를 수 있는 값을 모두 섞는다 */
const mix = choices =>
  Object.entries(choices).reduce((all, [k, values]) => all.flatMap(a => values.map(v => ({ ...a, [k]: v }))), [{}]);
const textOf = html =>
  html
    .replace(/<[^>]+>/g, '')
    .replace('&lt;', '<')
    .trim();
/** 기본 환경공단 안내는 길어서 첫머리만 견준다 */
const short = line => {
  const found = OFFICIAL.find(t => line.includes(t));
  return found ? line.slice(0, line.indexOf(found)) + found : line;
};
function differences(cases, actual, expected) {
  const wrong = [];
  for (const c of cases) {
    const got = JSON.stringify(actual(c)),
      want = JSON.stringify(expected(c));
    if (got !== want) wrong.push({ 조건: JSON.stringify(c), 나온것: got, 정답: want });
  }
  return wrong;
}
function compare(cases, actual, expected) {
  const wrong = differences(cases, actual, expected);
  expect(wrong.slice(0, 3), '규칙과 다른 조건 ' + wrong.length + '개').toEqual([]);
}
const GOVERNMENT = [null, '우리 물질 안내\n* 둘째 줄', ''];

const riskLine = alpha => '2. ‘위해성에 관한 자료’ 비용에는 별도의 비용' + alpha + '이 발생한다.';
const FORM_CASES = mix({
  kcia: [true, false],
  reg: ['NEW', 'UP', 'ADD'],
  mode: ['inh', 'cus', 'hide'],
  noteAlpha: ['(α)', '(ɑ)', ''], // 둘째는 모양이 거의 같은 다른 글자(U+0251). 원본 양식에 섞여 있다
  hasRiskLine: [true, false],
  alphaOff: [false, true],
  simple: [false, true],
  hazard: ['비발암', '발암', '비발암+발암'],
  hasExposurePrice: [true, false],
  hasGovernmentPrice: [true, false],
  governmentText: GOVERNMENT
});
/** 비고에 위해성 자료 줄이 없는 물질도 있다 */
const noteSet = (name, c) => [
  '1. ' + name + '이다.',
  ...(c.hasRiskLine ? [riskLine(c.noteAlpha)] : ['2. 다른 비고' + c.noteAlpha + '이다.']),
  '3. ' + name + ' 끝'
];
const FORM_NAME = { kc: '화산협 후발', kcc: '화산협 변경', to: '티오이십일 후발', toc: '티오이십일 변경' };
const formOf = c => (c.kcia ? 'kc' : 'to') + (c.reg === 'NEW' ? '' : 'c');
function formNotes(c, version = DOC_VERSION) {
  const exposure = ['exp', 'expc', 'add', 'addc', 'reexp', 'reexpc'].map(k => [k, [300000, 'KRW']]);
  const own = { m: c.mode, list: noteSet('물질 비고', c) },
    other = { m: 'cus', list: ['1. 나오면 안 되는 비고'] },
    isNew = c.reg === 'NEW';
  const product = {
    id: 1,
    en: 'Example',
    cas: '1-1-1',
    max: 3,
    kcia: c.kcia,
    simple: c.simple,
    noncarc: c.hazard.includes('비발암'),
    carc: /(^|\+)발암/.test(c.hazard),
    alpha_off: c.alphaOff,
    keco_note: c.governmentText,
    qm: {},
    price: {
      t0: [1, 'KRW'],
      t1: [2, 'KRW'],
      ...(c.hasExposurePrice && Object.fromEntries(exposure)),
      ...(c.hasGovernmentPrice && { g1: [1, 'KRW'] })
    },
    app: {
      foot: { m: 'inh' },
      notes: isNew ? own : other,
      notes_chg: isNew ? other : own,
      alpha: { m: 'inh' },
      hide: []
    }
  };
  const common = Object.fromEntries(
    Object.entries(FORM_NAME).map(([k, name]) => [k, { foot: '', notes: noteSet(name, c), alpha: '' }])
  );
  const html = createDocs({
    v: version,
    products: [product],
    COMMONAPP: common,
    ALPHA: DEFAULT_ALPHA_TEXTS,
    APPFORMS: {}
  }).fullApp(
    product,
    {
      reg: c.reg,
      from: c.reg === 'UP' ? 0 : null,
      use_kind: c.reg === 'UP' ? 'SAME' : null,
      band: 1,
      uses: 2,
      con: 1,
      cu: 'O',
      opt: {},
      b: { co: '회사', addr: '서울', ceo: '대표', date: '2027-01-02', no: '' }
    },
    ''
  );
  const block = html.slice(html.indexOf('<div class="anotes'));
  const parts = block.match(/<p class="n\d[^]*?<\/p>|<table class="abox[^]*?<\/table>/g) || [];
  return parts.map(part => {
    if (part.startsWith('<p')) return short(textOf(part));
    const text = textOf(part),
      has = [text.includes('비발암물질인 경우') && '비발암', /(^|[^비])발암물질인 경우/.test(text) && '발암'];
    return '[α ' + has.filter(Boolean).join('+') + ']';
  });
}

const COMMON = { 후발등록: ['공통 첫 줄', '공통 둘째 줄'], 변경등록: ['변경 공통 첫 줄', '변경 공통 둘째 줄'] };
/** 물질 하나의 견적서 비고 설정. same: 공통 비고의 첫 줄을 똑같이 또 적은 경우 */
const ITEMS = mix({
  reg: ['NEW', 'UP', 'ADD'],
  mode: ['INHERIT', 'CUSTOM', 'HIDE'],
  text: ['', '가', '나', 'same']
}).map(({ text, ...i }) => ({
  ...i,
  own:
    text === 'same' ? [COMMON[i.reg === 'NEW' ? '후발등록' : '변경등록'][0], '더한 줄'] : text ? ['문구 ' + text] : []
}));
const governmentOf = mix({ hasGovernmentPrice: [true, false], governmentText: GOVERNMENT });
const SINGLE = ITEMS.flatMap(i =>
  governmentOf.flatMap(g => [true, false].map(rate => ({ rate, items: [{ name: 'A', ...i, ...g }] })))
);
/** 통합: 물질 2개의 비고 설정을 모두 섞고, 환경공단 안내는 둘 다 기본 문구 / 다른 문구 / 하나만 */
const PAIRS = ITEMS.flatMap(a =>
  ITEMS.flatMap(b =>
    [
      [governmentOf[0], governmentOf[0]],
      [governmentOf[0], governmentOf[1]],
      [governmentOf[3], governmentOf[0]]
    ].map(([x, y]) => ({
      rate: true,
      items: [
        { name: 'A', ...a, ...x },
        { name: 'B', ...b, ...y }
      ]
    }))
  )
);
function quoteNotes({ items, rate }, version = DOC_VERSION) {
  const products = items.map((i, k) => {
    const isNew = i.reg === 'NEW',
      own = { memo: i.own.join('\n'), memo_mode: i.mode },
      wrong = { memo: '나오면 안 되는 비고', memo_mode: 'CUSTOM' },
      [first, change] = isNew ? [own, wrong] : [wrong, own];
    return {
      id: k + 1,
      name: i.name,
      en: i.name,
      cas: '1-1-1',
      qm: {},
      ...first,
      memo_chg: change.memo,
      memo_chg_mode: change.memo_mode,
      keco_note: i.governmentText,
      price: i.hasGovernmentPrice ? { g1: [1, 'KRW'] } : {}
    };
  });
  const context = {
    v: version,
    products,
    ITEMS: [],
    ME: {},
    SELLER: {},
    FX: { src: '시험은행', USD: 1400, EUR: 1500 },
    QSET: { notes: COMMON.후발등록.join('\n'), notes_chg: COMMON.변경등록.join('\n') }
  };
  const lines = [{ item_cd: 'DOC', name: '서류 작성', grp: 3, unit: 1000, cnt: 1, krw: 1000 }];
  const drawn = items.map((i, k) => ({
    mid: k + 1,
    reg: i.reg,
    from: i.reg === 'UP' ? 0 : null,
    band: 1,
    uses: 1,
    con: 0,
    krw: 1000,
    lines,
    foreign: rate
  }));
  const html = quoteDoc(context, drawn, 'Q-1', items.length > 1 ? '통합' : '물질별'),
    block = /<div class="qnotes">[^]*?<\/div>/.exec(html)[0];
  return (block.match(/<p class="n[lt][^]*?<\/p>/g) || []).map(p =>
    p.includes('class="nt"') ? '<' + textOf(p).replace(/^\[(..등록)\]$/, '$1') + '>' : short(textOf(p))
  );
}

const formAnswer = c =>
  expectedFormNotes({
    common: noteSet(FORM_NAME[formOf(c)], c),
    reg: c.reg,
    product: { ...c, own: noteSet('물질 비고', c) }
  });
const quoteAnswer = c => expectedQuoteNotes({ common: COMMON, ...c });
describe('비고의 모든 조건', () => {
  it('신청서 [별지 2] 비고: 공통·직접·숨김, 환경공단 안내, α 안내 상자', () => {
    expect(FORM_CASES.length).toBe(15552);
    compare(FORM_CASES, formNotes, formAnswer);
  }, 60000);
  it('개별 견적서 [비고]: 공통 → 물질 문구 → 환경공단 → 환율', () => {
    expect(SINGLE.length).toBe(432);
    compare(SINGLE, quoteNotes, quoteAnswer);
  });
  it('통합 견적서 [비고]: 물질 2개의 설정을 모두 섞음', () => {
    expect(PAIRS.length).toBe(3888);
    compare(PAIRS, quoteNotes, quoteAnswer);
  }, 60000);
  it('규칙과 다른 비고를 찾아낸다(예전 문서 버전의 규칙)', () => {
    expect(differences(FORM_CASES.slice(0, 2000), c => formNotes(c, 5), formAnswer).length).toBeGreaterThan(0);
    expect(differences(SINGLE, c => quoteNotes(c, 7), quoteAnswer).length).toBeGreaterThan(0);
  });
});
