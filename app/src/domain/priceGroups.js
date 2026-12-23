// 가격 항목 묶음 (FR-43, 2026-12-23): 가격 등록 화면과 가격 변동 이력이 같은 묶음·순서를 쓴다. cds = tb_price_item.item_cd
import { BANDS } from './format';
/** @typedef {{n: string, cds: string[]}} PriceRow 한 줄: 이름과 항목 코드(칸 제목 cols 순서) */
/** @typedef {{key: string, top: string, t: string, note?: string, cols?: string[], rows: PriceRow[]}} PriceGroup */
const REF = '참조권 비용',
  CON = '컨설팅 비용';
/** @param {string} p @returns {PriceRow[]} */
const byBand = p => BANDS.map((b, i) => ({ n: b, cds: [p + i] }));
/** @type {PriceGroup[]} */
export const PRICE_GROUPS = [
  {
    key: 'base',
    top: REF,
    t: '운영·행정비용',
    rows: [
      { n: '협의체 운영비용', cds: ['OP'] },
      { n: '참조권 판매 행정비용', cds: ['ADM'] }
    ]
  },
  {
    key: 'risk',
    top: REF,
    t: '유해성 파트·별도 시험',
    rows: [
      { n: '위해성에 관한 자료(유해성 파트)', cds: ['RISK'] },
      { n: '별도 시험(고분자·물리화학적 특성 등)', cds: ['ETC'] }
    ]
  },
  { key: 'test', top: REF, t: '시험자료 참조권', note: '등록 톤수별', rows: byBand('T') },
  { key: 'gov', top: REF, t: '정부생산자료 참조권', note: '등록 톤수별', rows: byBand('G') },
  {
    key: 'exp',
    top: CON,
    t: '노출평가',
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
    top: CON,
    t: '소비자 용도',
    note: '10톤 이상 · 용도 1개당',
    rows: [{ n: '노출평가에 더하는 금액', cds: ['CU'] }]
  },
  {
    key: 'doc',
    top: CON,
    t: '서류 작성',
    rows: [
      { n: '개별등록서류(후발등록)', cds: ['DOC'] },
      { n: '변경등록 서류', cds: ['REDOC'] },
      { n: '별지 26호 서식(용도 1개당)', cds: ['F26'] }
    ]
  }
];
/** 묶음 안에서 항목 이름 (예: 신규 작성 · 발암) @param {PriceGroup} g @param {PriceRow} r @param {number} i @returns {string} */
export const priceRowName = (g, r, i) => r.n + (g.cols ? ' · ' + g.cols[i] : '');
