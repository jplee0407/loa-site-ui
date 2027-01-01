// 수기 발급의 고객사와 고객사별 견적 카트 (FR-91, SCR-A-18). 모든 관리자가 함께 쓴다. 서버는 manual 폴더가 같은 일을 한다
import { rows, mutate, now } from '../store/db';
import { BizError, audit, requireAdmin, yn } from './common';
import { loadDocData } from './context';
import { orderCols, orderFromRow, orderOf, product, requireNewOrder } from './quoteBase';
import { mockMe } from '@/domain/docs';
import { calcDoc, orderProduct, pricesOf } from '@/domain/docs-v2';
import { companyError, feeSizeOf } from '@/domain/manualQuote';
import { orderError, orderSig } from '@/domain/order';
import { priceMap } from '@/domain/pricing';
import { availableOrder } from '@/domain/quoteChange';

const MAX_ITEMS = 200;

/** 견적서와 금액 계산이 쓰는 구매자 모양 */
export const buyerOf = c =>
  mockMe({
    company_size_cd: feeSizeOf(c.size),
    member_nm: c.name,
    company_nm: c.company,
    ceo_nm: c.ceo,
    biz_no: c.bizno,
    addr1: c.addr,
    phone_no: c.phone,
    email: c.email
  });

const rowOf = (c, cart) => ({
  customer_id: c.customer_id,
  company_nm: c.company_nm,
  company_size_cd: c.company_size_cd,
  upd_dt: c.upd_dt,
  admin_nm: c.admin_nm,
  cart_cnt: cart.filter(i => i.customer_id === c.customer_id).length,
  company: JSON.parse(c.info_json)
});

export async function listManualCustomers() {
  requireAdmin();
  const cart = await rows('tb_manual_cart_item');
  return (await rows('tb_manual_customer'))
    .toSorted((a, b) => b.upd_dt.localeCompare(a.upd_dt) || b.customer_id - a.customer_id)
    .map(c => rowOf(c, cart));
}

/** 견적서에 들어갈 고객사 정보 */
export async function customerCompany(customer_id) {
  if (!customer_id) throw new BizError('고객사를 먼저 선택해 주세요.');
  const c = (await rows('tb_manual_customer')).find(x => x.customer_id === +customer_id);
  if (!c) throw new BizError('요청하신 고객사를 찾을 수 없습니다.');
  return JSON.parse(c.info_json);
}

/** customer_id가 없으면 새로 만든다. 기업 구분이 바뀌면 금액이 달라지므로 카트에 이어 둔 견적서를 떼어 낸다 */
export async function saveManualCustomer({ customer_id, company }) {
  const me = requireAdmin(),
    bad = companyError(company || {});
  if (bad) throw new BizError(bad);
  const info = Object.fromEntries(
    ['size', 'company', 'ceo', 'bizno', 'addr', 'name', 'phone', 'email'].map(k => [k, String(company[k] ?? '').trim()])
  );
  let saved,
    sizeChanged = false;
  await mutate(
    'tb_manual_customer',
    (r, nextId) => {
      const dt = now();
      saved = r.find(c => c.customer_id === +customer_id);
      if (customer_id && !saved) throw new BizError('요청하신 고객사를 찾을 수 없습니다.');
      if (!saved) {
        saved = { customer_id: nextId(), reg_dt: dt };
        r.push(saved);
      }
      sizeChanged = !!customer_id && saved.company_size_cd !== info.size;
      Object.assign(saved, {
        company_nm: info.company,
        company_size_cd: info.size,
        info_json: JSON.stringify(info),
        upd_dt: dt,
        admin_id: me.id,
        admin_nm: me.name
      });
      saved = { ...saved };
    },
    'manual customer'
  );
  if (sizeChanged) await linkQuote(saved.customer_id, null, null);
  await audit(customer_id ? 'UPDATE' : 'CREATE', '수기 고객사 ' + saved.customer_id);
  return rowOf(saved, await rows('tb_manual_cart_item'));
}

/** 카트 줄에 발급한 견적서를 이어 둔다. ids가 null이면 그 고객사의 모든 줄 */
export const linkQuote = (customer_id, ids, manual_quote_id) =>
  mutate(
    'tb_manual_cart_item',
    r =>
      r
        .filter(i => i.customer_id === +customer_id && (!ids || ids.includes(i.cart_item_id)))
        .forEach(i => (i.manual_quote_id = manual_quote_id)),
    'manual cart quote'
  );

/** 그 줄로 발급했고 유효기간이 남은 견적서 */
function quoteOf(item, quotes, applications) {
  const quote = quotes.find(q => q.manual_quote_id === item.manual_quote_id);
  if (!quote || now().slice(0, 10) > quote.valid_until) return { quote_no: null, has_application: false };
  return {
    quote_no: quote.quote_no,
    has_application: applications.some(a => a.manual_quote_id === quote.manual_quote_id)
  };
}

export async function listManualCart({ customer_id }) {
  requireAdmin();
  const company = await customerCompany(customer_id),
    data = { ...(await loadDocData()), ME: buyerOf(company) };
  const [items, products, quotes, applications] = await Promise.all(
    ['tb_manual_cart_item', 'tb_product', 'tb_manual_quote', 'tb_manual_application'].map(rows)
  );
  return items
    .filter(i => i.customer_id === +customer_id)
    .map(item => {
      const { product_id, name_ko, cas_no } = products.find(p => p.product_id === item.product_id),
        m = data.products.find(p => p.id === product_id && p.sale && p.status === '판매중'),
        order = orderFromRow(item);
      const row = {
        cart_item_id: item.cart_item_id,
        product_id,
        product: { product_id, name_ko, cas_no },
        reg_dt: item.reg_dt,
        admin_nm: item.admin_nm,
        order,
        ...quoteOf(item, quotes, applications)
      };
      const error = m
        ? orderError(orderProduct(m), pricesOf(m), order)
        : { code: 'BAD', msg: '현재 판매하지 않는 물질입니다.' };
      if (error) return { ...row, error };
      const available = availableOrder(orderProduct(m), pricesOf(m), order),
        amount = calcDoc(data, m, available);
      return { ...row, order: available, amount, expect: orderSig(amount) };
    });
}

export async function addManualCart({ customer_id, product_id, ...input }) {
  const me = requireAdmin();
  await customerCompany(customer_id);
  const p = await product(product_id);
  if (p.status_cd !== 'ON_SALE' || p.sale_yn !== 'Y') throw new BizError('현재 판매하지 않는 물질입니다.');
  const o = requireNewOrder(p, priceMap(await rows('tb_product_price'), p.product_id), orderOf(input));
  const cart_item_id = await mutate(
    'tb_manual_cart_item',
    (r, nextId) => {
      if (r.filter(i => i.customer_id === +customer_id).length >= MAX_ITEMS)
        throw new BizError(
          `견적 카트에는 물질을 ${MAX_ITEMS}개까지 담을 수 있습니다. 필요 없는 물질을 지운 뒤 담아 주세요.`
        );
      const id = nextId();
      r.push({
        cart_item_id: id,
        customer_id: +customer_id,
        product_id: p.product_id,
        band_no: o.band,
        opt_doc_yn: yn(o.opt.doc),
        opt_exp_yn: yn(o.opt.exp),
        ...orderCols(o),
        manual_quote_id: null,
        reg_dt: now(),
        admin_id: me.id,
        admin_nm: me.name
      });
      return id;
    },
    'manual cart add'
  );
  return { cart_item_id };
}

export async function removeManualCart({ customer_id, cart_item_ids }) {
  requireAdmin();
  await mutate(
    'tb_manual_cart_item',
    r => {
      for (let i = r.length - 1; i >= 0; i--)
        if (r[i].customer_id === +customer_id && cart_item_ids.includes(r[i].cart_item_id)) r.splice(i, 1);
    },
    'manual cart remove'
  );
  return { ok: true };
}
