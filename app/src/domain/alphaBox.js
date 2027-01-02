// 신청서 [별지 2]의 α 안내 문구 (FR-63): 문장은 원본 그대로 두고 금액만 그 물질에 등록한 노출평가 가격으로 바꾼다
import { num } from './docText';
import { expBase } from './order';

/** 이 문서 버전부터 α 안내에 등록 가격을 넣는다. 그 전에 발급한 신청서는 발급한 때의 문구 그대로 그린다 */
export const ALPHA_PRICE_VERSION = 3;
/** 비고의 (α) 표시. 그리스 문자 α 말고도 눈으로 구분되지 않는 발음기호 ɑ(U+0251), 수학 기호 알파, 전각 괄호를 함께 알아본다 */
const ALPHA_MARK = /[(（]\s*[\u03b1\u0251\u237a\u{1d6c2}\u{1d6fc}\u{1d736}]\s*[)）]/u;
/** @param {string} text @returns {boolean} */
export const hasAlphaMark = text => ALPHA_MARK.test(text);
const FIXED_AMOUNT = /[\d,]+만원/g; // 원본 문구에 적힌 금액
const SYMBOL = { EUR: '€ ', USD: '$ ' };

/** 320만원, 3,250,500원처럼 원본과 같은 모양으로 @param {{price_amt: number | null, currency_cd: string} | undefined} price */
function amountText(price) {
  if (!price || price.price_amt == null) return '별도 문의';
  const amount = Number(price.price_amt);
  if (SYMBOL[price.currency_cd]) return SYMBOL[price.currency_cd] + num(amount);
  return amount && amount % 10000 === 0 ? num(amount / 10000) + '만원' : num(amount) + '원';
}
/** 문구 한 줄에 나오는 금액의 가격 항목들(나오는 차례대로). base: 비발암 금액의 항목 코드 */
function itemsOfLine(line, base) {
  if (line.includes('소비자 용도')) return ['CU'];
  if (line.includes('제조는')) return [base, base + 'C'];
  return /(^|[^비])발암물질/.test(line) ? [base + 'C'] : [base];
}
/** 이 조건의 노출평가 금액이 등록되어 있는지(비발암·발암 중 하나라도)
 * @param {import('./types').PriceMap} prices @param {{reg: string, from?: number | null, use_kind?: import('./order').UseKind | null}} order @param {boolean} simple
 * @param {boolean} [oldRules] 문서 버전 5까지의 규칙 @returns {boolean} */
export function hasExposurePrice(prices, order, simple, oldRules = false) {
  const base = expBase(order, simple, oldRules);
  return [base, base + 'C'].some(cd => prices[cd] && prices[cd].price_amt != null);
}
/** @param {string[]} lines 원본 문구 @param {import('./types').PriceMap} prices
 * @param {{reg: string, from?: number | null, use_kind?: import('./order').UseKind | null}} order @param {boolean} simple 간소화 등록 물질
 * @param {boolean} [oldRules] 문서 버전 5까지의 규칙 @returns {string[]} */
export function alphaLines(lines, prices, order, simple, oldRules = false) {
  const base = expBase(order, simple, oldRules);
  return lines.map(line => {
    const items = itemsOfLine(line, base);
    let at = 0;
    return line.replace(FIXED_AMOUNT, () => amountText(prices[items[Math.min(at++, items.length - 1)]]));
  });
}
/** 물질마다 정한 α 안내: 고른 발암·비발암의 문구만, 금액은 등록한 가격. 간소화 등록 물질과 노출평가 가격이 없는 물질은 없음 (FR-63, 12-30)
 * @param {Record<string, string[]>} texts 양식의 문구(nc 비발암, ncc 비발암과 발암)
 * @param {{carc?: boolean, noncarc?: boolean, simple?: boolean}} m @param {import('./types').PriceMap} prices
 * @param {Parameters<typeof alphaLines>[2]} order @returns {string[]} */
export function ownAlphaLines(texts, m, prices, order) {
  if (m.simple || !hasExposurePrice(prices, order, false)) return [];
  if (m.carc && m.noncarc) return alphaLines(texts.ncc || [], prices, order, false);
  if (!m.carc) return alphaLines(texts.nc || [], prices, order, false);
  const carcPrices = { ...prices, EXP: prices.EXPC, ADD: prices.ADDC, REEXP: prices.REEXPC };
  const lines = (texts.nc || []).map(t => t.replace('비발암물질', '발암물질'));
  return alphaLines(lines, carcPrices, order, false);
}

/** α 안내의 공통 문구(양식 4종이 함께 씀, FR-63): [코드, 이름, 쓰는 금액] */
export const ALPHA_KINDS = /** @type {const} */ ([
  ['cn', '비발암', ['비발암 금액', '추가금액']],
  ['cc', '발암', ['발암 금액', '추가금액']],
  ['cb', '비발암 + 발암', ['비발암 금액', '발암 금액', '추가금액']]
]);
/** 처음 문구. 비발암과 비발암+발암은 원본 신청서 그대로이고, 발암만 있는 원본은 없어 원본의 발암 문장으로 만들었다 */
export const DEFAULT_ALPHA_TEXTS = {
  cn: [
    '비발암물질인 경우, 등록하려는 용도 당(α) : {비발암 금액} (부가세 별도)',
    '* 전문가/소비자 용도가 있는 경우, 용도 당(α) : {추가금액} 추가 (부가세 별도)',
    '* 제조는 등록하려는 용도로 간주하여 {비발암 금액} 추가'
  ],
  cc: [
    '발암물질인 경우, 등록하려는 용도 당(α) : {발암 금액} (부가세 별도)',
    '* 전문가/소비자 용도가 있는 경우, 용도 당(α) : {추가금액} 추가 (부가세 별도)',
    '* 제조는 등록하려는 용도로 간주하여 {발암 금액} 추가'
  ],
  cb: [
    '비발암물질인 경우, 등록하려는 용도 당(α) : {비발암 금액} (부가세 별도)',
    '발암물질인 경우, 등록하려는 용도 당(α) : {발암 금액} (부가세 별도)',
    '* 전문가/소비자 용도가 있는 경우, 용도 당(α) : {추가금액} 추가 (부가세 별도)',
    '* 제조는 등록하려는 용도로 간주 : {비발암 금액}(비발암) 혹은 {발암 금액}(발암) 추가'
  ]
};
const SLOT = /\{\s*([^{}]*?)\s*\}/g; // {비발암 금액} 같은 금액 자리
const slotName = text => text.replace(/\s/g, '');
/** 0원과 빈칸은 '-' */
const slotAmount = price => (price && Number(price.price_amt) ? amountText(price) : '-');
/** 이 물질이 쓰는 공통 문구의 코드 @param {{carc?: boolean, noncarc?: boolean}} m @returns {'cn' | 'cc' | 'cb'} */
export const alphaKindOf = m => (m.carc ? (m.noncarc ? 'cb' : 'cc') : 'cn');
/** 문구에 적힌 금액 자리 가운데 쓸 수 없는 것 @param {string} text @param {string} kind @returns {string[]} */
export function unknownSlots(text, kind) {
  const known = (ALPHA_KINDS.find(k => k[0] === kind) || ['', '', []])[2].map(slotName);
  return [...text.matchAll(SLOT)].filter(found => !known.includes(slotName(found[1]))).map(found => found[0]);
}
/** 공통 문구의 금액 자리에 물질의 가격을 넣는다
 * @param {string[]} lines @param {import('./types').PriceMap} prices @param {Parameters<typeof alphaLines>[2]} order @returns {string[]} */
export function fillAlpha(lines, prices, order) {
  const base = expBase(order, false),
    items = { 비발암금액: base, 발암금액: base + 'C', 추가금액: 'CU' };
  return lines.map(line =>
    line.replace(SLOT, (slot, name) => (items[slotName(name)] ? slotAmount(prices[items[slotName(name)]]) : slot))
  );
}
/** 물질의 α 안내: 표시 안 함·간소화 등록 물질·노출평가 가격이 없는 물질은 없음 (FR-63, 12-30 저녁)
 * @param {Record<string, string[]>} texts @param {{carc?: boolean, noncarc?: boolean, simple?: boolean, alpha_off?: boolean}} m
 * @param {import('./types').PriceMap} prices @param {Parameters<typeof alphaLines>[2]} order @returns {string[]} */
export function commonAlphaLines(texts, m, prices, order) {
  if (m.alpha_off || m.simple || !hasExposurePrice(prices, order, false)) return [];
  const kind = alphaKindOf(m);
  return fillAlpha(texts[kind] || DEFAULT_ALPHA_TEXTS[kind], prices, order);
}
