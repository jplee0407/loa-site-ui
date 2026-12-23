// 상품 검색·상세 (FR-01~07, FR-14) — 판매중지 상품은 검색에서 제외
import { rows } from '../store/db';
import { session, BizError } from './common';
import { priceMap, bandOk, calcQuote, INQUIRY_BAND } from '@/domain/pricing';
import { SIZE_NM } from '@/domain/format';
import { matchSearch } from '@/domain/search';
import { loadFx } from './fx'; // 저장된 최신 환율 (FR-75)
export async function searchProducts({ q }) {
  const list = (await rows('tb_product')).filter(p => p.status_cd === 'ON_SALE' && p.del_yn === 'N');
  const pub = list.map(p => ({
    product_id: p.product_id,
    name_ko: p.name_ko,
    name_en: p.name_en,
    cas_no: p.cas_no,
    ke_no: p.ke_no,
    max_band: p.max_band,
    sale_yn: p.sale_yn
  }));
  return matchSearch(pub, q); // 검색어 순서대로, 결과 없는 검색어는 { term, not_found: true } (domain/search.js)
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
  if (p.sale_yn !== 'Y') return base;
  const prices = priceMap(await rows('tb_product_price'), p.product_id),
    items = await rows('tb_price_item');
  const bands = [0, 1, 2, 3]
    .filter(b => b <= p.max_band)
    .map(b =>
      b >= INQUIRY_BAND
        ? { band: b, ok: true, inquiry: true, price: null } // 1,000톤 이상: 금액 없이 별도 문의 (12-23)
        : { band: b, ok: bandOk(p, prices, b), price: prices['T' + b] || null }
    );
  if (prices['T' + INQUIRY_BAND]) delete prices['T' + INQUIRY_BAND]; // 관리자가 넣어 둔 금액이 있어도 구매자에게 보내지 않음
  const hide = (await rows('tb_product_app_text')).find(
    r => r.product_id === p.product_id && r.field_cd === 'HIDE_ITEMS'
  );
  return {
    ...base,
    prices,
    items,
    bands,
    fx: await loadFx(),
    hide_items: hide && hide.content_json ? JSON.parse(hide.content_json) : []
  };
}
export async function previewAmount({ product_id, band, opt }) {
  // 금액은 회원만 (FR-04)
  const s = session();
  if (!s || s.type !== 'MEMBER') throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  const p = (await rows('tb_product')).find(x => x.product_id === +product_id && x.del_yn === 'N' && x.sale_yn === 'Y');
  if (!p) throw new BizError('현재 판매하지 않는 물질입니다.');
  if (+band >= INQUIRY_BAND) throw new BizError('1,000톤 이상은 별도 문의로 진행합니다.', 'INQUIRY_BAND');
  const prices = priceMap(await rows('tb_product_price'), p.product_id),
    items = await rows('tb_price_item');
  let fee = null,
    sizeNm = '';
  if (s && s.type === 'MEMBER') {
    const m = (await rows('tb_member')).find(x => x.member_id === s.id);
    const f = (await rows('tb_stamp_fee')).find(x => x.company_size_cd === m.company_size_cd);
    fee = f ? f.fee_amt : null;
    sizeNm = SIZE_NM[m.company_size_cd];
  }
  return calcQuote({ product: p, prices, items, band, opt, fx: await loadFx(), stampFee: fee, sizeNm });
}
