// 개별 견적서의 가격 표 위 상자: 나올 수 있는 모든 조건을 정답과 비교한다 (FR-85)
// 정답은 요구사항만 보고 적었다. 정답에는 앱 코드를 쓰지 않는다
import { expect, it } from 'vitest';
import { DOC_VERSION } from '../../src/domain/docShared';
import { quoteDoc } from '../../src/domain/quoteBody';
import { conditionText } from '../../src/domain/order';

globalThis.HTMLCanvasElement.prototype.getContext = () => null;
const KINDS = [
  { reg: 'NEW', from: null, name: '후발등록 · 10~100톤', lead: '' },
  { reg: 'UP', from: 0, use_kind: 'SAME', name: '변경등록(톤수 상향) · 1~10톤 → 10~100톤', lead: '용도 변경없음 · ' },
  { reg: 'UP', from: 0, use_kind: 'ADD', name: '변경등록(톤수 상향) · 1~10톤 → 10~100톤', lead: '용도 신규추가 · ' },
  { reg: 'ADD', from: null, name: '변경등록(용도 추가) · 10~100톤', lead: '추가할 ' }
];
const HAZARDS = [
  { carc: false, noncarc: true, text: '비발암' },
  { carc: true, noncarc: false, text: '발암' },
  { carc: true, noncarc: true, text: '비발암+발암' }
];
const SIZES = ['중소기업(소기업)', '중소기업(중기업)', '대기업(중견기업)'];
const CASES = KINDS.flatMap(kind =>
  HAZARDS.flatMap(hazard =>
    [true, false].flatMap(simple =>
      SIZES.flatMap(size =>
        [1, 2].flatMap(industrial => [0, 1].map(consumers => ({ kind, hazard, simple, size, industrial, consumers })))
      )
    )
  )
);
/** 상자의 줄마다 칸의 글자 */
function boxOf({ kind, hazard, simple, size, industrial, consumers }, version = DOC_VERSION) {
  const product = {
    id: 1,
    name: '톨루엔',
    en: 'Toluene',
    cas: '108-88-3',
    max: 3,
    kcia: true,
    simple,
    qm: {},
    price: {}
  };
  const html = quoteDoc(
    {
      v: version,
      products: [{ ...product, carc: hazard.carc, noncarc: hazard.noncarc }],
      ITEMS: [],
      ME: { size },
      SELLER: {},
      FX: {},
      QSET: {}
    },
    [
      {
        mid: 1,
        reg: kind.reg,
        from: kind.from,
        use_kind: kind.use_kind,
        band: 1,
        uses: industrial + consumers,
        con: consumers,
        krw: 1000,
        lines: [{ item_cd: 'DOC', name: '서류 작성', grp: 3, unit: 1000, cnt: 1, krw: 1000 }]
      }
    ],
    'Q-1',
    '물질별'
  );
  const box = /<table class="cbox[^]*?<\/table>/.exec(html)[0];
  return box.match(/<tr>[^]*?<\/tr>/g).map(row =>
    row.match(/<t[hd][^]*?<\/t[hd]>/g).map(cell =>
      cell
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim()
    )
  );
}
const answer = ({ kind, hazard, simple, size, industrial, consumers }) => [
  ['대상 물질', 'Toluene (CAS No. 108-88-3)', '발암 여부', hazard.text],
  ['등록 구분', kind.name, '간소화 여부', simple ? '대상' : '비대상'],
  ['등록 조건', `${size} · ${kind.lead}산업적(전문적) 용도 ${industrial}개 · 전문가/소비자 용도 ${consumers}개`]
];
it('개별 견적서의 상자: 발암 여부, 간소화 여부, 기업 종류가 먼저인 등록 조건', () => {
  expect(CASES.length).toBe(288);
  for (const c of CASES) expect(boxOf(c), JSON.stringify(c)).toEqual(answer(c));
});
it('신청서 작성 화면의 등록 조건은 견적서의 등록 조건과 같은 글 (FR-24)', () => {
  for (const c of CASES) {
    const { reg, from, use_kind } = c.kind;
    const order = { reg, from, use_kind, band: 1, uses: c.industrial + c.consumers, con: c.consumers };
    expect(conditionText(order, c.size), JSON.stringify(c)).toBe(answer(c)[2][1]);
  }
});
it('이미 발급한 견적서(문서 버전 10까지)는 예전 모양 그대로', () => {
  expect(boxOf(CASES[0], 10)).toEqual([
    ['대상 물질', 'Toluene (CAS No. 108-88-3)'],
    ['등록 구분', '후발등록 · 10~100톤'],
    ['등록 조건', '산업적(전문적) 용도 1개 · 전문가/소비자 용도 0개 · 중소기업(소기업)']
  ]);
});
