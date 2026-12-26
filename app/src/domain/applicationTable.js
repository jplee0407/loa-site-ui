// 신청서 작성 화면의 표 (FR-24): ① 구매 동의사항의 줄, ③ 금액 확인의 [별지 2] 표시
import { BANDS, num } from './format';
import { bandState, bandText, optAvail, riskDue } from './order';

/** 구매 동의사항 묶음. FORM_EXTRA 는 구매신청서 양식에 없는 항목 */
export const AGREE_GROUPS = [
  { key: 'REFERENCE', name: '협의체 참조권' },
  { key: 'CONSULTING', name: '컨설팅 수수료' },
  { key: 'FORM_EXTRA', name: '추가 선택', note: '구매신청서 양식에는 없고 견적서에만 들어가는 항목' }
];

/** 동의 표의 한 줄. control: band 톤수 고르기 / ask 별도 문의 / must 필수 / option 고르기
 * @typedef {{key: string, group: string, name?: string, note?: string, rowspan?: number, band?: number, bandName: string, control: 'band'|'ask'|'must'|'option'}} AgreeRow */

/** 시험자료 참조권 줄: 후발등록은 구간을 고르고, 톤수 상향은 견적서의 구간으로 정해져 있음. 용도 추가는 없음 @returns {AgreeRow[]} */
function testDataRows(product, prices, order) {
  const common = { group: 'REFERENCE', name: '시험자료 참조권' };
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
    control: 'option'
  });
  /** @returns {AgreeRow} */
  const must = (key, group, name) => ({ key, group, name, bandName: '-', control: 'must' });
  const rows = [
    isNew && formKeys.includes('op') && must('op', 'REFERENCE', '협의체 운영비용'),
    ...testDataRows(product, prices, order),
    riskDue(product, order) && option('risk', 'REFERENCE', risk, '유해성 파트(공통)', '10톤 이상'),
    isNew && formKeys.includes('adm') && must('adm', 'CONSULTING', '참조권 행정비용'),
    can.doc && option('doc', 'CONSULTING', isNew ? '개별등록서류 작성 대행' : '변경등록 서류 작성 대행', '선택'),
    can.exp && option('exp', 'CONSULTING', risk, '노출시나리오 작성(선택)', '10톤 이상'),
    isNew && hasAmount('ETC') && must('etc', 'FORM_EXTRA', '별도 시험 비용'),
    hasAmount('STAMP') && option('stamp', 'FORM_EXTRA', '정부수입인지 구매대행', ''),
    can.f26 && option('f26', 'FORM_EXTRA', '별지 26호 서식 작성', '화학물질안전정보(위해성정보) 자료')
  ];
  const order3 = AGREE_GROUPS.map(g => g.key);
  return /** @type {AgreeRow[]} */ (rows.filter(Boolean)).sort(
    (a, b) => order3.indexOf(a.group) - order3.indexOf(b.group)
  );
}

const FORM_KEY = { ADM: 'adm', RISK: 'risk', EXP: 'exp', DOC: 'doc', REDOC: 'doc' };
/** [별지 2] 표시. same 견적서와 같은 금액, texts 다를 때 보여 줄 글자
 * @typedef {{same: boolean, texts: string[]}} FormAmount */
/** 견적서 금액 한 줄이 구매신청서 [별지 2]에 어떻게 나오는지. 실제 신청서를 그리는 줄(formRows)에서 읽으므로 양식이 바뀌어도 따라간다
 * @param {{item_cd: string, krw: number | null}} line @param {{k: string, c: string}[]} costRows applicationBody formRows(…, true)
 * @param {import('./order').Order} order @returns {FormAmount} */
export function formAmount(line, costRows, order) {
  const costOf = key => costRows.find(r => r.k === key)?.c;
  const same = cost => cost === num(line.krw);
  if (line.item_cd === 'REF') {
    const testCost = costOf(order.reg === 'NEW' ? 't' + order.band : 't'),
      operating = costOf('op');
    if (order.reg !== 'NEW' && same(testCost)) return { same: true, texts: [] };
    const texts = [
      operating && operating !== '-' && '운영비용 ' + operating,
      testCost && testCost !== '-' && '시험자료 ' + testCost
    ].filter(Boolean);
    return { same: false, texts: texts.length ? /** @type {string[]} */ (texts) : ['없음'] };
  }
  const cost = costOf(FORM_KEY[line.item_cd]);
  if (cost == null || cost === '-') return { same: false, texts: ['없음'] };
  if (cost === 'α') return { same: false, texts: ['α (금액 없음)'] };
  return same(cost) ? { same: true, texts: [] } : { same: false, texts: [cost] };
}

/** 협의체 참조권 금액에 [별지 2]에 없는 자료(정부생산자료) 비용이 들어 있는지. 이름과 금액은 고객에게 보이지 않는다(12-24)
 * @param {import('./types').PriceMap} prices @param {import('./order').Order} order @returns {boolean} */
export const hasUnlistedData = (prices, order) =>
  order.reg === 'NEW' && Number(prices['G' + order.band]?.price_amt) > 0;
