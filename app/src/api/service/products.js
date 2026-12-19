// 상품 검색·상세 (FR-01~07, FR-14) — 판매중지 상품은 검색에서 제외
import { rows } from '../store/db';
import { session, BizError } from './common';
import { priceMap, bandOk, calcQuote } from '@/domain/pricing';
import { SIZE_NM } from '@/domain/format';
export const FX = { EUR: 1450, USD: 1350, source: '한국수출입은행 매매기준율(테스트용 고정값)' }; // 환율 API 연동은 테스트 범위 밖
export async function searchProducts({ q }) {
  const list = (await rows('tb_product')).filter(p => p.status_cd === 'ON_SALE' && p.del_yn === 'N');
  const parts = String(q || '').split(';').map(s => s.trim().toLowerCase()).filter(Boolean).slice(0, 5);
  if (!parts.length) return [];
  return list.filter(p => parts.some(k => p.cas_no === k || p.name_ko.toLowerCase().includes(k) || (p.name_en || '').toLowerCase().includes(k)))
    .map(p => ({ product_id: p.product_id, name_ko: p.name_ko, name_en: p.name_en, cas_no: p.cas_no, ke_no: p.ke_no, max_band: p.max_band, sale_yn: p.sale_yn }));
}
// 상세: 회원만 금액 (비회원은 FR-04 로 막힘)
export async function getProductDetail({ product_id }) {
  const s = session(); const p = (await rows('tb_product')).find(x => x.product_id === +product_id);
  if (!p) return null;
  const base = { product_id: p.product_id, name_ko: p.name_ko, name_en: p.name_en, cas_no: p.cas_no, ke_no: p.ke_no, max_band: p.max_band, sale_yn: p.sale_yn, kcia_yn: p.kcia_yn };
  if (!s || s.type !== 'MEMBER') return { ...base, locked: true };
  if (p.sale_yn !== 'Y') return base;
  const prices = priceMap(await rows('tb_product_price'), p.product_id), items = await rows('tb_price_item');
  const bands = [0, 1, 2, 3].filter(b => b <= p.max_band).map(b => ({ band: b, ok: bandOk(p, prices, b), price: prices['T' + b] || null }));
  const hide = (await rows('tb_product_app_text')).find(r => r.product_id === p.product_id && r.field_cd === 'HIDE_ITEMS');
  return { ...base, prices, items, bands, fx: FX, hide_items: hide && hide.content_json ? JSON.parse(hide.content_json) : [] };
}
export async function previewAmount({ product_id, band, opt }) { // 금액은 회원만 (FR-04)
  const s = session(); if (!s || s.type !== 'MEMBER') throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  const p = (await rows('tb_product')).find(x => x.product_id === +product_id && x.del_yn === 'N' && x.sale_yn === 'Y'); if (!p) throw new BizError('현재 판매하지 않는 물질입니다.');
  const prices = priceMap(await rows('tb_product_price'), p.product_id), items = await rows('tb_price_item');
  let fee = null, sizeNm = '';
  if (s && s.type === 'MEMBER') { const m = (await rows('tb_member')).find(x => x.member_id === s.id); const f = (await rows('tb_stamp_fee')).find(x => x.company_size_cd === m.company_size_cd); fee = f ? f.fee_amt : null; sizeNm = SIZE_NM[m.company_size_cd]; }
  return calcQuote({ product: p, prices, items, band, opt, fx: FX, stampFee: fee, sizeNm });
}
