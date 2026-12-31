// 견적서 미리보기: 저장하기 전의 내용으로 예시 견적서를 만든다. 발급하지 않으므로 번호와 이력이 없다
// 견적서 양식 관리(FR-64)는 예시 물질로, 상품 수정(FR-68)은 그 상품으로. 등록 구분과 화산협 여부는 고른 것을 따른다
import { calcDoc, orderProduct, pricesOf } from './docShared';
import { localYmd, SIZE_NM } from './format';
import { availableOrder } from './quoteChange';
import { quoteValidText } from './quoteValid';

const SAMPLE_BUYER = {
  size: SIZE_NM.MEDIUM,
  company: '예시화학(주)',
  name: '홍길동',
  ceo: '김대표',
  bizno: '000-00-00000',
  addr: '서울시 ○○구 ○○로 123',
  phone: '010-0000-0000',
  email: 'sample@example.com'
};
const priceAt = (m, band) => Number(((m.price || {})['t' + band] || [])[0]) || 0;
/** 예시로 쓸 톤수: 노출평가까지 나오도록 10톤 이상을 먼저 고른다 */
const BAND_ORDER = [1, 2, 3, 0];
/** 등록 구분에 맞는 예시 톤수. 톤수 상향은 가격이 있는 두 구간이 필요하다. 없으면 null
 * @param {any} m @param {string} reg @returns {{band: number, from: number | null} | null} */
function sampleBands(m, reg) {
  const priced = BAND_ORDER.filter(b => b <= m.max && priceAt(m, b));
  if (reg !== 'UP') return priced.length ? { band: priced[0], from: null } : null;
  for (const band of priced) {
    const from = [0, 1, 2].find(b => b < band && priceAt(m, b));
    if (from !== undefined) return { band, from };
  }
  return null;
}

/** 예시 물질: 고른 구분(화산협·비화산협)의 물질을 먼저 쓴다. 통합은 두 개, 물질별은 하나
 * @param {any[]} products @param {boolean} combined @param {{kcia: boolean, reg: string}} pick */
export function sampleProducts(products, combined, { kcia, reg }) {
  const list = products.filter(m => m.sale && m.status === '판매중' && sampleBands(m, reg));
  return [...list.filter(m => m.kcia === kcia), ...list.filter(m => m.kcia !== kcia)]
    .slice(0, combined ? 2 : 1)
    .map(m => ({ ...m, kcia }));
}
/** 공통 비고만 보이게: 물질별 문구, 환경공단 안내, 환율 줄은 뺀다 (12-31) */
const commonNoteOnly = m => ({
  ...m,
  memo: '',
  memo_chg: '',
  memo_mode: 'INHERIT',
  memo_chg_mode: 'INHERIT',
  keco_note: ''
});
/** 견적서 양식 관리의 예시 견적서 @param {any} data 문서 자료 @param {any} qset 입력 중인 설정 @param {boolean} combined
 * @param {{kcia: boolean, reg: string}} pick @returns {any} 견적서 자료. 예시로 쓸 물질이 없으면 null */
export function sampleQuote(data, qset, combined, pick) {
  const products = sampleProducts(data.products, combined, pick).map(commonNoteOnly),
    quote = quoteOf({ ...data, QSET: { ...data.QSET, ...qset } }, products, pick.reg);
  return quote && { ...quote, items: quote.items.map(i => ({ ...i, foreign: false })) };
}
/** 상품 수정의 견적서 미리보기: 이 상품의 비고와 환경공단 안내, 환율 줄까지 구매자가 받는 그대로
 * @param {any} data @param {any} product 입력 중인 상품 @param {{kcia: boolean, reg: string}} pick @returns {any} 가격이 없으면 null */
export const productQuote = (data, product, { kcia, reg }) => quoteOf(data, [{ ...product, kcia }], reg);

function quoteOf(data, products, reg) {
  const bands = products.map(m => sampleBands(m, reg));
  if (!products.length || bands.includes(null)) return null;
  const today = localYmd(new Date()),
    ctx = { ...data, ME: SAMPLE_BUYER };
  const items = products.map((m, i) => {
    /** @type {any} */
    const wanted = { reg, ...bands[i], uses: 1, con: 0, cu: false, use_kind: reg === 'UP' ? 'SAME' : null };
    const opt = { exp: true, doc: true, f26: true, stamp: true, risk: true, cu: true };
    const order = availableOrder(orderProduct(m), pricesOf(m), { ...wanted, opt });
    return { mid: m.id, ...order, ...calcDoc(ctx, m, order) };
  });
  const kcias = products.map(m => m.kcia);
  return {
    ...ctx,
    products,
    QSET: { ...ctx.QSET, valid: quoteValidText(ctx.QSET, kcias, today) },
    today,
    date: today,
    issued: today,
    kind: products.length > 1 ? '통합' : '물질별',
    no: '미리보기',
    items
  };
}
