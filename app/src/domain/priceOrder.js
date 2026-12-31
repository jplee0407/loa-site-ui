// 톤수가 높은 구간의 가격은 낮은 구간보다 싸면 안 된다 (FR-43, 12-31). 톤수 상향은 두 구간의 차액을 받으므로 뒤집히면 0원이 된다
import { BANDS, num } from './format';
import { toKRW } from './pricing';

export const ORDERED_PRICES = /** @type {const} */ ([
  ['T', '시험자료 참조권'],
  ['G', '정부생산자료 참조권']
]);
const has = p => !!p && Number(p.price_amt) > 0; // 빈칸과 0원은 가격이 없는 것
/** 통화가 같으면 그대로, 다르면 적용 환율로 바꿔 견준다. 환율이 없으면 견주지 않는다 */
const known = (p, fx) => p.currency_cd === 'KRW' || !!fx[p.currency_cd];
const isCheaper = (high, low, fx) =>
  high.currency_cd === low.currency_cd
    ? Number(high.price_amt) < Number(low.price_amt)
    : known(high, fx) &&
      known(low, fx) &&
      toKRW(Number(high.price_amt), high.currency_cd, fx) < toKRW(Number(low.price_amt), low.currency_cd, fx);
const MARK = { KRW: '원', EUR: '유로', USD: '달러' };
const priceText = p => num(Number(p.price_amt)) + MARK[p.currency_cd];

/** 정부생산자료가 낮은 톤수에는 있는데 시험자료를 파는 높은 톤수에는 없는 구간. 맞는 가격일 수 있어 저장은 하고 알리기만 한다
 * @param {import('./types').PriceMap} prices @returns {{item: string, msg: string}[]} */
export function governmentGaps(prices) {
  return [1, 2, 3].flatMap(band => {
    const low = [2, 1, 0].find(b => b < band && has(prices['G' + b]));
    if (low === undefined || has(prices['G' + band]) || !has(prices['T' + band])) return [];
    const text = priceText(prices['G' + low]);
    return [
      {
        item: 'G' + band,
        msg: `${BANDS[band]}에 정부생산자료 가격이 없습니다. ${BANDS[low]}에서 톤수를 올리면 ${BANDS[low]}의 ${text}을 뺀 금액을 받습니다.`
      }
    ];
  });
}

/** 가격이 있는 바로 아래 구간과 견준다 @param {import('./types').PriceMap} prices @param {import('./types').FxMap} fx
 * @returns {{item: string, kind: string, msg: string}[]} */
export function priceOrderErrors(prices, fx) {
  return ORDERED_PRICES.flatMap(([kind, name]) => {
    const bands = [0, 1, 2, 3].filter(b => has(prices[kind + b]));
    return bands.slice(1).flatMap((band, i) => {
      const high = prices[kind + band],
        low = prices[kind + bands[i]];
      if (!isCheaper(high, low, fx)) return [];
      const msg = `${name}: ${BANDS[band]}(${priceText(high)})이 ${BANDS[bands[i]]}(${priceText(low)})보다 쌉니다.`;
      return [{ item: kind + band, kind, msg }];
    });
  });
}
