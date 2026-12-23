// 견적서·신청서 그리기: DB 값 → 목업과 같은 모양(docs-render.js)으로 변환. 발급 문서는 snapshot 으로 다시 그린다 (NFR-09)
import { createDocs } from './docs-render';
import { FORM_CDS } from './docs-v2';
import { BANDS, SIZE_NM } from './format';
const NEED_NM = { REQUIRED: '필수', AUTO_10T: '10톤 이상 자동', OPTIONAL: '선택', OPTIONAL_ALPHA: '선택, α' };
const MODE = { INHERIT: 'inh', CUSTOM: 'cus', HIDE: 'hide' };
export const GROUPS = { 1: '협의체 참조권 구매', 2: '물질 등록 컨설팅', 3: '전자수입인지(행정수수료)' };
const J = s => {
  try {
    return JSON.parse(s);
  } catch (e) {
    return s;
  }
};
export function mockItems(items) {
  return items
    .filter(i => i.form_yn !== 'N') // 신청서 표에 나오는 항목만 (FR-87)
    .slice()
    .sort((a, b) => a.sort_ord - b.sort_ord)
    .map(i => ({
      k: i.item_cd.toLowerCase(),
      g: i.item_grp,
      n: i.item_nm,
      t: i.tonnage_txt,
      need: NEED_NM[i.need_cd],
      band: i.band_no == null ? undefined : i.band_no
    }));
}
export function mockAdmin(a) {
  return a
    ? { name: a.admin_nm, title: a.position_nm, tel: a.tel_no, email: a.email }
    : { name: '', title: '', tel: '', email: '' };
}
// 상품 1건을 목업 모양으로 (가격·견적 담당자·신청서 문구 포함)
export function mockProduct(p, { prices, appTexts, admins }) {
  const price = {};
  prices
    .filter(r => r.product_id === p.product_id)
    .forEach(r => {
      price[r.item_cd.toLowerCase()] = [r.price_amt, r.currency_cd];
    });
  const at = appTexts.filter(r => r.product_id === p.product_id),
    f = cd => at.find(r => r.field_cd === cd);
  const foot = f('FOOT'),
    notes = f('NOTES'),
    alpha = f('ALPHA'),
    hide = f('HIDE_ITEMS');
  const app = {
    foot: { m: foot ? MODE[foot.mode_cd] : 'inh', t: foot && foot.content_json ? J(foot.content_json) : '' },
    notes: { m: notes ? MODE[notes.mode_cd] : 'inh', list: notes && notes.content_json ? J(notes.content_json) : [] },
    alpha: {
      m: alpha ? MODE[alpha.mode_cd] : 'inh',
      type: alpha && alpha.content_json ? String(J(alpha.content_json)).toLowerCase() : 'nc'
    },
    hide: hide && hide.content_json ? J(hide.content_json).map(x => String(x).toLowerCase()) : []
  };
  return {
    id: p.product_id,
    name: p.name_ko,
    en: p.name_en,
    cas: p.cas_no,
    ke: p.ke_no,
    max: p.max_band,
    sale: p.sale_yn === 'Y',
    kcia: p.kcia_yn === 'Y',
    status: p.status_cd === 'ON_SALE' ? '판매중' : '판매중지',
    memo: p.quote_note || '',
    memo_chg: p.quote_note_chg || '', // 변경등록용 비고 (FR-85)
    memo_same: p.note_same_yn === 'Y',
    carc: p.carc_yn === 'Y',
    simple: p.simple_yn === 'Y',
    keco: p.keco_yn === 'Y', // 시험자료 환경공단 직접 구매 (FR-67)
    qm: mockAdmin(admins.find(a => a.admin_id === p.quote_admin_id)),
    price,
    app
  };
}
export function mockCommon(commonRows, alphaRows) {
  const C = {};
  Object.keys(FORM_CDS).forEach(fk => {
    const fc = FORM_CDS[fk];
    const g = cd => {
      const r = commonRows.find(x => x.form_cd === fc && x.field_cd === cd);
      return r ? J(r.content_json) : null;
    };
    C[fk] = {
      foot: g('FOOT') || '',
      notes: g('NOTES') || [],
      alpha: String(g('ALPHA') || 'NONE').toLowerCase()
    };
  });
  const A = {};
  alphaRows.forEach(r => {
    A[r.alpha_cd.toLowerCase()] = J(r.lines_json);
  });
  return { COMMONAPP: C, ALPHA: A };
}
export function mockQset(seller, setting, fees) {
  const fee = (cd, k = 'fee_amt') => String((fees.find(f => f.company_size_cd === cd) || {})[k] ?? 0);
  return {
    co: seller.corp_nm,
    bizno: seller.biz_no,
    ceo: seller.ceo_nm,
    zip: seller.zip_cd,
    addr1: seller.addr1 ?? seller.addr ?? '',
    addr2: seller.addr2 || '',
    addr: [seller.addr1 ?? seller.addr, seller.addr2].filter(Boolean).join(' '),
    tel: seller.tel_no,
    fax: seller.fax_no,
    email: seller.email,
    url: seller.homepage_url,
    term: setting.service_term,
    pay: setting.payment_terms,
    valid: setting.valid_period,
    notes: setting.common_note || '',
    notes_chg: setting.common_note_chg || '',
    sts: fee('SMALL'),
    stm: fee('MEDIUM'),
    stl: fee('LARGE'),
    stcs: fee('SMALL', 'chg_fee_amt'), // 변경등록 정부수입인지 (FR-66)
    stcm: fee('MEDIUM', 'chg_fee_amt'),
    stcl: fee('LARGE', 'chg_fee_amt')
  };
}
export function mockMe(m) {
  return m
    ? {
        size: SIZE_NM[m.company_size_cd],
        name: m.member_nm,
        company: m.company_nm,
        ceo: m.ceo_nm,
        bizno: m.biz_no,
        zip: m.zip_cd || '',
        addr1: m.addr1 || '',
        addr2: m.addr2 || '',
        addr: [m.addr1, m.addr2].filter(Boolean).join(' '),
        phone: m.phone_no,
        title: m.position_nm || '',
        url: m.homepage_url || '',
        tel: m.company_tel_no || '',
        email: m.email,
        id: m.login_id
      }
    : { size: '', name: '', company: '', ceo: '', bizno: '', addr: '', email: '' };
}
// 이미지 → data URL (html2canvas foreignObject 는 외부 이미지를 못 그림)
const cache = {};
export async function toDataUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:')) return url;
  if (cache[url]) return cache[url];
  const b = await (await fetch(url)).blob();
  const d = await new Promise(r => {
    const fr = new FileReader();
    fr.onload = () => r(fr.result);
    fr.readAsDataURL(b);
  });
  cache[url] = d;
  return d;
}
const loadImg = src =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });
/** 로고 그림을 캔버스에 옮기고, 흰 바탕이면 바탕을 투명하게. maxA 가장 진한 불투명도, lum 평균 밝기(0~1) */
function cutLogo(img) {
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const c0 = document.createElement('canvas');
  c0.width = w;
  c0.height = h;
  const g0 = c0.getContext('2d');
  g0.drawImage(img, 0, 0);
  const d = g0.getImageData(0, 0, w, h),
    px = d.data,
    light = i => (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
  let maxA = 0,
    opaque = 0,
    lum = 0,
    n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > maxA) maxA = px[i + 3];
    if (px[i + 3] > 250) opaque++;
    if (px[i + 3] > 30) {
      lum += light(i);
      n++;
    }
  }
  if (opaque > (px.length / 4) * 0.9) {
    // 배경이 불투명(흰 바탕 등): 밝은 색일수록 투명하게
    for (let i = 0; i < px.length; i += 4)
      px[i + 3] = Math.round(px[i + 3] * Math.min(1, Math.max(0, (1 - light(i)) / 0.75)));
    g0.putImageData(d, 0, 0);
    lum = 0;
  }
  return { w, h, c0, maxA, lum: n ? lum / n : 0 };
}
/** 진한 로고를 Word 의 '희미하게'와 같은 색으로: 원본 신청서를 PDF로 바꿔 잰 값 (색 × 0.3 + 205, 최대 255) */
function wash(c) {
  const g = c.getContext('2d'),
    d = g.getImageData(0, 0, c.width, c.height),
    px = d.data;
  for (let i = 0; i < px.length; i += 4)
    for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, Math.round(px[i + k] * 0.3 + 205));
  g.putImageData(d, 0, 0);
}
/** 신청서 워터마크(원본 양식과 같게): 쪽 가운데에 로고 하나, 기울임 없음. 쪽 본문 크기(210×249mm)의 그림 한 장을 쪽마다 되풀이한다 */
const wmPageCache = {};
export async function wmPage(dataUrl, washout = true) {
  if (!dataUrl || typeof document === 'undefined') return dataUrl || '';
  const key = (washout ? 'w' : '') + dataUrl;
  if (wmPageCache[key]) return wmPageCache[key];
  const { w, h, c0, maxA, lum } = cutLogo(await loadImg(dataUrl));
  const PX = 6; // 1mm = 6px
  const T = document.createElement('canvas');
  T.width = 210 * PX;
  T.height = 249 * PX;
  const g = T.getContext('2d');
  const k = Math.min((128.9 * PX) / w, (66.3 * PX) / h); // 원본 크기: 화산협 365×170pt, 티오이십일 207×188pt
  const pale = maxA <= 90 || lum > 0.8; // 이미 옅은 로고는 그대로
  if (washout && !pale) wash(c0);
  else g.globalAlpha = !pale ? 0.3 : washout ? 0.94 : 1; // 옅은 로고(티오이십일)는 원본 색에 맞춰 살짝만. 12-23 이전 발급본: 진한 로고 30%, 옅은 로고 그대로
  g.drawImage(c0, (T.width - w * k) / 2, (T.height - h * k) / 2, w * k, h * k);
  return (wmPageCache[key] = T.toDataURL('image/png'));
}
// 워터마크 정리(2026-12-22까지의 신청서): 관리자가 올린 로고(원색·흰 배경 등)를 흐린 기울임 타일로 바꾼다. 이미 흐린 타일(최대 불투명도 낮음)이면 그대로.
const wmCache = {};
export async function wmTile(dataUrl) {
  if (!dataUrl || typeof document === 'undefined') return dataUrl || '';
  if (wmCache[dataUrl]) return wmCache[dataUrl];
  const img = await loadImg(dataUrl);
  const { w, h, c0, maxA } = cutLogo(img);
  if (maxA <= 90) return (wmCache[dataUrl] = dataUrl); // 이미 워터마크용 타일
  const T = document.createElement('canvas');
  T.width = 464;
  T.height = 446;
  const g = T.getContext('2d');
  const sc = Math.min(270 / w, 150 / h);
  g.translate(232, 223);
  g.rotate(-Math.PI / 6);
  g.globalAlpha = 0.12;
  g.drawImage(c0, (-w * sc) / 2, (-h * sc) / 2, w * sc, h * sc);
  return (wmCache[dataUrl] = T.toDataURL('image/png'));
}
// data: { ITEMS, products, COMMONAPP, ALPHA, QSET, ME, FX, today, WMIMG, APPFORMS }
export function docs(data) {
  return createDocs({ BANDS, GROUPS, QM: { name: '', title: '', tel: '', email: '' }, ...data });
}
// A4 PDF (목업 savePdf 와 같은 설정)
export async function savePdf(el, name, frame) {
  let html2pdf;
  try {
    ({ default: html2pdf } = await import('html2pdf.js'));
  } catch (e) {
    try {
      if (sessionStorage.getItem('loa.reloaded') !== '1') {
        sessionStorage.setItem('loa.reloaded', '1');
        location.reload();
      }
    } catch (x) {}
    throw new Error('새 버전이 배포되어 화면을 다시 불러옵니다. 다시 안 되면 Ctrl+F5로 새로고침해 주세요.');
  }
  let target = el,
    box = null;
  if (el.classList.contains('qdoc')) {
    box = document.createElement('div');
    box.className = 'pdf-stage';
    target = el.cloneNode(true);
    box.appendChild(target);
    document.body.appendChild(box);
    target.classList.add('pdfmode');
    el.__paginate && el.__paginate(target);
  }
  target.classList.add('pdfmode');
  const q = target.classList.contains('qdoc');
  const v2 = !q && target.classList.contains('v2'); // 새 신청서: 원본 양식의 여백(위아래 24mm)과 이중 테두리
  let w = html2pdf()
    .set({
      margin: v2 ? [24, 0, 24, 0] : [14, 0, 14, 0],
      filename: name,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, x: 0, y: 0, foreignObjectRendering: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: {
        mode: ['css', 'legacy'],
        before: '.pbreak',
        avoid: q
          ? ['.keep', 'tr', 'p', 'h3', '.qhead', '.qinfo', '.q2head', '.qfootw', '.q2lead']
          : ['.keep', 'table', 'p', 'h3', '.qhead', '.qinfo']
      }
    })
    .from(target)
    .toContainer();
  if (v2)
    // 마지막 쪽도 워터마크가 다 보이도록 문서 높이를 쪽(본문 249mm) 단위로 채움
    w = w.get('container').then(c => {
      const d = c.querySelector('.a4doc'),
        mm = c.getBoundingClientRect().width / 210;
      if (d && mm)
        d.style.minHeight = Math.ceil(d.getBoundingClientRect().height / mm / 249 - 0.002) * 249 - 0.6 + 'mm';
    });
  w = w.toPdf();
  if (frame)
    w = w.get('pdf').then(pdf => {
      const n = pdf.internal.getNumberOfPages();
      pdf.setDrawColor(40, 40, 40);
      pdf.setLineWidth(0.4);
      for (let i = 1; i <= n; i++) {
        pdf.setPage(i);
        if (v2) {
          const thin = target.dataset.frame === 'thin',
            lw = thin ? 0.12 : 0.485,
            box = thin ? [14.78, 20.18] : [13.83, 17.84],
            gap = thin ? 0.36 : 0.97; // 원본 양식의 테두리 자리·두께(mm)
          pdf.setLineWidth(lw);
          [0, gap].forEach(d => {
            const x = box[0] + d,
              y = box[1] + d;
            pdf.rect(x, y, 210 - 2 * x, 297 - 2 * y);
          });
          if (target.dataset.no) {
            // 문서번호는 원본 양식을 건드리지 않게 테두리 바깥에
            pdf.setFontSize(8);
            pdf.setTextColor(100, 116, 139);
            pdf.text(target.dataset.no, 196, 14, { align: 'right' });
          }
        } else pdf.rect(9, 9, 192, 279);
      }
    });
  await w.save();
  target.classList.remove('pdfmode');
  if (box) setTimeout(() => box.remove(), 1000);
}
// 가격 비교용 값: 항목별 원래 통화 금액·α 여부·수입인지 (환율 제외 → 환율만 바뀌면 같음, FR-17)
export function priceSig(c) {
  return c.lines.map(l => [l.k, l.v ?? '', l.cur, l.alpha ? 'a' : ''].join(':')).join('|');
}
// 견적유효기간 마지막 날 → domain/quoteValid.js (12-21, 달 끝은 그달 마지막 날)
export { quoteValidUntil } from './quoteValid';
