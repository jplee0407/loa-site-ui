// 물질의 실무 담당자 이력 (FR-36): 담당자마다 맡은 기간과 그 기간의 견적·문의·구매
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin } from './common';

/** 이력을 저장하기 시작한 때. 그 뒤로 담당자를 바꾸지 않은 물질은 지금 담당자가 이때부터 맡은 것으로 본다 */
const SINCE = '2026-12-29T00:00:00';

function termOf(product_id, admin_id, admins, start_dt) {
  const admin = admins.find(a => a.admin_id === admin_id) || {};
  return { product_id, admin_id, admin_nm: admin.admin_nm, dept_nm: admin.dept_nm || null, start_dt, end_dt: null };
}

/** 담당자를 바꿀 때 함께 남긴다 @param {{product: object, before: ?number, after: ?number}[]} changes */
export async function keepOwnerTerms(changes) {
  const admins = await rows('tb_admin'),
    at = now();
  await mutate(
    'tb_product_owner_hist',
    (r, nextId) => {
      const add = term => r.push({ hist_id: nextId(), ...term });
      for (const { product, before, after } of changes) {
        const own = r.filter(h => h.product_id === product.product_id);
        if (!own.length && before) add({ ...termOf(product.product_id, before, admins, SINCE), end_dt: at });
        for (const h of own) h.end_dt ??= at;
        if (after) add(termOf(product.product_id, after, admins, at));
      }
    },
    'owner history'
  );
}

async function termsOf(product_id) {
  const own = (await rows('tb_product_owner_hist')).filter(h => h.product_id === product_id);
  if (own.length) return own;
  const product = (await rows('tb_product')).find(p => p.product_id === product_id);
  if (!product || !product.owner_admin_id) return [];
  return [
    { hist_id: 'now-' + product_id, ...termOf(product_id, product.owner_admin_id, await rows('tb_admin'), SINCE) }
  ];
}

/** 견적서 하나에 같은 물질이 여러 줄이면 첫 줄의 조건과 줄 수로 한 건을 만든다 */
function quoteWorks(quotes, items, key, product_id, toRow) {
  return quotes.flatMap(q => {
    const lines = items.filter(i => i[key] === q[key] && i.product_id === product_id).sort((a, b) => a.seq - b.seq);
    if (!lines.length) return [];
    const { reg_cd, from_band_no, band_no } = lines[0];
    return [
      { work_dt: q.issue_dt, doc_no: q.quote_no, reg_cd, from_band_no, band_no, line_cnt: lines.length, ...toRow(q) }
    ];
  });
}

const WORKS = {
  async QUOTE(product_id, companyOf) {
    const [quotes, items, manual, manualItems] = await Promise.all(
      ['tb_quote', 'tb_quote_item', 'tb_manual_quote', 'tb_manual_quote_item'].map(rows)
    );
    return [
      ...quoteWorks(quotes, items, 'quote_id', product_id, q => ({
        how_cd: 'SYSTEM',
        company_nm: companyOf(q.member_id)
      })),
      ...quoteWorks(manual, manualItems, 'manual_quote_id', product_id, q => ({
        how_cd: 'MANUAL',
        company_nm: q.company_nm
      }))
    ];
  },
  async INQUIRY(product_id, companyOf) {
    return (await rows('tb_inquiry'))
      .filter(i => i.product_id === product_id)
      .map(i => ({
        work_dt: i.reg_dt,
        company_nm: companyOf(i.member_id),
        from_band_no: i.from_band_no,
        band_no: i.band_no
      }));
  },
  /** 날인본을 처음 올린 때 한 건. 나중에 취소해도 센다 */
  async ORDER(product_id) {
    const uploads = await rows('tb_application_upload');
    return (await rows('tb_application'))
      .filter(a => a.product_id === product_id)
      .flatMap(a => {
        const first = uploads.filter(u => u.app_id === a.app_id).sort((x, y) => x.upload_id - y.upload_id)[0];
        if (!first) return [];
        const { app_id, status_cd, reg_cd, from_band_no, band_no } = a;
        return [
          {
            work_dt: first.reg_dt,
            doc_no: first.doc_no,
            company_nm: JSON.parse(a.buyer_json).co,
            app_id,
            status_cd,
            reg_cd,
            from_band_no,
            band_no
          }
        ];
      });
  }
};

async function worksIn(term, kind) {
  const [members, companies] = await Promise.all(['tb_member', 'tb_company'].map(rows));
  const companyOf = id => {
    const member = members.find(m => m.member_id === id) || {};
    return (companies.find(c => c.biz_no === member.biz_no) || {}).company_nm || '';
  };
  return (await WORKS[kind](term.product_id, companyOf))
    .filter(w => w.work_dt >= term.start_dt && (!term.end_dt || w.work_dt < term.end_dt))
    .sort((a, b) => b.work_dt.localeCompare(a.work_dt));
}

export async function listOwnerHistory({ product_id }) {
  requireAdmin();
  const count = async (term, kind) => (await worksIn(term, kind)).length;
  const terms = await Promise.all(
    (await termsOf(+product_id)).map(async term => ({
      ...term,
      quote_cnt: await count(term, 'QUOTE'),
      inquiry_cnt: await count(term, 'INQUIRY'),
      order_cnt: await count(term, 'ORDER')
    }))
  );
  return terms.reverse();
}

export async function listOwnerWorks({ hist_id, kind }) {
  requireAdmin();
  const [, product_id] = /^now-(\d+)$/.exec(hist_id) || [];
  const term = product_id
    ? (await termsOf(+product_id))[0]
    : (await rows('tb_product_owner_hist')).find(h => h.hist_id === +hist_id);
  if (!term) throw new BizError('담당자 이력을 찾을 수 없습니다.', 'NOT_FOUND');
  return worksIn(term, kind);
}
