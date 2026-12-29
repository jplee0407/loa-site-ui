// 견적 카트·견적서·참조권 구매신청서·날인본·문의 (FR-14~29, FR-59, FR-70, FR-71)
import { rows, mutate, now } from '../store/db';
import { BizError, session, requireMember, audit, mail, yn } from './common';
import { inquiryMail, requestMail, receiptMail } from './mailText';
import { loadDocData } from './context';
import { storeFile } from './files';
import { memberWithCompany } from './company';
import { quoteValidUntil } from '@/domain/docs';
import { calcDoc, orderOfSt, orderProduct, pricesOf, formKey, FORM_CDS } from '@/domain/docs-v2';
import { bandState, orderError, orderSig, bandText, regFullNm, regNm, cuText } from '@/domain/order';
import { BANDS, short } from '@/domain/format'; // 메일 제목의 물질명은 30자까지(…), 본문은 전체 (12-20)
import { priceMap } from '@/domain/pricing';
import { availableOrder, closestOrder, sameOrder } from '@/domain/quoteChange';
import { checkInquiry } from '@/domain/inquiry';
import { nextQuoteNo, nextAppDocNo } from '@/domain/numbering'; // 번호 규칙 (rules/numbering.json)
async function product(id) {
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
    opt: { exp: !!o.exp, doc: !!o.doc, f26: !!o.f26, stamp: !!o.stamp, risk: o.risk !== false }
  };
}
// 신청 조건이 맞는지: 가격이 없는 구간은 INQUIRY_BAND(별도 문의, FR-16)
function requireOrder(prod, prices, o) {
  const bad = orderError(prod, prices, o);
  if (bad) throw new BizError(bad.msg, bad.code === 'INQUIRY' ? 'INQUIRY_BAND' : undefined);
  return availableOrder(prod, prices, o); // 고를 수 없는 선택 항목은 뺌 (금액 없음, 10톤 미만 노출평가 등)
}
/** 카트·견적 줄의 DB 칸 */
const orderCols = o => ({
  reg_cd: o.reg,
  from_band_no: o.from,
  use_cnt: o.uses,
  cu_yn: yn(o.cu),
  cu_cnt: o.con ?? null,
  opt_f26_yn: yn(o.opt.f26),
  opt_stamp_yn: yn(o.opt.stamp),
  opt_risk_yn: yn(o.opt.risk !== false)
});
/** DB 줄 → 신청 조건 */
const orderFromRow = r => ({
  reg: r.reg_cd || 'NEW',
  from: r.from_band_no ?? null,
  band: r.band_no,
  uses: r.use_cnt || 1,
  cu: r.cu_yn === 'Y',
  con: r.cu_cnt ?? null,
  opt: {
    exp: r.opt_exp_yn === 'Y',
    doc: r.opt_doc_yn === 'Y',
    f26: r.opt_f26_yn === 'Y',
    stamp: r.opt_stamp_yn !== 'N',
    risk: r.opt_risk_yn !== 'N'
  }
});
// ---- 견적 카트
// open_app_id: 이 카트 줄로 작성 중인(날인본을 올리기 전) 신청서. 있으면 [신청서 작성]이 새로 만들지 않고 그 신청서를 연다 (FR-26, 12-20)
export async function listCart() {
  const s = requireMember();
  const P = await rows('tb_product'),
    A = await rows('tb_application');
  return (await rows('tb_cart_item'))
    .filter(c => c.member_id === s.id && c.done_yn !== 'Y') // 날인본을 올려 접수되면 카트에서 빠진다 (FR-59)
    .map(c => {
      const op = openApp(A, s.id, c.cart_item_id);
      return {
        ...c,
        order: orderFromRow(c),
        open_app_id: op ? op.app_id : null,
        product: P.find(p => p.product_id === c.product_id)
      };
    })
    .filter(c => c.product);
}
/** 카트 화면용: 줄마다 금액(amount)·발급할 때 비교할 값(expect)·받아 둔 견적번호(quote_no), 견적을 낼 수 없으면 까닭(error) */
export async function loadCart() {
  const s = requireMember();
  const [items, data] = await Promise.all([listCart(), loadDocData()]);
  const quoteNos = await Promise.all(items.map(i => usableQuoteNo(s.id, i)));
  return items.map((i, at) => {
    const m = data.products.find(p => p.id === i.product_id);
    const error = m
      ? orderError(orderProduct(m), pricesOf(m), i.order)
      : { code: 'NONE', msg: '현재 판매하지 않는 물질입니다.' };
    if (error) return { ...i, error };
    const amount = calcDoc(data, m, i.order);
    return { ...i, amount, expect: orderSig(amount), quote_no: quoteNos[at] };
  });
}
/** 이 줄을 담은 뒤에 받았고 조건이 같으며 유효기간이 남은 견적서 번호. 없으면 '' (FR-16) */
async function usableQuoteNo(member_id, { product_id, order, reg_dt }) {
  const q = await latestQuote(member_id, product_id, order);
  const usable = !q.none && !q.expired && q.issue_dt >= reg_dt && quoteLine(q.snap, product_id, order);
  return usable ? q.quote_no : '';
}
/** 카트에서 새로 쓰는 신청서는 그 줄을 담은 뒤에 받은 견적서만 쓴다. 전에 받은 것은 지난 구매의 견적서 (FR-16) */
async function requireQuoteAfterAdded(member_id, { app_id, cart_item_id }, issue_dt) {
  if (app_id || !cart_item_id || openApp(await rows('tb_application'), member_id, cart_item_id)) return;
  const line = (await rows('tb_cart_item')).find(c => c.cart_item_id === cart_item_id && c.member_id === member_id);
  if (line && issue_dt < line.reg_dt)
    throw new BizError(
      '카트에 담은 뒤에 받은 견적서가 없습니다. 견적 카트에서 견적서를 먼저 받아 주세요.',
      'QUOTE_NONE'
    );
}
const openApp = (A, member_id, cart_item_id) =>
  A.filter(
    a => a.member_id === member_id && cart_item_id && a.cart_item_id === cart_item_id && a.status_cd === 'UPLOAD_WAIT'
  ).sort((x, y) => y.app_id - x.app_id)[0];
/** 같은 물질이 카트에 있거나 이미 신청(접수)했으면(톤수가 달라도) 확인을 받은 뒤에만 담음 (FR-14) */
async function requireNotDuplicated(member_id, product_id) {
  const same = x => x.member_id === member_id && x.product_id === product_id;
  const inCart = (await rows('tb_cart_item')).filter(c => same(c) && c.done_yn !== 'Y'),
    received = (await rows('tb_application')).filter(a => same(a) && a.status_cd === 'RECEIVED');
  if (!inCart.length && !received.length) return;
  const toItem = done_yn => r => ({
    reg_nm: regFullNm(r.reg_cd),
    band: bandText({ reg: r.reg_cd, from: r.from_band_no, band: r.band_no }),
    done_yn,
    reg_dt: r.reg_dt
  });
  const e = new BizError('이미 담았거나 신청한 물질입니다.', 'CART_DUP');
  e.items = [...inCart.map(toItem('N')), ...received.map(toItem('Y'))];
  throw e;
}
export async function addCart({ product_id, confirm = false, ...input }) {
  const s = requireMember();
  const p = await product(product_id);
  if (!confirm) await requireNotDuplicated(s.id, p.product_id);
  if (p.status_cd !== 'ON_SALE' || p.sale_yn !== 'Y') throw new BizError('현재 판매하지 않는 물질입니다.');
  const o = requireOrder(p, priceMap(await rows('tb_product_price'), p.product_id), orderOf(input));
  let id;
  await mutate(
    'tb_cart_item',
    (r, nextId) => {
      id = nextId();
      r.push({
        cart_item_id: id,
        member_id: s.id,
        product_id: p.product_id,
        band_no: o.band,
        opt_doc_yn: yn(o.opt.doc),
        opt_exp_yn: yn(o.opt.exp),
        done_yn: 'N',
        reg_dt: now(),
        ...orderCols(o)
      });
    },
    'cart add'
  );
  return { cart_item_id: id };
}
export async function removeCart({ cart_item_ids }) {
  const s = requireMember();
  await mutate(
    'tb_cart_item',
    r => {
      for (let i = r.length - 1; i >= 0; i--)
        if (r[i].member_id === s.id && cart_item_ids.includes(r[i].cart_item_id)) r.splice(i, 1);
    },
    'cart remove'
  );
  return { ok: true };
}
// ---- 견적서 발급: 발급 당시 값(snapshot) 저장 (NFR-09)
export async function issueQuote({ items, kind }) {
  return createQuote({ items, kind });
}
// 신청서에서 바꾼 조건으로 견적서를 다시 받음: 새 번호의 개별 견적서, 이전 견적서는 그대로 둠. 카트 줄도 같은 조건으로 (FR-24)
export async function reissueQuote({ prev_quote_no, cart_item_id, ...item }) {
  const s = requireMember();
  if (prev_quote_no) await getQuote({ quote_no: prev_quote_no }); // 본인 견적서가 아니면 여기서 멈춤
  const issued = await createQuote({ items: [item], kind: 'SINGLE', prev_no: prev_quote_no || '' });
  const o = issued.snapshot.items[0];
  if (cart_item_id)
    await mutate(
      'tb_cart_item',
      r => {
        const c = r.find(
          x => x.cart_item_id === +cart_item_id && x.member_id === s.id && x.product_id === +item.product_id
        );
        if (c)
          Object.assign(c, {
            band_no: o.band,
            opt_doc_yn: yn(o.opt.doc),
            opt_exp_yn: yn(o.opt.exp),
            ...orderCols(o)
          });
      },
      'cart requote ' + cart_item_id
    );
  return issued;
}
/** 물질마다 금액을 여기서 한 번 계산해 줄마다 저장한다(다시 볼 때 새로 계산하지 않음, NFR-09) */
async function quoteLines(data, items) {
  const PR = await rows('tb_product_price');
  const lines = [];
  for (const i of items) {
    const p = await product(i.product_id);
    if (p.status_cd !== 'ON_SALE' || p.sale_yn !== 'Y') throw new BizError('현재 판매하지 않는 물질입니다.');
    const o = requireOrder(p, priceMap(PR, p.product_id), orderOf(i));
    const m = data.products.find(x => x.id === p.product_id);
    lines.push({ mid: p.product_id, ...o, ...calcDoc(data, m, o) });
  }
  return lines;
}
/** 발급한 견적서를 나중에도 똑같이 그릴 수 있게 그때의 자료를 통째로 담는다 */
function quoteSnapshot(data, lines, kind) {
  return {
    v: data.v,
    ITEMS: data.ITEMS,
    products: data.products.filter(p => lines.some(l => l.mid === p.id)),
    QSET: data.QSET,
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
function requireSamePrice(items, lines, products) {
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
async function insertQuote(s, snap, kind) {
  const quoteId = await mutate(
    'tb_quote',
    (r, nextId) => {
      const quote_id = nextId();
      r.push({
        quote_id,
        quote_no: snap.no,
        member_id: s.id,
        kind_cd: kind === 'COMBINED' ? 'COMBINED' : 'SINGLE',
        total_krw: snap.items.reduce((sum, l) => sum + l.krw, 0),
        alpha_yn: 'N', // α 없음 (FR-63, 12-23)
        snapshot_json: JSON.stringify(snap),
        issue_dt: now()
      });
      return quote_id;
    },
    'quote ' + snap.no
  );
  await mutate(
    'tb_quote_item',
    r => {
      snap.items.forEach((it, i) =>
        r.push({
          quote_id: quoteId,
          seq: i + 1,
          product_id: it.mid,
          band_no: it.band,
          opt_doc_yn: yn(it.opt.doc),
          opt_exp_yn: yn(it.opt.exp),
          amount_krw: it.krw,
          lines_json: JSON.stringify(it.lines),
          ...orderCols(it)
        })
      );
    },
    'quote items ' + snap.no
  );
}
async function createQuote({ items, kind, prev_no = '' }) {
  const s = requireMember();
  if (!items || !items.length) throw new BizError('견적서를 발급할 물질을 선택해 주세요.');
  const data = await loadDocData();
  const lines = await quoteLines(data, items);
  requireSamePrice(items, lines, data.products);
  const snap = quoteSnapshot(data, lines, kind);
  snap.no = nextQuoteNo(
    (await rows('tb_quote')).map(q => q.quote_no),
    now()
  );
  if (prev_no) snap.prev_no = prev_no; // 신청서에서 다시 받은 견적서의 이전 번호 (FR-24)
  await insertQuote(s, snap, kind);
  await audit('CREATE', '견적서 ' + snap.no);
  return { quote_no: snap.no, snapshot: snap };
}
export async function getQuote({ quote_no }) {
  const s = session();
  const q = (await rows('tb_quote')).find(x => x.quote_no === quote_no);
  if (!q || !s || (s.type === 'MEMBER' && q.member_id !== s.id))
    throw new BizError('요청하신 견적서를 찾을 수 없습니다.');
  return { ...q, snapshot: JSON.parse(q.snapshot_json) };
}
export async function listMyQuotes() {
  const s = requireMember();
  const P = await rows('tb_product'),
    QI = await rows('tb_quote_item');
  return (await rows('tb_quote'))
    .filter(q => q.member_id === s.id)
    .sort((a, b) => b.quote_id - a.quote_id)
    .map(q => ({
      quote_id: q.quote_id,
      quote_no: q.quote_no,
      issue_dt: q.issue_dt,
      kind_cd: q.kind_cd,
      total_krw: q.total_krw,
      alpha_yn: q.alpha_yn,
      ...validInfo(q),
      ...firstItem(
        QI.filter(i => i.quote_id === q.quote_id).sort((a, b) => a.seq - b.seq),
        P
      )
    }));
}
// 견적 유효기간 (FR-29, 12-22): 발급 당시 설정(스냅숏)으로 마지막 날, 오늘이 지났으면 expired — 신청서 금액 기준 견적(latestQuote)과 같은 규칙
function validInfo(q) {
  let v;
  try {
    const sn = JSON.parse(q.snapshot_json || '{}');
    v = sn.QSET && sn.QSET.valid;
  } catch (e) {
    v = '';
  }
  const until = quoteValidUntil(q.issue_dt, v);
  return { valid_until: until, expired: now().slice(0, 10) > until };
}
const rowBand = i => bandText({ reg: i.reg_cd, from: i.from_band_no, band: i.band_no });
// 견적 이력 목록용: 첫 물질(통합 견적이면 맨 처음 물질)의 CAS·물질명·톤수, 물질 수, 전체 목록(마우스를 올리면 보임)
function firstItem(its, P) {
  const nm = i => P.find(p => p.product_id === i.product_id) || {},
    f = its[0];
  return {
    cas_no: f ? nm(f).cas_no : '',
    name: f ? nm(f).name_ko : '',
    band: f ? rowBand(f) : '',
    reg: f ? regNm(f.reg_cd) : '',
    reg_full: f ? regFullNm(f.reg_cd) : '',
    uses: f ? f.use_cnt || 1 : 1,
    cu: cuText(!!f && f.cu_yn === 'Y', f && f.cu_cnt),
    count: its.length,
    items: its.map(i => nm(i).name_ko + '(' + regFullNm(i.reg_cd) + ' ' + rowBand(i) + ')').join(', ')
  };
}
// ---- 참조권 구매신청서
// 신청서 금액 기준 견적: 그 물질·등록 구분이 같은 견적서 중 조건까지 같은 가장 최근 것, 없으면 가장 최근 것. 변경등록은 톤수까지 같아야 함. 견적유효기간이 지났으면 expired (FR-24)
async function latestQuote(member_id, product_id, o = { reg: 'NEW' }) {
  const ids = new Set(
    (await rows('tb_quote_item'))
      .filter(
        i =>
          i.product_id === +product_id &&
          (i.reg_cd || 'NEW') === o.reg &&
          (o.reg === 'NEW' || (i.band_no === o.band && (o.reg === 'ADD' || i.from_band_no === o.from)))
      )
      .map(i => i.quote_id)
  );
  const quotes = (await rows('tb_quote'))
    .filter(x => x.member_id === member_id && ids.has(x.quote_id))
    .sort((a, b) => b.quote_id - a.quote_id)
    .map(q => ({ q, snap: JSON.parse(q.snapshot_json) }));
  if (!quotes.length) return { none: true };
  const { q, snap } = quotes.find(x => quoteLine(x.snap, product_id, o)) || quotes[0];
  const until = quoteValidUntil(q.issue_dt, snap.QSET && snap.QSET.valid);
  return {
    quote_no: q.quote_no,
    issue_dt: q.issue_dt,
    valid: (snap.QSET && snap.QSET.valid) || '',
    until,
    expired: now().slice(0, 10) > until,
    snap
  };
}
// 견적서에서 신청 조건이 같은 줄. 없으면 undefined
function quoteLine(snap, product_id, o) {
  const m = snap.products.find(p => p.id === +product_id);
  if (!m) return undefined;
  const want = availableOrder(orderProduct(m), pricesOf(m), o);
  return snap.items.find(i => i.mid === +product_id && sameOrder(orderProduct(m), i, want));
}
/** 신청서의 값 → 신청 조건. 정부수입인지를 저장하지 않던 신청서(v0.80 전)는 값을 비워 두어 견적서와 비교하지 않는다 */
function applicationOrder(input) {
  const order = orderOf(input),
    stamp = (input.opt || {}).stamp;
  return { ...order, opt: { ...order.opt, stamp: stamp == null ? undefined : !!stamp } };
}
/** 저장된 신청서 → 신청 조건 */
const orderFromApp = a =>
  applicationOrder({
    reg: a.reg_cd,
    from: a.from_band_no,
    band: a.band_no,
    uses: a.use_cnt,
    cu: a.cu_cd === 'O',
    con: a.cu_cnt ?? null,
    opt: JSON.parse(a.opt_json)
  });
// 신청서의 기준 견적서와 청구 금액(정부수입인지 포함, VAT 별도) (FR-35, FR-82)
function quoteOfApp(a, quotes) {
  const q = quotes.find(x => x.quote_no === a.quote_no && x.member_id === a.member_id);
  if (!q) return { quote_no: a.quote_no || '', prev_quote_no: '', bill_krw: a.amount_krw };
  const snap = JSON.parse(q.snapshot_json),
    m = snap.products.find(p => p.id === a.product_id),
    order = orderFromApp(a),
    same = quoteLine(snap, a.product_id, order);
  // 12-24 이전에 견적서와 다른 조건으로 저장한 신청서: 신청서 금액 + 가장 비슷한 줄의 정부수입인지
  const near =
    same ||
    (m &&
      closestOrder(
        orderProduct(m),
        snap.items.filter(i => i.mid === a.product_id),
        order
      ));
  const stamp = near && near.lines.find(l => l.item_cd === 'STAMP');
  return {
    quote_no: q.quote_no,
    prev_quote_no: snap.prev_no || '',
    bill_krw: same ? same.krw : a.amount_krw + ((stamp && stamp.krw) || 0)
  };
}
function applyQuote(data, snap, pid) {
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
function quoteMeta(lq, pid, o) {
  if (lq.none) return { none: true };
  // 견적서에서 고른 조건: 신청서에서 바꾼 내용을 알려 줄 때 비교 (FR-24)
  const conds = lq.snap.items
    .filter(i => i.mid === +pid && (i.reg || 'NEW') === o.reg)
    .map(i => ({ ...orderOf(i), lines: i.lines, krw: i.krw }));
  return {
    quote_no: lq.quote_no,
    issue_dt: lq.issue_dt,
    valid: lq.valid,
    until: lq.until,
    expired: lq.expired,
    conds
  };
}
function requireValidQuote(lq) {
  if (lq.none)
    throw new BizError('이 물질의 견적서가 없습니다. 견적 카트에서 견적서를 먼저 발급받아 주세요.', 'QUOTE_NONE');
  if (lq.expired)
    throw new BizError(
      '견적유효기간(' + lq.until + '까지)이 지났습니다. 견적 카트에서 견적서를 다시 발급받아 주세요.',
      'QUOTE_EXPIRED'
    );
}
// 신청서 화면용 자료: 최신 관리자 설정 + 기준 견적 금액
export async function loadApplicationData({ product_id, ...input }) {
  const s = requireMember();
  const data = await loadDocData();
  const o = applicationOrder(input),
    lq = await latestQuote(s.id, product_id, o);
  return {
    data: lq.none || lq.expired ? data : applyQuote(data, lq.snap, product_id),
    quote: quoteMeta(lq, product_id, o)
  };
}
export async function saveApplication(input) {
  const s = requireMember();
  const p = await product(input.product_id);
  if (input.con == null && !['O', 'X'].includes(input.cu))
    throw new BizError('소비자 용도(있음/없음)를 선택해 주세요.');
  const want = orderOf({ ...input, cu: input.cu === 'O' });
  const party = want.reg !== 'NEW' && input.party === 'PARTY' ? 'PARTY' : 'NONPARTY'; // 구매자 구분은 변경등록에만 (FR-87)
  const b = input.buyer || {};
  if (['co', 'addr', 'ceo', 'date'].some(k => !String(b[k] || '').trim()))
    throw new BizError('구매자 정보(업체명·주소·대표이사·계약일)를 모두 입력해 주세요.');
  const lq = await latestQuote(s.id, p.product_id, want);
  requireValidQuote(lq);
  await requireQuoteAfterAdded(s.id, input, lq.issue_dt);
  const data = applyQuote(await loadDocData(), lq.snap, p.product_id);
  const m = data.products.find(x => x.id === p.product_id);
  const o = requireOrder(orderProduct(m), pricesOf(m), want);
  const opt = {
    doc: o.opt.doc,
    exp: o.opt.exp,
    f26: o.opt.f26,
    risk: o.band >= 1 && (input.opt || {}).risk !== false,
    stamp: o.opt.stamp
  };
  const quoted = quoteLine(lq.snap, p.product_id, o);
  if (!quoted) throw new BizError('견적서와 신청 조건이 다릅니다. 견적서를 다시 받은 뒤 저장해 주세요.', 'QUOTE_DIFF');
  // 금액 규칙이 바뀐 뒤에도 발급한 견적서의 금액을 그대로 쓴다. 수입인지는 신청서 금액에 넣지 않음
  const amt = quoted.lines
    ? quoted.lines.reduce((sum, l) => sum + (l.item_cd === 'STAMP' ? 0 : l.krw || 0), 0)
    : calcDoc(data, m, orderOfSt({ ...o, cu: o.cu ? 'O' : 'X', opt })).krw;
  const fc = FORM_CDS[formKey(p.kcia_yn === 'Y', o.reg)];
  const ver = data.forms.find(f => f.form_cd === fc).version_no;
  let id = input.app_id,
    from = null;
  await mutate(
    'tb_application',
    (r, nextId) => {
      let x = id && r.find(a => a.app_id === +id && a.member_id === s.id);
      if (x && x.status_cd === 'RECEIVED')
        throw new BizError('접수된 신청서는 수정할 수 없습니다. 접수를 취소한 뒤 다시 작성해 주세요.');
      // 취소한 신청을 다시 작성하면 새 구매건으로 저장하고, 예전 건은 '취소'로 남긴다 (FR-28, 12-20)
      let cart = input.cart_item_id || null;
      if (x && x.status_cd === 'CANCELED') {
        from = x.app_id;
        cart = x.cart_item_id || cart;
        x = null;
      }
      // 카트에서 작성할 때 그 카트 줄로 작성 중인 신청서가 있으면 새로 만들지 않고 이어서 저장 (FR-26, 12-20)
      if (!x && !from && cart) x = openApp(r, s.id, cart) || null;
      if (!x) {
        id = nextId();
        x = { app_id: id, member_id: s.id, product_id: p.product_id, cart_item_id: cart, reg_dt: now() };
        r.push(x);
      } else id = x.app_id;
      Object.assign(x, {
        quote_no: lq.quote_no,
        form_cd: fc,
        form_version_no: ver,
        band_no: o.band,
        opt_json: JSON.stringify(opt),
        cu_cd: o.cu ? 'O' : 'X',
        cu_cnt: o.con,
        buyer_json: JSON.stringify(b),
        amount_krw: amt,
        status_cd: 'UPLOAD_WAIT',
        owner_admin_id: p.owner_admin_id,
        upd_dt: now(),
        cancel_dt: null,
        reg_cd: o.reg,
        from_band_no: o.from,
        use_cnt: o.uses,
        buyer_type_cd: party
      });
    },
    'application save'
  );
  await audit('CREATE', '신청서 저장 ' + id + (from ? ' (취소 건 ' + from + ' 다시 작성)' : ''));
  return { app_id: id, from_app_id: from };
}
/** 신청서에 적히는 값. 발급한 문서의 st로 남는다 */
const printedValues = a => ({
  reg: a.reg_cd || 'NEW',
  from: a.from_band_no ?? null,
  band: a.band_no,
  uses: a.use_cnt || 1,
  ...(a.cu_cnt == null ? {} : { con: a.cu_cnt }), // 예전 신청서는 없던 값이라 있을 때만 적는다
  cu: a.cu_cd,
  opt: JSON.parse(a.opt_json),
  party: a.buyer_type_cd || 'NONPARTY',
  b: JSON.parse(a.buyer_json)
});
/** 마지막으로 받은 PDF가 지금 저장된 신청서와 다른지 (FR-27) */
function isOldPdf(a, doc) {
  const printed = JSON.parse(doc.snapshot_json);
  const amount = calcDoc(printed, printed.products[0], orderOfSt(printed.st)).krw;
  return JSON.stringify(printed.st) !== JSON.stringify(printedValues(a)) || amount !== a.amount_krw;
}
export async function issueApplicationDoc({ app_id }) {
  const s = session();
  const a = (await rows('tb_application')).find(x => x.app_id === +app_id);
  if (!a || !s || (s.type === 'MEMBER' && a.member_id !== s.id))
    throw new BizError('요청하신 신청서를 찾을 수 없습니다.');
  if (a.status_cd === 'CANCELED')
    throw new BizError('취소된 신청입니다. 신청서를 다시 작성해 저장한 뒤 내려받아 주세요.');
  const order = orderFromApp(a);
  const lq = await latestQuote(a.member_id, a.product_id, order);
  requireValidQuote(lq); // PDF를 받을 때도 유효기간 확인
  if (!quoteLine(lq.snap, a.product_id, order))
    throw new BizError('견적서와 신청 조건이 다릅니다. 견적서를 다시 받고 저장한 뒤 내려받아 주세요.', 'QUOTE_DIFF');
  const data = applyQuote(await loadDocData({ member_id: a.member_id }), lq.snap, a.product_id);
  const m = data.products.find(x => x.id === a.product_id);
  // 문서번호 A-처음 발급일-그날 순번(3자리)-v버전 (FR-25). 같은 신청 건은 앞부분 유지, 내용이 바뀐 뒤 받을 때만 v+1
  const AD = await rows('tb_application_doc');
  const prev = AD.filter(d => d.app_id === a.app_id).sort((x, y) => y.version_no - x.version_no)[0];
  const { doc_no: no, version_no: ver } = nextAppDocNo(
    AD.map(d => d.doc_no),
    prev || null,
    now()
  );
  const st = printedValues(a);
  const fk = formKey(m.kcia, st.reg);
  const snap = {
    v: data.v,
    ITEMS: data.ITEMS,
    products: [m],
    COMMONAPP: data.COMMONAPP,
    ALPHA: data.ALPHA,
    APPFORMS: { [fk]: data.APPFORMS[fk] },
    FX: data.FX,
    QSET: data.QSET,
    ME: data.ME,
    imageFiles: data.imageFiles,
    mid: m.id,
    st,
    no,
    quote_no: lq.quote_no,
    form: { form_cd: a.form_cd, version_no: a.form_version_no }
  };
  if (a.quote_no !== lq.quote_no) {
    const amt = calcDoc(data, m, orderOfSt(st)).krw;
    await mutate(
      'tb_application',
      r => {
        const x = r.find(y => y.app_id === a.app_id);
        if (x) Object.assign(x, { quote_no: lq.quote_no, amount_krw: amt, upd_dt: now() });
      },
      'application quote ' + a.app_id
    );
  } // 새 견적을 받은 뒤면 기준 견적·금액을 바꿈
  if (prev) {
    const ps = JSON.parse(prev.snapshot_json);
    const same = x => JSON.stringify({ ...x, no: '' });
    if (same(ps) === same(snap)) {
      await audit('DOWNLOAD', '신청서 ' + prev.doc_no);
      return { doc_no: prev.doc_no, snapshot: ps };
    }
  } // 내용이 같으면 같은 번호로 다시 받음
  await mutate(
    'tb_application_doc',
    r => {
      r.push({ doc_no: no, app_id: a.app_id, version_no: ver, snapshot_json: JSON.stringify(snap), issue_dt: now() });
    },
    'app doc ' + no
  );
  await audit('DOWNLOAD', '신청서 ' + no);
  return { doc_no: no, snapshot: snap };
}
export async function getApplicationDoc({ doc_no }) {
  // 관리자 또는 그 신청서의 회원만 (문서번호만 알아서는 볼 수 없음)
  const s = session();
  const d = (await rows('tb_application_doc')).find(x => x.doc_no === doc_no);
  if (!d || !s) throw new BizError('요청하신 문서를 찾을 수 없습니다.');
  if (s.type !== 'ADMIN') {
    const a = (await rows('tb_application')).find(x => x.app_id === d.app_id);
    if (!a || s.type !== 'MEMBER' || a.member_id !== s.id) throw new BizError('요청하신 문서를 찾을 수 없습니다.');
  }
  const { snapshot_json, ...rest } = d;
  return { ...rest, snapshot: JSON.parse(snapshot_json) };
}
export async function getApplication({ app_id }) {
  const s = session();
  const a = (await rows('tb_application')).find(x => x.app_id === +app_id);
  if (!a || !s || (s.type === 'MEMBER' && a.member_id !== s.id))
    throw new BizError('요청하신 신청서를 찾을 수 없습니다.');
  const docsList = (await rows('tb_application_doc'))
    .filter(d => d.app_id === a.app_id)
    .map(({ snapshot_json, ...d }) => d);
  const F = await rows('tb_file');
  const ups = (await rows('tb_application_upload'))
    .filter(u => u.app_id === a.app_id)
    .map(u => ({ ...u, file: F.find(f => f.file_id === u.file_id) }));
  const p = (await rows('tb_product')).find(x => x.product_id === a.product_id);
  const mem = await memberWithCompany(a.member_id);
  const ad = (await rows('tb_admin')).find(x => x.admin_id === a.owner_admin_id);
  return {
    ...a,
    quote: quoteOfApp(a, await rows('tb_quote')),
    opt: JSON.parse(a.opt_json),
    buyer: JSON.parse(a.buyer_json),
    product: p,
    member: mem && { member_nm: mem.member_nm, company_nm: mem.company_nm, email: mem.email, phone_no: mem.phone_no },
    owner: ad && { admin_id: ad.admin_id, admin_nm: ad.admin_nm },
    docs: docsList,
    uploads: ups
  };
}
export async function listMyApplications() {
  const s = requireMember();
  const P = await rows('tb_product'),
    U = await rows('tb_application_upload'),
    Dd = await rows('tb_application_doc'),
    Q = await rows('tb_quote');
  return (await rows('tb_application'))
    .filter(a => a.member_id === s.id)
    .sort((x, y) => y.app_id - x.app_id)
    .map(a => {
      const last = Dd.filter(d => d.app_id === a.app_id).pop();
      const up = U.filter(u => u.app_id === a.app_id && u.cancel_yn === 'N').pop();
      return {
        app_id: a.app_id,
        doc_no: last ? last.doc_no : '',
        product: P.find(p => p.product_id === a.product_id),
        band_no: a.band_no,
        band: rowBand(a),
        reg_full: regFullNm(a.reg_cd),
        uses: a.use_cnt || 1,
        cu: cuText(a.cu_cd === 'O', a.cu_cnt),
        amount_krw: a.amount_krw,
        bill_krw: quoteOfApp(a, Q).bill_krw,
        reg_dt: a.reg_dt,
        status_cd: a.status_cd,
        uploaded: !!up
      };
    });
}
/** 날인본을 올려야 할 건수: PDF를 받았는데 아직 올리지 않은 것 (FR-27) */
export async function countUploadWait() {
  return (await listMyApplications()).filter(a => a.status_cd === 'UPLOAD_WAIT' && !a.uploaded && a.doc_no).length;
}
export async function uploadSigned({ app_id, file }) {
  const s = requireMember();
  const a = (await rows('tb_application')).find(x => x.app_id === +app_id && x.member_id === s.id);
  if (!a) throw new BizError('요청하신 신청서를 찾을 수 없습니다.');
  if (a.status_cd === 'RECEIVED')
    throw new BizError('이미 접수된 신청입니다. 다시 업로드하려면 먼저 접수를 취소해 주세요.');
  if (a.status_cd === 'CANCELED')
    throw new BizError('취소된 신청입니다. 신청서를 다시 작성해 새로 내려받은 뒤 올려 주세요.');
  const last = (await rows('tb_application_doc')).filter(d => d.app_id === a.app_id).pop();
  if (!last) throw new BizError('참조권 구매신청서 PDF를 먼저 내려받아 날인해 주세요.');
  if (isOldPdf(a, last))
    throw new BizError(
      '신청서를 고친 뒤에는 PDF를 다시 내려받아 날인해 주세요. 고치기 전에 받은 PDF는 접수할 수 없습니다.'
    );
  const f = await storeFile(file, 'doc');
  let uid;
  await mutate(
    'tb_application_upload',
    (r, nextId) => {
      uid = nextId();
      r.push({
        upload_id: uid,
        app_id: a.app_id,
        doc_no: last.doc_no,
        file_id: f.file_id,
        cancel_yn: 'N',
        reg_dt: now(),
        cancel_dt: null
      });
    },
    'upload'
  );
  await mutate(
    'tb_application',
    r => {
      const x = r.find(y => y.app_id === a.app_id);
      x.status_cd = 'RECEIVED';
      x.upd_dt = now();
      x.cancel_dt = null;
    },
    'received'
  );
  if (a.cart_item_id)
    await mutate(
      'tb_cart_item',
      r => {
        const c = r.find(y => y.cart_item_id === a.cart_item_id);
        if (c) c.done_yn = 'Y';
      },
      'cart done'
    );
  await notify(a, 'UPLOAD');
  await audit('UPLOAD', '날인본 ' + last.doc_no);
  return { upload_id: uid, doc_no: last.doc_no };
}
export async function cancelApplication({ app_id }) {
  const s = requireMember();
  const a = (await rows('tb_application')).find(x => x.app_id === +app_id && x.member_id === s.id);
  if (!a || a.status_cd === 'CANCELED') throw new BizError('취소할 수 없는 상태의 신청입니다.');
  const t = now(); // 날인본 취소와 신청 취소를 같은 시각으로 (구매자 이력에서 '업로드 전 취소'와 구분하는 데 씀)
  await mutate(
    'tb_application_upload',
    r =>
      r
        .filter(u => u.app_id === a.app_id && u.cancel_yn === 'N')
        .forEach(u => {
          u.cancel_yn = 'Y';
          u.cancel_dt = t;
        }),
    'upload cancel'
  );
  await mutate(
    'tb_application',
    r => {
      const x = r.find(y => y.app_id === a.app_id);
      x.status_cd = 'CANCELED';
      x.cancel_dt = t;
      x.upd_dt = t;
    },
    'cancel'
  );
  // 날인본을 올린 뒤 취소하면 담당자에게 알림. 올리기 전(날인본 대기)에 취소하면 아직 접수 전이라 알리지 않음 (FR-28, 12-20)
  if (a.status_cd === 'RECEIVED') await notify(a, 'CANCEL');
  await audit('UPDATE', '신청 취소 ' + a.app_id + (a.status_cd === 'RECEIVED' ? '' : ' (날인본 업로드 전)'));
  return { ok: true };
}
// 업무 메일 (NFR-13, 2026-12-25): 접수·취소는 대표 메일로만, 접수하면 구매자에게도 접수 완료를 알린다. 문구는 mailText.js
const when = () => now().slice(0, 16).replace('T', ' ');
const who = m => [m.member_nm, m.phone_no, m.email].filter(Boolean).join(' · ');
const casName = p => p.name_ko + ' (CAS ' + p.cas_no + ')';
const ownerName = async id => ((await rows('tb_admin')).find(x => x.admin_id === id) || {}).admin_nm || '지정 안 됨';
async function notify(a, kind) {
  const seller = (await rows('tb_seller'))[0],
    p = (await rows('tb_product')).find(x => x.product_id === a.product_id),
    m = await memberWithCompany(a.member_id);
  const docNo = ((await rows('tb_application_doc')).filter(d => d.app_id === a.app_id).pop() || {}).doc_no || '';
  const up = kind === 'UPLOAD',
    title = up ? '날인본 접수' : '구매신청 취소',
    tail = `${short(p.name_ko)} (${p.cas_no})`,
    time = [up ? '접수 일시' : '취소 일시', when()],
    order = [
      ['등록 구분', regFullNm(a.reg_cd)],
      ['톤수', rowBand(a)]
    ];
  await mail(
    kind,
    seller.email,
    `[LOAHUB] ${title} – ${m.company_nm} / ${tail}`,
    requestMail(
      title,
      up
        ? '구매신청서 날인본이 접수되었습니다. 내용을 확인하고 고객에게 연락해 주세요.'
        : '날인본까지 접수된 구매신청을 고객이 취소했습니다.',
      [
        ['구매업체', m.company_nm],
        ['담당자', who(m)],
        ['물질', casName(p)],
        ['실무 담당자', await ownerName(a.owner_admin_id)],
        ...order,
        ['용도', `${a.use_cnt || 1}개 (소비자 용도 ${cuText(a.cu_cd === 'O', a.cu_cnt)})`],
        ['문서번호', docNo],
        time
      ],
      a.app_id
    )
  );
  if (up)
    await mail(
      'RECEIPT',
      m.email,
      '[LOAHUB] 구매신청 접수 완료 – ' + tail,
      receiptMail(m.member_nm, [['물질', casName(p)], ...order, ['문서번호', docNo], time], a.app_id)
    );
}
// ---- 문의 (FR-19, FR-20): 가격이 없는 구간의 판매문의. 어느 톤수인지는 메일 제목에 적는다 (12-24)
// 회원에게 보이는 화면·메일에는 '비판매'라는 말을 쓰지 않는다 (12-21)
export async function inquire({ product_id, band, reg = 'NEW', from_band = null, content = '' }) {
  const s = requireMember();
  const p = await product(product_id);
  const sale = p.sale_yn === 'Y',
    up = sale && reg === 'UP',
    fromBand = up && from_band != null ? +from_band : null,
    text = String(content || '').trim();
  const bad = checkInquiry({ sale, maxBand: p.max_band, band: +band, fromBand, content: text });
  if (bad) throw new BizError(bad);
  if (sale) {
    // 가격이 있는 구간은 문의 대신 견적 (그 사이 관리자가 가격을 넣은 경우)
    const prices = priceMap(await rows('tb_product_price'), p.product_id);
    if ([+band, fromBand ?? +band].every(b => bandState(p, prices, b) === 'OK'))
      throw new BizError('지금은 금액이 등록되어 있습니다. 화면을 새로고침한 뒤 견적 카트에 담아 주세요.');
  }
  const m = await memberWithCompany(s.id);
  const seller = (await rows('tb_seller'))[0];
  const mailId = await mail(
    'INQUIRY',
    seller.email,
    `[LOAHUB] 판매문의(${bandText({ reg, from: fromBand, band: +band })}) – ${m.company_nm} / ${short(p.name_ko)} (${p.cas_no})`,
    inquiryMail([
      ['구매업체', m.company_nm],
      ['담당자', who(m)],
      ['물질', casName(p)],
      ['실무 담당자', await ownerName(p.owner_admin_id)],
      ['등록 구분', sale && regFullNm(reg)],
      ['기존 등록 톤수', fromBand != null && BANDS[fromBand]],
      [fromBand != null ? '올릴 등록 톤수' : '톤수', BANDS[band]],
      ['문의 일시', when()],
      ['문의 내용', text]
    ])
  );
  await mutate(
    'tb_inquiry',
    (r, nextId) => {
      r.push({
        inquiry_id: nextId(),
        member_id: s.id,
        product_id: p.product_id,
        band_no: +band,
        reg_dt: now(),
        from_band_no: fromBand,
        content: text || null,
        mail_id: mailId
      });
    },
    'inquiry'
  );
  await audit('CREATE', '문의 ' + p.cas_no + ' ' + bandText({ reg, from: fromBand, band: +band }));
  return { ok: true };
}
// ---- 회원 문의 목록 (FR-81, 2026-12-21): 본인 문의만. 제목 = 그때 보낸 메일 제목
// 예전 문의(mail_id 없음)는 같은 회원·같은 CAS 의 문의 메일 중 시각이 가장 가까운 것(1분 이내)으로 찾는다
async function findInquiryMail(i, P, ML) {
  if (i.mail_id) return ML.find(m => m.mail_id === i.mail_id) || null;
  const p = P.find(x => x.product_id === i.product_id) || {},
    t = Date.parse(i.reg_dt);
  const c = ML.filter(
    m => m.mail_kind_cd === 'INQUIRY' && m.req_id === i.member_id && String(m.subject).includes('(' + p.cas_no + ')')
  )
    .map(m => ({ m, d: Math.abs(Date.parse(m.reg_dt) - t) }))
    .filter(x => x.d <= 60000)
    .sort((a, b) => a.d - b.d)[0];
  return c ? c.m : null;
}
export async function listMyInquiries() {
  const s = requireMember();
  const [I, P, ML] = await Promise.all(['tb_inquiry', 'tb_product', 'tb_mail_log'].map(rows));
  const mine = I.filter(i => i.member_id === s.id).sort((a, b) => b.inquiry_id - a.inquiry_id);
  return Promise.all(
    mine.map(async i => {
      const p = P.find(x => x.product_id === i.product_id) || {},
        m = await findInquiryMail(i, P, ML);
      return {
        inquiry_id: i.inquiry_id,
        reg_dt: i.reg_dt,
        cas_no: p.cas_no || '',
        name_ko: p.name_ko || '',
        band_no: i.band_no,
        subject: m ? m.subject : '판매문의 ' + (p.name_ko || '')
      };
    })
  );
}
// 회원에게 보여 줄 메일 본문 (FR-81 보안, 12-21): 관리자용 바로 가기 줄(안내 + 관리자 화면 주소)을 빼고 돌려준다.
// 운영 서버도 같은 규칙으로 걸러서 응답한다 — 관리자 화면 주소가 구매자 브라우저로 가지 않게
export function memberView(body) {
  const L = String(body || '').split('\n'),
    out = [];
  for (let k = 0; k < L.length; k++) {
    if (/관리자 로그인 필요/.test(L[k])) {
      if (k + 1 < L.length && /\/admin(\/|$)/.test(L[k + 1])) k++;
      continue;
    }
    if (/\/admin(\/|$)/.test(L[k])) continue;
    out.push(L[k]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
export async function getMyInquiryMail({ inquiry_id }) {
  const s = requireMember();
  const [I, P, ML] = await Promise.all(['tb_inquiry', 'tb_product', 'tb_mail_log'].map(rows));
  const i = I.find(x => x.inquiry_id === +inquiry_id && x.member_id === s.id);
  if (!i) throw new BizError('요청하신 문의를 찾을 수 없습니다.');
  const m = await findInquiryMail(i, P, ML);
  if (!m) throw new BizError('이 문의의 메일 기록을 찾을 수 없습니다.');
  return { reg_dt: m.reg_dt, subject: m.subject, body: memberView(m.body) };
}
