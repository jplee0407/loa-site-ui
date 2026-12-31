// 가격 항목 묶음 (FR-43): 가격 등록 화면과 가격 변동 이력이 견적서와 같은 순서·이름을 쓴다(12-24). cds = tb_price_item.item_cd
import { BANDS } from './format';
import { LINE_NM, ORDER_GROUPS, bandState, calcOrder } from './order';
import { toKRW } from './pricing';
/** @typedef {{sec?: string, n: string, note?: string, cds: string[]}} PriceRow 한 줄: 이름과 항목 코드(칸 제목 cols 순서). sec 이 줄 위에 넣는 소제목 */
/** @typedef {{key: string, top: string, t: string, note?: string, cols?: string[], rows: PriceRow[]}} PriceGroup */
/** 견적서의 큰 묶음 제목 @param {1|2|3} n @returns {string} */
const topNm = n => n + '. ' + ORDER_GROUPS[n];
export const PRICE_TOPS = [topNm(1), topNm(2), topNm(3)];
/** 견적서에 '협의체 참조권' 한 줄로 합쳐지는 묶음: 가격 등록 화면에서 한 상자로 보여 준다 (12-24) */
export const REF_GROUP_KEYS = ['op', 'ref'];
/** 원화로만 받는 항목인지: 통화를 고르는 것은 시험자료 참조권뿐 @param {string} item_cd */
export const isWonOnly = item_cd => !/^T[0-3]$/.test(item_cd);
/** 가격으로 받는 숫자의 자릿수 (12-31): 화면·엑셀·저장이 함께 쓴다. 서버는 PriceInput.MAX_DIGITS */
export const AMOUNT_DIGITS = 9;
/** 정부수입인지가 들어가는 묶음 (물질별 가격이 아니라 보기만) */
export const STAMP_TOP = topNm(2);
/** @type {PriceGroup[]} */
export const PRICE_GROUPS = [
  {
    key: 'op',
    top: topNm(1),
    t: LINE_NM.REF + ' · 운영비용',
    note: '견적서에는 아래 톤수별 자료와 합쳐 한 줄',
    rows: [{ n: '협의체 운영비용', cds: ['OP'] }]
  },
  {
    key: 'ref',
    top: topNm(1),
    t: LINE_NM.REF + ' · 톤수별 자료',
    cols: ['시험자료 참조권', '정부생산자료 참조권'],
    rows: BANDS.map((b, i) => ({ n: b, cds: ['T' + i, 'G' + i] }))
  },
  {
    key: 'ref2',
    top: topNm(1),
    t: '판매 행정비용 · 유해성 파트 · 별도 시험',
    rows: [
      { n: LINE_NM.ADM, cds: ['ADM'] },
      { n: LINE_NM.RISK, note: '10톤 이상 · 10톤 미만은 받지 않음', cds: ['RISK'] },
      { n: LINE_NM.ETC, cds: ['ETC'] }
    ]
  },
  {
    key: 'exp',
    top: topNm(3),
    t: LINE_NM.EXP,
    note: '10톤 이상 · 용도 1개당',
    cols: ['비발암', '발암'],
    rows: [
      { sec: '후발등록', n: '신규 작성', cds: ['EXP', 'EXPC'] },
      { sec: '변경등록', n: '용도 추가', note: "톤수 상향의 '용도 신규추가'도 이 금액", cds: ['ADD', 'ADDC'] },
      { n: '재작성(톤수 상향)', note: "톤수 상향의 '용도 변경없음'", cds: ['REEXP', 'REEXPC'] }
    ]
  },
  {
    key: 'cu',
    top: topNm(3),
    t: '노출평가 · 전문가/소비자 용도',
    note: '10톤 이상 · 용도 1개당',
    rows: [{ n: '전문가/소비자 용도가 있을 때 더하는 금액', cds: ['CU'] }]
  },
  {
    key: 'doc',
    top: topNm(3),
    t: '서류 작성 · 별지 26호',
    rows: [
      { n: LINE_NM.DOC, note: '후발등록', cds: ['DOC'] },
      { n: LINE_NM.REDOC, note: '변경등록', cds: ['REDOC'] },
      { n: LINE_NM.F26, note: '용도 1개당', cds: ['F26'] }
    ]
  }
];
/** 묶음 안에서 항목 이름 (예: 신규 작성 · 발암) @param {PriceGroup} g @param {PriceRow} r @param {number} i @returns {string} */
export const priceRowName = (g, r, i) => r.n + (g.cols ? ' · ' + g.cols[i] : '');

/** 입력 중인 가격으로 계산한 톤수별 협의체 참조권 (후발등록, 견적서와 같은 계산)
 * @param {import('./types').PriceMap} prices @param {number} maxBand 최대 톤수 @param {import('./types').FxMap} fx
 * @returns {{state: 'OK'|'INQUIRY'|'OFF', total: number | null, testKrw: number | null}[]} testKrw 시험자료가 외화일 때의 원화 금액 */
export function referenceTotals(prices, maxBand, fx) {
  const product = { max_band: maxBand };
  return BANDS.map((_, band) => {
    const state = bandState(product, prices, band),
      test = prices['T' + band];
    const foreign = test && test.price_amt != null && test.currency_cd !== 'KRW';
    return {
      state,
      total: state === 'OK' ? calcOrder({ product, prices, order: { reg: 'NEW', band }, fx }).lines[0].krw : null,
      testKrw: foreign ? toKRW(test.price_amt, test.currency_cd, fx) : null
    };
  });
}
