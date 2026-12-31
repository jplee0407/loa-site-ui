// 견적서 양식 관리의 미리보기(FR-64): 저장하기 전의 설정으로 예시 견적서를 만든다. 발급하지 않으므로 번호와 이력이 없다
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
/** 예시로 쓸 톤수: 노출평가까지 나오도록 10톤 이상을 먼저 고른다. 팔 수 있는 톤수가 없으면 null */
const sampleBand = m => [1, 2, 3, 0].find(b => b <= m.max && priceAt(m, b)) ?? null;
const canShow = m => m.sale && m.status === '판매중' && sampleBand(m) !== null;

/** 예시 물질: 통합은 화산협과 비화산협을 하나씩, 물질별은 하나 @param {any[]} products @param {boolean} combined */
export function sampleProducts(products, combined) {
  const list = products.filter(canShow),
    pair = [list.find(m => m.kcia), list.find(m => !m.kcia)].filter(Boolean);
  if (!combined) return list.slice(0, 1);
  return pair.length === 2 ? pair : list.slice(0, 2);
}
/** @param {any} data 문서 자료 @param {any} qset 입력 중인 설정 @param {boolean} combined @returns {any} 견적서 자료. 예시로 쓸 물질이 없으면 null */
export function sampleQuote(data, qset, combined) {
  // 비고에는 이 화면에서 정하는 공통 비고만 보여 준다: 물질별 문구, 환경공단 안내, 환율 줄은 뺀다 (12-31)
  const products = sampleProducts(data.products, combined).map(m => ({
    ...m,
    memo: '',
    memo_chg: '',
    memo_mode: 'INHERIT',
    memo_chg_mode: 'INHERIT',
    keco_note: ''
  }));
  if (!products.length) return null;
  const today = localYmd(new Date()),
    ctx = { ...data, QSET: { ...data.QSET, ...qset }, ME: SAMPLE_BUYER };
  const items = products.map(m => {
    /** @type {import('./order').Order} */
    const wanted = { reg: 'NEW', from: null, band: sampleBand(m), uses: 1, con: 0, cu: false, use_kind: null };
    const opt = { exp: true, doc: true, f26: true, stamp: true, risk: true, cu: true };
    const order = availableOrder(orderProduct(m), pricesOf(m), { ...wanted, opt });
    return { mid: m.id, ...order, ...calcDoc(ctx, m, order), foreign: false };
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
