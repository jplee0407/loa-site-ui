// 신청서 작성 화면의 구매 동의사항 표 (FR-24)
import { BANDS } from './format';
import { bandState, bandText, optAvail, riskDue } from './order';

/** 구매 동의사항 묶음. FORM_EXTRA 는 구매신청서 양식에 없는 항목 */
export const AGREE_GROUPS = [
  { key: 'REFERENCE', name: '협의체 참조권' },
  { key: 'CONSULTING', name: '컨설팅 수수료' },
  { key: 'FORM_EXTRA', name: '추가 선택', note: '구매신청서 양식에는 없고 견적서에만 들어가는 항목' }
];

/** 동의 표의 한 줄. control: band 톤수 고르기 / ask 별도 문의 / must 필수 / option 고르기
 * @typedef {{key: string, group: string, name?: string, note?: string, rowspan?: number, band?: number, bandName: string, required: boolean, control: 'band'|'ask'|'must'|'option'}} AgreeRow
 *   required 꼭 사는 항목이면 '필수', 구매자가 견적할 때 고르는 항목이면 '선택'으로 표시 */

/** 시험자료 참조권 줄: 후발등록은 구간을 고르고, 톤수 상향은 견적서의 구간으로 정해져 있음. 용도 추가는 없음 @returns {AgreeRow[]} */
function testDataRows(product, prices, order) {
  const common = { group: 'REFERENCE', name: '시험자료 참조권', required: true };
  if (order.reg === 'ADD') return [];
  if (order.reg === 'UP') return [{ ...common, key: 'ref', bandName: bandText(order), control: 'must' }];
  const open = BANDS.map((bandName, band) => ({ bandName, band, state: bandState(product, prices, band) })).filter(
    b => b.state !== 'OFF'
  );
  return open.map(({ bandName, band, state }, i) => ({
    ...common,
    key: 't' + band,
    note: '구간 1개 선택',
    rowspan: i === 0 ? open.length : 0,
    band,
    bandName,
    control: state === 'OK' ? 'band' : 'ask'
  }));
}

/** 구매 동의사항의 줄. 해당 없는 항목은 뺀다
 * @param {{product: import('./order').OrderProduct, prices: import('./types').PriceMap, order: import('./order').Order, formKeys: string[], hasAmount: (item_cd: string) => boolean}} input
 *   formKeys 구매신청서 양식에 있는 줄(applicationBody formRows 의 k), hasAmount 이 물질에 금액이 있는 항목인지 @returns {AgreeRow[]} */
export function agreeRows({ product, prices, order, formKeys, hasAmount }) {
  const can = optAvail(product, prices, order),
    isNew = order.reg === 'NEW',
    risk = '위해성에 관한 자료';
  // 양식에서 뺀 항목이라도 고를 수 있으면 '추가 선택'에 보여 준다
  const groupOf = (key, group) => (formKeys.includes(key) ? group : 'FORM_EXTRA');
  /** @returns {AgreeRow} */
  const option = (key, group, name, note, bandName = '-') => ({
    key,
    group: groupOf(key, group),
    name,
    note,
    bandName,
    required: key === 'risk' || (key === 'exp' && product.kcia_yn !== 'Y'), // 비화산협은 노출평가가 필수
    control: 'option'
  });
  /** @returns {AgreeRow} */
  const must = (key, group, name) => ({ key, group, name, bandName: '-', required: true, control: 'must' });
  const rows = [
    isNew && formKeys.includes('op') && must('op', 'REFERENCE', '협의체 운영비용'),
    ...testDataRows(product, prices, order),
    riskDue(product, order) && option('risk', 'REFERENCE', risk, '유해성 파트(공통)', '10톤 이상'),
    isNew && formKeys.includes('adm') && must('adm', 'CONSULTING', '참조권 행정비용'),
    can.doc && option('doc', 'CONSULTING', isNew ? '개별등록서류 작성 대행' : '변경등록 서류 작성 대행', ''),
    can.exp && option('exp', 'CONSULTING', risk, '노출시나리오 작성', '10톤 이상'),
    isNew && hasAmount('ETC') && must('etc', 'FORM_EXTRA', '별도 시험 비용'),
    hasAmount('STAMP') && option('stamp', 'FORM_EXTRA', '정부수입인지 구매대행', ''),
    can.f26 && option('f26', 'FORM_EXTRA', '별지 26호 서식 작성', '(위해성정보)')
  ];
  const order3 = AGREE_GROUPS.map(g => g.key);
  return /** @type {AgreeRow[]} */ (rows.filter(Boolean)).sort(
    (a, b) => order3.indexOf(a.group) - order3.indexOf(b.group)
  );
}
