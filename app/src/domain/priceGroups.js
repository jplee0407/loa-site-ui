// 가격 항목 묶음 (FR-43): 가격 등록 화면과 가격 변동 이력이 견적서와 같은 순서·이름을 쓴다(12-24). cds = tb_price_item.item_cd
import { BANDS } from './format';
import { LINE_NM, ORDER_GROUPS } from './order';
/** @typedef {{n: string, note?: string, cds: string[]}} PriceRow 한 줄: 이름과 항목 코드(칸 제목 cols 순서) */
/** @typedef {{key: string, top: string, t: string, note?: string, cols?: string[], rows: PriceRow[]}} PriceGroup */
/** 견적서의 큰 묶음 제목 @param {1|2|3} n @returns {string} */
const topNm = n => n + '. ' + ORDER_GROUPS[n];
export const PRICE_TOPS = [topNm(1), topNm(2), topNm(3)];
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
      { n: '신규 작성', cds: ['EXP', 'EXPC'] },
      { n: '용도 추가', cds: ['ADD', 'ADDC'] },
      { n: '재작성(톤수 상향)', cds: ['REEXP', 'REEXPC'] }
    ]
  },
  {
    key: 'cu',
    top: topNm(3),
    t: '노출평가 · 소비자 용도',
    note: '10톤 이상 · 용도 1개당',
    rows: [{ n: '소비자 용도가 있을 때 더하는 금액', cds: ['CU'] }]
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
