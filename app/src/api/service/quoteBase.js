// 견적서와 신청서를 만드는 공통 부분: 신청 조건 확인, 줄마다 금액 계산, 발급 당시 값(스냅숏). 회원(trade.js)과 관리자의 수기 발급(manual.js)이 함께 쓴다
import { rows, now } from '../store/db';
import { BizError, yn } from './common';
import { calcDoc } from '@/domain/docs-v2';
import { orderError, orderSig } from '@/domain/order';
import { quoteValidText } from '@/domain/quoteValid';
import { priceMap } from '@/domain/pricing';
import { availableOrder } from '@/domain/quoteChange';
export async function product(id) {
  const p = (await rows('tb_product')).find(x => x.product_id === +id && x.del_yn === 'N');
  if (!p) throw new BizError('요청하신 상품을 찾을 수 없습니다.');
  return p;
}
// 화면에서 받은 값 → 신청 조건 (FR-83). reg: NEW 후발등록 / UP 톤수 상향 / ADD 용도 추가
export function orderOf(i) {
  const o = i.opt || {},
    reg = i.reg || 'NEW',
    from = i.from ?? null,
    con = i.con == null || i.con === '' ? null : +i.con; // 소비자 용도 수. 없으면 cu(있음/없음)만 본다
  return {
    reg,
    from: reg === 'UP' && from !== null && from !== '' ? +from : null,
    band: i.band === '' || i.band == null ? NaN : +i.band,
    uses: i.uses == null || i.uses === '' ? 1 : +i.uses,
    cu: con == null ? !!i.cu : con > 0,
    con,
    use_kind: reg === 'UP' ? i.use_kind || 'SAME' : null,
    opt: { cu: o.cu !== false, exp: !!o.exp, doc: !!o.doc, f26: !!o.f26, stamp: !!o.stamp, risk: o.risk !== false }
  };
}
/** 저장된 신청 조건. 12-30 전의 자료에 없던 값(톤수 상향의 용도, 추가금액 선택)은 채우지 않고 비워 두어 비교하지 않는다 */
export function savedOrder(i) {
  const o = orderOf(i),
    cu = (i.opt || {}).cu;
  return { ...o, use_kind: i.use_kind ?? null, opt: { ...o.opt, cu: cu == null ? undefined : !!cu } };
}
// 신청 조건이 맞는지: 가격이 없는 구간은 INQUIRY_BAND(별도 문의, FR-16)
export function requireOrder(prod, prices, o) {
  const bad = orderError(prod, prices, o);
  if (bad) throw new BizError(bad.msg, bad.code === 'INQUIRY' ? 'INQUIRY_BAND' : undefined);
  return availableOrder(prod, prices, o); // 고를 수 없는 선택 항목은 뺌 (금액 없음, 10톤 미만 노출평가 등)
}
/** 새로 담거나 발급하는 조건: 소비자 용도 수가 없는 것은 12-29 전의 자료뿐이고 금액이 다르게 계산되므로 받지 않는다 */
export function requireNewOrder(prod, prices, o) {
  if (o.cu && o.con == null)
    throw new BizError('전문가/소비자 용도 수가 없는 예전 조건입니다. 물질을 다시 담아 용도 수를 입력해 주세요.');
  return requireOrder(prod, prices, o);
}
/** 물질마다 금액을 여기서 한 번 계산해 줄마다 저장한다(다시 볼 때 새로 계산하지 않음, NFR-09) */
export async function quoteLines(data, items) {
  const PR = await rows('tb_product_price');
  const lines = [];
  for (const i of items) {
    const p = await product(i.product_id);
    if (p.status_cd !== 'ON_SALE' || p.sale_yn !== 'Y') throw new BizError('현재 판매하지 않는 물질입니다.');
    const o = requireNewOrder(p, priceMap(PR, p.product_id), orderOf(i));
    const m = data.products.find(x => x.id === p.product_id);
    lines.push({ mid: p.product_id, ...o, ...calcDoc(data, m, o) });
  }
  return lines;
}
/** 발급한 견적서를 나중에도 똑같이 그릴 수 있게 그때의 자료를 통째로 담는다 */
export function quoteSnapshot(data, lines, kind) {
  const products = data.products.filter(p => lines.some(l => l.mid === p.id)),
    { valid_other, ...QSET } = data.QSET;
  return {
    v: data.v,
    ITEMS: data.ITEMS,
    products,
    QSET: {
      ...QSET,
      valid: quoteValidText(
        data.QSET,
        products.map(p => p.kcia),
        now().slice(0, 10)
      )
    },
    ME: data.ME,
    FX: data.FX,
    today: now().slice(0, 10),
    date: now().slice(0, 10),
    issued: now().slice(0, 16).replace('T', ' '),
    imageFiles: data.imageFiles,
    kind: kind === 'COMBINED' ? '통합' : '물질별',
    items: lines
  };
}
/** 화면에 보이던 금액과 비교: 관리자가 가격·수수료·수입인지를 바꿨으면 발급을 멈추고 알림 (환율 변동은 제외, FR-17) */
export function requireSamePrice(items, lines, products) {
  const changes = items.flatMap((i, k) => {
    if (!i.expect || i.expect === orderSig(lines[k])) return [];
    const { name, cas } = products.find(p => p.id === +i.product_id);
    return [{ product_id: +i.product_id, name, cas, before: i.shown_krw ?? null, after: lines[k].krw, alpha: false }];
  });
  if (!changes.length) return;
  const e = new BizError('가격이 변경되었습니다. 변경된 금액을 확인해 주세요.', 'PRICE_CHANGED');
  e.changes = changes;
  throw e;
}
/** 신청서 자료에 견적 당시 값을 넣는다 (FR-24) */
export function applyQuote(data, snap, pid) {
  // 견적 당시 단가·수입인지·기업 구분·환율로 바꿔 넣음 (양식·문구는 최신)
  const sp = snap.products.find(p => p.id === +pid);
  if (!sp) return data;
  return {
    ...data,
    products: data.products.map(p =>
      p.id === +pid ? { ...p, price: sp.price, carc: !!sp.carc, simple: !!sp.simple } : p
    ),
    QSET: { ...data.QSET, sts: snap.QSET.sts, stm: snap.QSET.stm, stl: snap.QSET.stl },
    ME: { ...data.ME, size: snap.ME.size },
    FX: snap.FX
  };
}
/** 카트·견적 줄의 DB 칸 */
export const orderCols = o => ({
  reg_cd: o.reg,
  use_kind_cd: o.use_kind ?? null,
  from_band_no: o.from,
  use_cnt: o.uses,
  cu_yn: yn(o.cu),
  cu_cnt: o.con ?? null,
  opt_cu_yn: o.opt.cu == null ? null : yn(o.opt.cu),
  opt_f26_yn: yn(o.opt.f26),
  opt_stamp_yn: yn(o.opt.stamp),
  opt_risk_yn: yn(o.opt.risk !== false)
});
/** DB 줄 → 신청 조건 */
export const orderFromRow = r => ({
  reg: r.reg_cd || 'NEW',
  use_kind: r.use_kind_cd ?? null,
  from: r.from_band_no ?? null,
  band: r.band_no,
  uses: r.use_cnt || 1,
  cu: r.cu_yn === 'Y',
  con: r.cu_cnt ?? null,
  opt: {
    exp: r.opt_exp_yn === 'Y',
    cu: r.opt_cu_yn ? r.opt_cu_yn === 'Y' : undefined,
    doc: r.opt_doc_yn === 'Y',
    f26: r.opt_f26_yn === 'Y',
    stamp: r.opt_stamp_yn !== 'N',
    risk: r.opt_risk_yn !== 'N'
  }
});
