// 가격표 다루기 (FR-16, FR-62): 판매 톤수, 원화 환산, 가격 모으기. 금액 계산은 order.js 의 calcOrder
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
