// 신청서 [별지 2]의 α 안내 문구 (FR-63): 문장은 원본 그대로 두고 금액만 그 물질에 등록한 노출평가 가격으로 바꾼다
import { num } from './docText';
import { expBase } from './order';

/** 이 문서 버전부터 α 안내에 등록 가격을 넣는다. 그 전에 발급한 신청서는 발급한 때의 문구 그대로 그린다 */
export const ALPHA_PRICE_VERSION = 3;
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
