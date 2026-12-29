// 견적서와 신청서가 함께 쓰는 값과 계산 (docs-v2.js 에서 나눔, 2026-12-26)
import { SIZE_NM } from './format';
import { calcOrder } from './order';

export const TON_LONG = ['1톤 이상-10톤 미만', '10톤 이상-100톤 미만', '100톤 이상-1,000톤 미만', '1,000톤 이상'];
export const TON_SHORT = ['1-10톤', '10-100톤', '100-1,000톤', '1,000톤 이상'];
export const SYM = { EUR: '€ ', USD: '$ ' };
/** 신청서 양식 열쇠: kc 화산협 / to 티오이십일, 변경등록은 c 를 붙임 */
export const formKey = (kcia, reg) => (kcia ? 'kc' : 'to') + (reg === 'UP' || reg === 'ADD' ? 'c' : '');
export const FORM_CDS = { kc: 'KCIA', to: 'TO21', kcc: 'KCIA_CHG', toc: 'TO21_CHG' };
/** 양식 열쇠 → 워터마크 그림 이름 (imageFiles) */
export const WM_KEYS = { kc: 'kcia', to: 'to21', kcc: 'kcia_chg', toc: 'to21_chg' };

/** 이 문서 버전부터 후발등록 신청서를 현업 원본 Word와 맞춘다. 그 전에 발급한 신청서는 발급한 때의 모양 그대로 그린다 */
export const ORIGINAL_FORM_VERSION = 4;
export const followsOriginal = ctx => ctx.v >= ORIGINAL_FORM_VERSION;

/** 문서용 상품(mockProduct)의 가격 → 금액 계산용 */
export function pricesOf(m) {
  const o = {};
  Object.keys(m.price || {}).forEach(k => {
    o[k.toUpperCase()] = { price_amt: m.price[k][0], currency_cd: m.price[k][1] };
  });
  return o;
}
export const orderProduct = m => ({ max_band: m.max, carc_yn: m.carc ? 'Y' : 'N', simple_yn: m.simple ? 'Y' : 'N' });
/** α 안내 상자 종류 (tb_app_alpha) */
export const ALPHA_OPTS = [
  ['nc', '화산협 · 비발암만'],
  ['ncc', '화산협 · 비발암+발암'],
  ['to', '티오이십일 · 비발암+발암'],
  ['toc', '티오이십일 · 변경등록']
];
// 시험자료를 한국환경공단에서 직접 구매하는 물질의 비고 (화산협·티오이십일 후발등록, 문구는 티오이십일 원본의 3번 항목과 단서, FR-67)
const KECO_NOTE = [
  '‘시험자료 참조권’ 비용은 구매자가 한국환경공단에 업체 단위로 직접 구매해야 하는 금액이며, 구매자는 한국환경공단으로부터 시험자료를 구매한 후 그 결과를 판매자에게 통보해야 한다.',
  '* 단, 한국환경공단에 업체 단위로 직접 구매해야 하는 시험자료 중 ‘100톤 이상-1,000톤 미만’ 및 ‘1,000톤 이상’ 구매비용은 예상비용(부가세 및 수수료 별도)으로 구매 시 변동될 수 있음'
];
/** 비고 목록의 3번 자리에 환경공단 안내를 넣고 뒤 번호를 하나씩 민다. 이미 적혀 있으면 그대로 */
export function withKeco(notes) {
  if (notes.some(t => t.includes('한국환경공단'))) return notes;
  const no = t => +(/^(\d+)\./.exec(t) || [])[1] || 0;
  let at = notes.findIndex(t => no(t) >= 3);
  if (at < 0) at = notes.length;
  const n = Math.min(3, Math.max(0, ...notes.map(no)) + 1);
  return [
    ...notes.slice(0, at),
    n + '. ' + KECO_NOTE[0],
    KECO_NOTE[1],
    ...notes.slice(at).map(t => (no(t) ? t.replace(/^\d+/, d => String(+d + 1)) : t))
  ];
}
/** 기업 구분과 등록 구분에 맞는 정부수입인지 금액 */
export function stampFeeOf(q, size, reg) {
  const k = size === SIZE_NM.LARGE ? 'l' : size === SIZE_NM.SMALL ? 's' : 'm';
  return +(reg === 'NEW' ? q['st' + k] : q['stc' + k]) || 0;
}
/** 문서 자료(QSET·ME·FX·상품)로 신청 1건의 금액 계산. 신청서 금액은 수입인지 없이 */
export function calcDoc(ctx, m, order) {
  return calcOrder({
    product: orderProduct(m),
    prices: pricesOf(m),
    order,
    fx: ctx.FX || {},
    stampFee: stampFeeOf(ctx.QSET || {}, (ctx.ME || {}).size, order.reg),
    sizeNm: (ctx.ME || {}).size || ''
  });
}
/** 신청서(st)·카트의 값 → 계산용 신청 조건. 수입인지는 신청서 금액에 넣지 않음 (FR-87) */
export const orderOfSt = st => ({
  reg: st.reg || 'NEW',
  from: st.from ?? null,
  band: st.band,
  uses: st.uses || 1,
  cu: st.cu === 'O',
  con: st.con ?? null,
  opt: { ...st.opt, stamp: false }
});
/** 문서 자료에서 상품 찾기 */
export const productOf = (ctx, id) => ctx.products.find(p => p.id === +id);
