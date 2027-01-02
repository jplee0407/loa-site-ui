// 신청서·양식 화면이 쓰는 문서 자료: 서버가 나누어 보낸 값을 테스트 서비스(service/context.js)와 같은 모양으로 모은다
import { mockItems, mockProduct, mockQset, mockMe } from '@/domain/docs';
import { FORM_CDS, WM_KEYS } from '@/domain/docs-v2';
import { DOC_VERSION } from '@/domain/docShared';

const today = () => new Date().toLocaleDateString('sv-SE'); // 2026-12-24 모양

async function sellerSettings(send) {
  const [seller, setting, fees] = await Promise.all([send('getSeller'), send('getQuoteSetting'), send('getStampFees')]);
  return { seller, QSET: mockQset(seller, setting, fees) };
}

/** 견적서를 발급할 때의 기업 종류. 그 뒤 회원 정보를 바꿔도 견적서와 같게 보여 준다 (FR-24) */
async function sizeOnQuote(quote, send) {
  if (quote.none) return {};
  const { snapshot } = await send('getQuote', { quote_no: quote.quote_no });
  return snapshot.ME.size ? { size: snapshot.ME.size } : {};
}

/** 신청서 화면 자료. 신청서에 적히지 않는 가격은 서버가 금액 없이 있는지(1)·0원인지(0)만 보낸다 */
export async function loadApplicationData({ cu, ...order }, send) {
  const [form, me, { QSET }] = await Promise.all([
    send('loadApplicationData', {
      ...order,
      cu: cu ? 'O' : 'X',
      buyer: { co: '', no: '', addr: '', ceo: '', date: today() }
    }),
    send('getMyInfo'),
    sellerSettings(send)
  ]);
  const price = Object.fromEntries(
    Object.entries(form.prices).map(([item, [amount, currency]]) => [item, [amount, currency || 'KRW']])
  );
  const { document, quote } = form;
  const ME = { ...mockMe(me), ...(await sizeOnQuote(quote, send)) };
  return {
    data: { ...document, QSET, ME, products: document.products.map(p => ({ ...p, price })) },
    quote: { ...quote, conds: (quote.conds || []).map(c => ({ ...c.order, lines: c.lines, krw: c.krw })) }
  };
}

/** 양식 관리·상품 수정의 미리보기 자료 */
export async function adminDocData(_, send) {
  const [items, details, admins, forms, ALPHA, { seller, QSET }, fx] = await Promise.all([
    send('getPriceItems'),
    send('listProductDetails'),
    send('listAdmins'),
    send('getFormsAdmin'),
    send('listAlphas'),
    sellerSettings(send),
    send('getFxCurrent')
  ]);
  const byKey = pick =>
    Object.fromEntries(
      Object.entries(FORM_CDS).map(([key, form_cd]) => [key, pick(forms.find(f => f.form_cd === form_cd))])
    );
  const watermarks = byKey(f => f.watermark_file);
  return {
    v: DOC_VERSION,
    ITEMS: mockItems(items),
    products: details.map(p => mockProduct(p, { prices: p.prices, appTexts: p.app_texts, admins })),
    COMMONAPP: byKey(f => f.common),
    ALPHA,
    QSET,
    ME: mockMe(null),
    FX: { USD: fx.usd_applied, EUR: fx.eur_applied, date: fx.notice_dt, src: fx.src_nm },
    APPFORMS: byKey(f => f.body),
    forms: forms.map(f => ({ form_cd: f.form_cd, version_no: f.cur_version_no })),
    imageFiles: {
      seal: seller.seal_file,
      qlogo: seller.logo_file,
      ...Object.fromEntries(Object.entries(watermarks).map(([key, file]) => [WM_KEYS[key], file]))
    }
  };
}

/** 양식 목록. 본문은 지금 쓰는 버전의 것만 온다 */
export async function getFormsAdmin(_, send) {
  const forms = await send('getFormsAdmin');
  return forms.map(f => ({
    ...f,
    sources: f.sources.map(s => ({ ...s, file: s.file_id ? { file_id: s.file_id, file_nm: s.file_nm } : null })),
    versions: f.versions.map(v => (v.version_no === f.cur_version_no ? { ...v, body: f.body } : v))
  }));
}
