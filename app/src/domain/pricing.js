// 견적 금액 계산 (FR-14, FR-62, FR-63, FR-66). 화면·서버(운영) 공통 규칙 — 운영에서 Java 로 옮길 때 이 파일과 테스트를 기준으로 한다
import { BANDS } from './format';
/** 이 구간(1,000톤 이상)부터는 판매물질도 금액·견적 없이 별도 문의 (FR-16, 2026-12-23) */
export const INQUIRY_BAND = 3;
// product: tb_product 행 + prices: {ITEM_CD: {currency_cd, price_amt}}, items: tb_price_item 행들
/** 이 톤수를 팔 수 있는지 (금액이 있고 최대 톤수 이하, FR-62)
 * @param {Pick<import('./types').Product, 'max_band'>} product @param {import('./types').PriceMap} prices @param {number} band @returns {boolean} */
export function bandOk(product, prices, band) {
  const p = prices['T' + band];
  return band <= product.max_band && !!p && p.price_amt != null;
}
/** 원화 환산: 외화 × 환율을 원 단위 반올림
 * @param {number | null} v @param {string} cur @param {import('./types').FxMap} fx @returns {number} */
export function toKRW(v, cur, fx) {
  return v == null ? 0 : cur !== 'KRW' && fx[cur] ? Math.round(v * fx[cur]) : Number(v);
}
// opt: {doc, exp, risk(기본 true)}, stampFee: 기업 구분별 금액 (null 이면 넣지 않음)
/** 견적 금액 계산 (시험 값: rules/pricing.json)
 * @param {{product: Pick<import('./types').Product, 'max_band'>, prices: import('./types').PriceMap, items: import('./types').PriceItem[], band: number, opt?: import('./types').QuoteOpt, fx: import('./types').FxMap, stampFee?: number | null, sizeNm?: string}} a
 * @returns {import('./types').QuoteCalc} */
export function calcQuote({ product, prices, items, band, opt = {}, fx, stampFee = null, sizeNm = '' }) {
  const codes = ['OP', 'T' + band];
  if (band >= 1 && opt.risk !== false) codes.push('RISK');
  codes.push('ADM');
  if (opt.doc) codes.push('DOC');
  if (opt.exp) codes.push('EXP');
  const lines = codes.map(cd => {
    const it = items.find(x => x.item_cd === cd);
    const p = prices[cd] || { currency_cd: 'KRW', price_amt: null };
    const alpha = cd === 'EXP' && p.price_amt == null;
    return {
      item_cd: cd,
      grp: it.item_grp,
      name: it.item_nm + (it.band_no != null ? ' (' + BANDS[it.band_no] + ')' : ''),
      amt: p.price_amt,
      cur: p.currency_cd,
      alpha,
      krw: alpha ? 0 : toKRW(p.price_amt, p.currency_cd, fx)
    };
  });
  if (stampFee != null)
    lines.push({
      item_cd: 'STAMP',
      grp: 3,
      name: '전자수입인지(행정수수료) · ' + sizeNm,
      amt: stampFee,
      cur: 'KRW',
      alpha: false,
      krw: Number(stampFee)
    });
  const krw = lines.reduce((s, l) => s + l.krw, 0);
  return { lines, krw, foreign: lines.some(l => l.cur !== 'KRW' && l.amt != null), alpha: lines.some(l => l.alpha) };
}
/** @param {{product_id: number, item_cd: string, currency_cd: import('./types').Currency, price_amt: number | null}[]} priceRows @param {number} productId @returns {import('./types').PriceMap} */
export function priceMap(priceRows, productId) {
  const m = {};
  priceRows
    .filter(r => r.product_id === productId)
    .forEach(r => {
      m[r.item_cd] = { currency_cd: r.currency_cd, price_amt: r.price_amt };
    });
  return m;
}
