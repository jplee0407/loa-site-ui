// 견적 수기 발급 (FR-91, SCR-A-18). 테스트 사이트용이며 서버는 manual 폴더가 같은 일을 한다
// 상품 가격만 읽고, 회원·견적 이력·구매요청·정산에는 아무것도 남기지 않는다
import { rows, mutate, now } from '../store/db';
import { BizError, audit, requireAdmin } from './common';
import { loadDocData } from './context';
import { amountFor, saleConditions } from './products';
import { applyQuote, product, quoteLines, quoteSnapshot, requireSamePrice, savedOrder } from './quoteBase';
import { mockMe, quoteValidUntil } from '@/domain/docs';
import { FORM_CDS, formKey } from '@/domain/docs-v2';
import { companyError, feeSizeOf } from '@/domain/manualQuote';
import { nextManualNo } from '@/domain/numbering';

const MAX_ITEMS = 20;

export async function getManualProduct({ product_id }) {
  requireAdmin();
  const p = await product(product_id);
  if (p.status_cd !== 'ON_SALE' || p.sale_yn !== 'Y') throw new BizError('현재 판매하지 않는 물질입니다.');
  const { name_ko, name_en, cas_no, ke_no, max_band, sale_yn, kcia_yn } = p;
  return {
    product_id: p.product_id,
    name_ko,
    name_en,
    cas_no,
    ke_no,
    max_band,
    sale_yn,
    kcia_yn,
    ...(await saleConditions(p))
  };
}

export async function previewManualAmount({ product_id, size, ...input }) {
  requireAdmin();
  return amountFor(product_id, input, () => feeSizeOf(size));
}

const buyerOf = c =>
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

async function draftQuote({ company, kind, items }) {
  const bad = companyError(company || {});
  if (bad) throw new BizError(bad);
  if (!items || !items.length) throw new BizError('견적서를 발급할 물질을 선택해 주세요.');
  if (items.length > MAX_ITEMS) throw new BizError(`견적서 한 장에는 물질을 ${MAX_ITEMS}개까지 담을 수 있습니다.`);
  const buyer = Object.fromEntries(Object.entries(company).map(([k, v]) => [k, String(v ?? '').trim()]));
  const data = { ...(await loadDocData()), ME: buyerOf(buyer) };
  const lines = await quoteLines(data, items);
  requireSamePrice(items, lines, data.products);
  const kindCd = kind === 'COMBINED' && items.length > 1 ? 'COMBINED' : 'SINGLE';
  return { buyer, kindCd, snapshot: { ...quoteSnapshot(data, lines, kindCd), no: '' } };
}

export async function previewManualQuote(input) {
  requireAdmin();
  return { snapshot: (await draftQuote(input)).snapshot };
}

export async function issueManualQuote(input) {
  const me = requireAdmin();
  const { buyer, kindCd, snapshot } = await draftQuote(input);
  const issued = await mutate(
    'tb_manual_quote',
    (r, nextId) => {
      const issue_dt = now();
      snapshot.no = nextManualNo(
        r.map(q => q.quote_no),
        issue_dt
      );
      const quote = {
        manual_quote_id: nextId(),
        quote_no: snapshot.no,
        kind_cd: kindCd,
        company_nm: buyer.company,
        company_size_cd: buyer.size,
        total_krw: snapshot.items.reduce((sum, l) => sum + l.krw, 0),
        snapshot_json: JSON.stringify(snapshot),
        issue_dt,
        valid_until: quoteValidUntil(issue_dt, snapshot.QSET.valid),
        admin_id: me.id,
        admin_nm: me.name
      };
      r.push(quote);
      return quote;
    },
    'manual quote'
  );
  await mutate(
    'tb_manual_quote_item',
    r => {
      snapshot.items.forEach((item, i) => {
        const p = snapshot.products.find(x => x.id === item.mid);
        r.push({
          manual_quote_id: issued.manual_quote_id,
          seq: i + 1,
          product_id: item.mid,
          name_ko: p.name,
          cas_no: p.cas,
          reg_cd: item.reg,
          use_kind_cd: item.use_kind ?? null,
          from_band_no: item.from,
          band_no: item.band,
          amount_krw: item.krw
        });
      });
    },
    'manual quote items'
  );
  await audit('CREATE', '수기 견적서 ' + issued.quote_no);
  return { quote_no: issued.quote_no };
}

const isExpired = quote => now().slice(0, 10) > quote.valid_until;
/** 물질마다 마지막 버전만 */
const latestOf = list =>
  list.filter(
    a => !list.some(b => b.manual_quote_id === a.manual_quote_id && b.seq === a.seq && b.version_no > a.version_no)
  );
const withoutSnapshot = ({ snapshot_json, ...row }) => row;
async function itemsOf(id) {
  return (await rows('tb_manual_quote_item')).filter(i => i.manual_quote_id === id).sort((a, b) => a.seq - b.seq);
}
async function requireQuote(quote_no) {
  const quote = (await rows('tb_manual_quote')).find(q => q.quote_no === quote_no);
  if (!quote) throw new BizError('요청하신 견적서를 찾을 수 없습니다.');
  return quote;
}

export async function getManualQuote({ quote_no }) {
  requireAdmin();
  const quote = await requireQuote(quote_no),
    id = quote.manual_quote_id;
  const applications = latestOf((await rows('tb_manual_application')).filter(a => a.manual_quote_id === id)).sort(
    (a, b) => a.seq - b.seq
  );
  const conditions = applications.map(a => JSON.parse(a.snapshot_json).st);
  return {
    quote: withoutSnapshot(quote),
    items: await itemsOf(id),
    expired: isExpired(quote),
    snapshot: JSON.parse(quote.snapshot_json),
    applications: applications.map(withoutSnapshot),
    conditions: conditions.find(c => c.reg !== 'NEW') || conditions[0] || null // 구매자 구분은 변경등록에만 있다
  };
}

/** 신청서 한 부에 적히는 값. 물질, 조건, 금액은 견적서를 그대로 따른다 */
function applicationDoc(data, quoted, item, buyer, party) {
  const applied = applyQuote(data, quoted, item.mid),
    m = applied.products.find(p => p.id === item.mid);
  if (!m) throw new BizError('요청하신 상품을 찾을 수 없습니다.');
  const { reg, use_kind, from, band, uses, con, cu, opt } = savedOrder(item),
    key = formKey(m.kcia, reg);
  const { version_no } = data.forms.find(f => f.form_cd === FORM_CDS[key]);
  return {
    v: data.v,
    ITEMS: data.ITEMS,
    products: [m],
    COMMONAPP: data.COMMONAPP,
    ALPHA: data.ALPHA,
    APPFORMS: { [key]: data.APPFORMS[key] },
    FX: applied.FX,
    QSET: applied.QSET,
    ME: quoted.ME,
    imageFiles: data.imageFiles,
    mid: m.id,
    st: {
      reg,
      ...(use_kind ? { use_kind } : {}),
      from,
      band,
      uses,
      con,
      cu: cu ? 'O' : 'X',
      opt: { ...opt, risk: band >= 1 && opt.risk },
      party: reg !== 'NEW' && party === 'PARTY' ? 'PARTY' : 'NONPARTY',
      b: buyer
    },
    form: { form_cd: FORM_CDS[key], version_no }
  };
}
const sameContent = (a, b) => {
  const text = d => JSON.stringify({ ...d, no: '', form: '' });
  return text(a) === text(b);
};
function checkedBuyer(input) {
  const b = Object.fromEntries(
    ['co', 'no', 'addr', 'ceo', 'date'].map(k => [k, String((input || {})[k] ?? '').trim()])
  );
  if (!b.co || !b.addr || !b.ceo || !b.date)
    throw new BizError('구매자 정보(업체명·주소·대표이사·계약일)를 모두 입력해 주세요.');
  return b;
}

/** 물질마다 신청서를 한 부씩 만든다. 이미 만든 것과 내용이 같으면 그대로 두고, 다르면 새 버전을 더한다 */
export async function confirmManualApplication({ quote_no, buyer, party }) {
  const me = requireAdmin(),
    b = checkedBuyer(buyer),
    quote = await requireQuote(quote_no);
  if (isExpired(quote))
    throw new BizError(
      `견적유효기간(${quote.valid_until}까지)이 지났습니다. 견적서를 새로 발급해 주세요.`,
      'QUOTE_EXPIRED'
    );
  const quoted = JSON.parse(quote.snapshot_json),
    data = await loadDocData();
  const docs = quoted.items.map(item => ({ no: '', ...applicationDoc(data, quoted, item, b, party) }));
  const made = await mutate(
    'tb_manual_application',
    (r, nextId) => {
      const last = latestOf(r.filter(a => a.manual_quote_id === quote.manual_quote_id));
      const added = [];
      docs.forEach((doc, i) => {
        const seq = i + 1,
          before = last.find(a => a.seq === seq);
        if (before && sameContent(JSON.parse(before.snapshot_json), doc)) return;
        const version_no = (before ? before.version_no : 0) + 1,
          doc_no = `${quote_no}-${seq}-v${version_no}`;
        added.push(doc_no);
        r.push({
          manual_app_id: nextId(),
          manual_quote_id: quote.manual_quote_id,
          seq,
          version_no,
          doc_no,
          company_nm: b.co,
          contract_dt: b.date,
          snapshot_json: JSON.stringify({ ...doc, no: doc_no }),
          reg_dt: now(),
          admin_id: me.id,
          admin_nm: me.name
        });
      });
      return added;
    },
    'manual application'
  );
  for (const doc_no of made) await audit('CREATE', '수기 신청서 ' + doc_no);
  return getManualQuote({ quote_no });
}

export async function listManualQuotes() {
  requireAdmin();
  const items = await rows('tb_manual_quote_item'),
    applied = new Set((await rows('tb_manual_application')).map(a => a.manual_quote_id));
  return (await rows('tb_manual_quote'))
    .toSorted((a, b) => b.manual_quote_id - a.manual_quote_id)
    .map(q => ({
      ...withoutSnapshot(q),
      items: items.filter(i => i.manual_quote_id === q.manual_quote_id).sort((a, b) => a.seq - b.seq),
      expired: isExpired(q),
      has_application: applied.has(q.manual_quote_id)
    }));
}

export async function listManualApplications() {
  requireAdmin();
  const quotes = await rows('tb_manual_quote'),
    items = await rows('tb_manual_quote_item');
  return latestOf(await rows('tb_manual_application'))
    .sort((a, b) => b.reg_dt.localeCompare(a.reg_dt) || a.seq - b.seq)
    .map(a => {
      const quote = quotes.find(q => q.manual_quote_id === a.manual_quote_id),
        item = items.find(i => i.manual_quote_id === a.manual_quote_id && i.seq === a.seq);
      return { ...item, ...withoutSnapshot(a), quote_no: quote.quote_no, expired: isExpired(quote) };
    });
}

/** 테스트 사이트에서 PDF를 그릴 값. 서버는 PDF를 만들어 보낸다 */
export async function getManualApplicationDoc({ manual_app_id }) {
  requireAdmin();
  const a = (await rows('tb_manual_application')).find(x => x.manual_app_id === +manual_app_id);
  if (!a) throw new BizError('요청하신 신청서를 찾을 수 없습니다.');
  return { doc_no: a.doc_no, snapshot: JSON.parse(a.snapshot_json) };
}
export const logManualDownload = async ({ target }) => {
  requireAdmin();
  await audit('DOWNLOAD', target);
};
