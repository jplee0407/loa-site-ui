// 상품 검색·상세 (FR-01~07, FR-14) — 판매중지 상품은 검색에서 제외
import { rows } from '../store/db';
import { session, BizError } from './common';
import { priceMap, toKRW } from '@/domain/pricing';
import { bandState, calcOrder, orderError, orderSig, optAvail, expItem } from '@/domain/order';
import { orderOf } from './quoteBase';
import { memberWithCompany } from './company';
import { SIZE_NM } from '@/domain/format';
import { matchSearch, searchPage } from '@/domain/search';
import { loadFx } from './fx'; // 저장된 최신 환율 (FR-75)
export async function searchProducts({ q, ...query }) {
  const list = (await rows('tb_product')).filter(p => p.status_cd === 'ON_SALE' && p.del_yn === 'N');
  const pub = list.map(p => ({
    product_id: p.product_id,
    name_ko: p.name_ko,
    name_en: p.name_en,
    cas_no: p.cas_no,
    ke_no: p.ke_no,
    max_band: p.max_band,
    sale_yn: p.sale_yn,
    ...(p.sale_yn === 'Y' ? { simple_yn: p.simple_yn, noncarc_yn: p.noncarc_yn, carc_yn: p.carc_yn } : {}) // 판매물질만 (FR-02)
  }));
  return searchPage(matchSearch(pub, q), query); // 한 페이지만. 검색어 순서대로, 결과 없는 검색어는 { term, not_found: true } (domain/search.js)
}
// 상세: 회원만 금액 (비회원은 FR-04 로 막힘)
export async function getProductDetail({ product_id }) {
  const s = session();
  const p = (await rows('tb_product')).find(x => x.product_id === +product_id);
  if (!p) return null;
  const base = {
    product_id: p.product_id,
    name_ko: p.name_ko,
    name_en: p.name_en,
    cas_no: p.cas_no,
    ke_no: p.ke_no,
    max_band: p.max_band,
    sale_yn: p.sale_yn,
    kcia_yn: p.kcia_yn
  };
  if (!s || s.type !== 'MEMBER') return { ...base, locked: true };
  if (p.sale_yn !== 'Y' || p.status_cd !== 'ON_SALE') return base;
  return { ...base, ...(await saleConditions(p)) };
}
/** 고를 수 있는 톤수구간과 금액 규칙에 쓰는 값. 관리자의 수기 발급(manual.js)도 쓴다 */
export async function saleConditions(p) {
  const prices = priceMap(await rows('tb_product_price'), p.product_id);
  // state: OK 견적 / INQUIRY 가격이 없어 별도 문의 (FR-16). test_krw = 시험자료 + 정부생산자료 가격(원화), 톤수 상향에서 보여 줌. new_krw = 운영비용까지 더한 협의체 참조권, 후발등록에서 보여 줌 (FR-14)
  const fx = await loadFx();
  const wonOf = cd => {
    const price = prices[cd];
    return price && price.price_amt != null ? toKRW(price.price_amt, price.currency_cd, fx) : 0;
  };
  const bands = [0, 1, 2, 3]
    .map(b => {
      const state = bandState(p, prices, b),
        test = state === 'OK' ? wonOf('T' + b) + wonOf('G' + b) : null;
      return { band: b, state, test_krw: test, new_krw: test == null ? null : test + wonOf('OP') };
    })
    .filter(b => b.state !== 'OFF');
  return { noncarc_yn: p.noncarc_yn, carc_yn: p.carc_yn, simple_yn: p.simple_yn, bands };
}
// 고른 조건의 금액 (FR-84). 항목별 가격표는 보내지 않고 계산 결과만 보낸다
export async function previewAmount({ product_id, ...input }) {
  // 금액은 회원만 (FR-04)
  const s = session();
  if (!s || s.type !== 'MEMBER') throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  return amountFor(product_id, input, async () => (await memberWithCompany(s.id)).company_size_cd);
}
/** @param {() => Promise<string> | string} sizeOf 정부수입인지를 정하는 기업 구분 */
export async function amountFor(product_id, input, sizeOf) {
  const p = (await rows('tb_product')).find(
    x => x.product_id === +product_id && x.del_yn === 'N' && x.status_cd === 'ON_SALE' && x.sale_yn === 'Y'
  );
  if (!p) throw new BizError('현재 판매하지 않는 물질입니다.');
  const prices = priceMap(await rows('tb_product_price'), p.product_id),
    order = orderOf(input),
    bad = orderError(p, prices, order);
  if (bad) return { error: bad };
  const size = await sizeOf();
  const f = (await rows('tb_stamp_fee')).find(x => x.company_size_cd === size);
  const base = {
    product: p,
    prices,
    fx: await loadFx(),
    stampFee: f ? (order.reg === 'NEW' ? f.fee_amt : f.chg_fee_amt) : null,
    sizeNm: SIZE_NM[size]
  };
  // 선택 항목을 모두 골랐을 때의 줄: 고르기 전에도 항목 옆에 금액을 보여 준다 (FR-14)
  const all = calcOrder({ ...base, order: { ...order, opt: { exp: true, doc: true, f26: true, stamp: true } } });
  const optPrice = cd => {
    const l = all.lines.find(x => x.item_cd === cd);
    return { unit: l.unit, cnt: l.cnt, krw: l.krw, cu: null };
  };
  const amount = calcOrder({ ...base, order });
  return {
    ...amount,
    expect: orderSig(amount), // 발급할 때 함께 보내, 그 사이 가격이 바뀌었는지 비교한다
    opt_price: {
      exp: optPrice('EXP'),
      cu: optPrice('CU'),
      doc: optPrice('DOC'),
      f26: optPrice('F26'),
      stamp: optPrice('STAMP')
    },
    all_lines: all.lines, // 선택 항목을 모두 골랐을 때의 줄: 고르지 않은 항목을 회색으로 보여 준다
    avail: optAvail(p, prices, order), // 고를 수 있는 선택 항목
    exp_kind: String(expItem(p, order) || '').startsWith('REEXP') ? 'RE' : 'NEW'
  };
}
