// 견적 금액 계산 (FR-14, FR-62, FR-63, FR-66). 화면·서버(운영) 공통 규칙 — 운영에서 Java 로 옮길 때 이 파일과 테스트를 기준으로 한다
import { BANDS } from './format';
// product: tb_product 행 + prices: {ITEM_CD: {currency_cd, price_amt}}, items: tb_price_item 행들
export function bandOk(product, prices, band) { const p = prices['T' + band]; return band <= product.max_band && !!p && p.price_amt != null; }
export function toKRW(v, cur, fx) { return v == null ? 0 : cur !== 'KRW' && fx[cur] ? Math.round(v * fx[cur]) : Number(v); }
// opt: {doc, exp, risk(기본 true)}, stampFee: 기업 구분별 금액 (null 이면 넣지 않음)
export function calcQuote({ product, prices, items, band, opt = {}, fx, stampFee = null, sizeNm = '' }) {
  const codes = ['OP', 'T' + band]; if (band >= 1 && opt.risk !== false) codes.push('RISK'); codes.push('ADM'); if (opt.doc) codes.push('DOC'); if (opt.exp) codes.push('EXP');
  const lines = codes.map(cd => {
    const it = items.find(x => x.item_cd === cd); const p = prices[cd] || { currency_cd: 'KRW', price_amt: null };
    const alpha = cd === 'EXP' && p.price_amt == null;
    return { item_cd: cd, grp: it.item_grp, name: it.item_nm + (it.band_no != null ? ' (' + BANDS[it.band_no] + ')' : ''), amt: p.price_amt, cur: p.currency_cd, alpha, krw: alpha ? 0 : toKRW(p.price_amt, p.currency_cd, fx) };
  });
  if (stampFee != null) lines.push({ item_cd: 'STAMP', grp: 3, name: '전자수입인지(행정수수료) · ' + sizeNm, amt: stampFee, cur: 'KRW', alpha: false, krw: Number(stampFee) });
  const krw = lines.reduce((s, l) => s + l.krw, 0);
  return { lines, krw, foreign: lines.some(l => l.cur !== 'KRW' && l.amt != null), alpha: lines.some(l => l.alpha) };
}
export function priceMap(priceRows, productId) { const m = {}; priceRows.filter(r => r.product_id === productId).forEach(r => { m[r.item_cd] = { currency_cd: r.currency_cd, price_amt: r.price_amt }; }); return m; }
