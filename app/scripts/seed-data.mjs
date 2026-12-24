// 이 파일로 새로 만든 뒤에는 migrate-2026-12-23.mjs, migrate-2026-12-23b.mjs 를 차례로 실행한다
// 목업(site/full)의 예시 데이터를 파일 DB(data/<테이블>.json) 초기값으로 옮긴다. 한 번만 실행 (다시 실행하면 data 덮어씀)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import crypto from 'node:crypto';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const full = fs.readFileSync(path.join(root, 'site/full/assets/full.js'), 'utf8');
const cut = (a, b) => full.slice(full.indexOf(a), full.indexOf(b));
const ctx = { store: { get: (k, d) => d }, today: () => '2026-12-18', console };
vm.createContext(ctx);
vm.runInContext(cut('var BANDS', 'var PQM') + '\nthis.D={ITEMS,M,ADMINS};', ctx);
vm.runInContext(cut('var COMMONAPP', 'var PAPP') + '\nthis.A={COMMONAPP,ALPHA,APP0};', ctx);
const { ITEMS, M, ADMINS } = ctx.D,
  { COMMONAPP, ALPHA, APP0 } = ctx.A;
const formsSrc = fs.readFileSync(path.join(root, 'site/full/assets/forms-data.js'), 'utf8');
const APPFORMS = JSON.parse(formsSrc.slice(formsSrc.indexOf('{'), formsSrc.lastIndexOf('}') + 1));
const wmSrc = fs.readFileSync(path.join(root, 'site/full/assets/wm-data.js'), 'utf8');
const WM = JSON.parse(wmSrc.slice(wmSrc.indexOf('{'), wmSrc.lastIndexOf('}') + 1));
const appSrc = fs.readFileSync(path.join(root, 'site/assets/app.js'), 'utf8');
const NOTICES = vm.runInNewContext(
  '(' +
    appSrc.slice(appSrc.indexOf('var NOTICES = [') + 14, appSrc.indexOf('];', appSrc.indexOf('var NOTICES = [')) + 1) +
    ')'
);

const out = path.join(root, 'data');
fs.mkdirSync(path.join(out, 'files'), { recursive: true });
const NOW = '2026-12-18T09:00:00';
const hash = (pwd, salt) =>
  'sha256$' +
  salt +
  '$' +
  crypto
    .createHash('sha256')
    .update(salt + pwd)
    .digest('hex');
const tables = {};
const T = (name, rows) => {
  tables[name] = rows;
};

// 코드
const code = [];
const add = (g, list) =>
  list.forEach(([c, n], i) => code.push({ code_grp: g, code: String(c), code_nm: n, sort_ord: i + 1, use_yn: 'Y' }));
add('BAND', [
  [0, '1~10톤'],
  [1, '10~100톤'],
  [2, '100~1,000톤'],
  [3, '1,000톤 이상']
]);
add('COMPANY_SIZE', [
  ['SMALL', '중소기업(소기업)'],
  ['MEDIUM', '중소기업(중기업)'],
  ['LARGE', '대기업(중견기업)']
]);
add('CURRENCY', [
  ['KRW', '원'],
  ['EUR', '유로'],
  ['USD', '달러']
]);
add('PRODUCT_STATUS', [
  ['ON_SALE', '판매중'],
  ['STOPPED', '판매중지']
]);
add('ADMIN_ROLE', [
  ['LEAD', '본부장/팀장'],
  ['STAFF', '실무 담당자']
]);
add('ADMIN_STATUS', [
  ['ACTIVE', '사용'],
  ['LOCKED', '잠금']
]);
add('MEMBER_STATUS', [
  ['ACTIVE', '사용'],
  ['WITHDRAWN', '탈퇴']
]);
add('APP_STATUS', [
  ['UPLOAD_WAIT', '업로드 대기'],
  ['RECEIVED', '접수완료'],
  ['CANCELED', '취소']
]);
add('FORM', [
  ['KCIA', '화산협 양식'],
  ['TO21', '티오이십일 양식']
]);
add('APP_TEXT_MODE', [
  ['INHERIT', '공통 따름'],
  ['CUSTOM', '직접 입력'],
  ['HIDE', '표시 안 함']
]);
add('NOTICE_TARGET', [
  ['ALL', '전체'],
  ['MEMBER', '회원']
]);
add('QUOTE_KIND', [
  ['SINGLE', '물질별'],
  ['COMBINED', '통합']
]);
T('tb_code', code);

// 파일 (로고·직인·워터마크)
const files = [];
const putFile = (id, name, dataUrl) => {
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  const p = 'files/' + name;
  fs.writeFileSync(path.join(out, p), buf);
  files.push({
    file_id: id,
    file_nm: name,
    mime_type: 'image/png',
    file_size: buf.length,
    storage_path: p,
    reg_dt: NOW
  });
};
putFile(1, 'quote-logo.png', WM.qlogo);
putFile(2, 'seal.png', WM.seal);
putFile(3, 'wm-kcia.png', WM.kcia);
putFile(4, 'wm-to21.png', WM.to21);
putFile(5, 'kcia-logo.png', WM.kcialogo);
putFile(6, 'to21-logo.png', WM.logo);
putFile(7, 'quote-mark.png', WM.qmark);
T('tb_file', files);

// CFG-01~03
T('tb_seller', [
  {
    seller_id: 1,
    corp_nm: '(주)티오이십일',
    biz_no: '119-81-34254',
    ceo_nm: '박현수',
    zip_cd: '06631',
    addr: '서울특별시 서초구 서초대로 350, 2층(서초동, 동아빌라트 2타운)',
    tel_no: '02-6005-1200',
    fax_no: '02-6005-1299',
    email: 'kreach@to21.co.kr',
    homepage_url: 'http://www.to21.co.kr',
    logo_file_id: 1,
    seal_file_id: 2,
    upd_dt: NOW,
    upd_admin_id: 1
  }
]);
T('tb_fx_rate', [
  {
    fx_id: 1,
    notice_dt: '2026-12-18',
    usd_rate: 1350,
    eur_rate: 1450,
    src_cd: 'MANUAL',
    memo: '최초 입력 (테스트 고정값)',
    reg_dt: '2026-12-18T09:00:00',
    reg_admin_id: 1
  }
]);
T('tb_fx_margin', [
  {
    margin_id: 1,
    margin_amt: 50,
    memo: '최초 값 (2026-12-23 현업 회의)',
    reg_dt: '2026-12-23T09:00:00',
    reg_admin_id: 1
  }
]);
T('tb_seller_hist', [
  {
    hist_id: 1,
    seller_id: 1,
    chg_items: '최초 등록',
    before_json: null,
    after_json: null,
    reg_dt: NOW,
    reg_admin_id: 1
  }
]);
T('tb_quote_setting', [
  {
    setting_id: 1,
    service_term: '계약일부터 등록 통지일까지',
    payment_terms: '관련 규정에 준함',
    valid_period: '1 개월',
    common_note: '※ 부가세는 별도입니다. 전자수입인지(행정수수료)는 부가세 대상이 아닙니다.',
    upd_dt: NOW,
    upd_admin_id: 1
  }
]);
T(
  'tb_stamp_fee',
  [
    ['SMALL', 40000],
    ['MEDIUM', 100000],
    ['LARGE', 200000]
  ].map(([c, a]) => ({ company_size_cd: c, fee_amt: a, upd_dt: NOW }))
);

// 구매항목
const NEED = { 필수: 'REQUIRED', '10톤 이상 자동': 'AUTO_10T', 선택: 'OPTIONAL', '선택, α': 'OPTIONAL_ALPHA' };
T(
  'tb_price_item',
  ITEMS.map((x, i) => ({
    item_cd: x.k.toUpperCase(),
    item_grp: x.g,
    item_nm: x.n,
    tonnage_txt: x.t,
    band_no: x.band == null ? null : x.band,
    need_cd: x.band != null ? 'BAND' : NEED[x.need],
    sort_ord: i + 1
  }))
);

// 관리자
const adminId = {};
T(
  'tb_admin',
  ADMINS.map((a, i) => {
    adminId[a.n] = i + 1;
    return {
      admin_id: i + 1,
      login_id: ['lead', 'head', 'kim', 'lee', 'park'][i],
      pwd_hash: hash('test1234!', 'loa' + (i + 1)),
      admin_nm: a.n,
      position_nm: a.t,
      dept_nm: a.d,
      role_cd: a.r === '본부장/팀장' ? 'LEAD' : 'STAFF',
      tel_no: a.tel,
      email: a.e,
      status_cd: a.st === '잠금' ? 'LOCKED' : 'ACTIVE',
      fail_cnt: 0,
      last_login_dt: null,
      reg_dt: NOW
    };
  })
);

// 상품·가격 (가격은 목업 예시값 = 테스트용 더미)
T(
  'tb_product',
  M.map(m => ({
    product_id: m.id,
    name_ko: m.name,
    name_en: m.en,
    cas_no: m.cas,
    ke_no: m.ke,
    max_band: m.max,
    sale_yn: m.sale ? 'Y' : 'N',
    kcia_yn: m.kcia ? 'Y' : 'N',
    status_cd: m.status === '판매중지' ? 'STOPPED' : 'ON_SALE',
    owner_admin_id: adminId[m.owner] || 3,
    quote_admin_id: 1,
    quote_note: m.memo || null,
    del_yn: 'N',
    reg_dt: NOW,
    upd_dt: NOW
  }))
);
const prices = [];
M.forEach(m =>
  Object.keys(m.price || {}).forEach(k =>
    prices.push({ product_id: m.id, item_cd: k.toUpperCase(), currency_cd: m.price[k][1], price_amt: m.price[k][0] })
  )
);
T('tb_product_price', prices);
T('tb_product_price_hist', []);

// 신청서 문구
const FORM_CD = { kc: 'KCIA', to: 'TO21' };
const common = [];
Object.keys(COMMONAPP).forEach(k => {
  const c = COMMONAPP[k];
  common.push(
    { form_cd: FORM_CD[k], field_cd: 'FOOT', content_json: JSON.stringify(c.foot) },
    { form_cd: FORM_CD[k], field_cd: 'NOTES', content_json: JSON.stringify(c.notes) },
    { form_cd: FORM_CD[k], field_cd: 'ALPHA', content_json: JSON.stringify(c.alpha.toUpperCase()) }
  );
});
T('tb_app_common_text', common);
T('tb_app_alpha', [
  { alpha_cd: 'NC', alpha_nm: '비발암만', lines_json: JSON.stringify(ALPHA.nc) },
  { alpha_cd: 'NCC', alpha_nm: '비발암+발암', lines_json: JSON.stringify(ALPHA.ncc) }
]);
const MODE = { inh: 'INHERIT', cus: 'CUSTOM', hide: 'HIDE' };
const pat = [];
M.forEach(m => {
  const a = APP0[m.id];
  if (!a) return;
  pat.push({
    product_id: m.id,
    field_cd: 'FOOT',
    mode_cd: MODE[a.foot.m],
    content_json: a.foot.m === 'cus' ? JSON.stringify(a.foot.t) : null
  });
  pat.push({
    product_id: m.id,
    field_cd: 'NOTES',
    mode_cd: MODE[a.notes.m],
    content_json: a.notes.m === 'cus' ? JSON.stringify(a.notes.list) : null
  });
  pat.push({
    product_id: m.id,
    field_cd: 'ALPHA',
    mode_cd: MODE[a.alpha.m],
    content_json: a.alpha.m === 'cus' ? JSON.stringify(a.alpha.type.toUpperCase()) : null
  });
  if (a.hide && a.hide.length)
    pat.push({
      product_id: m.id,
      field_cd: 'HIDE_ITEMS',
      mode_cd: 'CUSTOM',
      content_json: JSON.stringify(a.hide.map(h => h.toUpperCase()))
    });
});
T('tb_product_app_text', pat);
T('tb_app_form', [
  {
    form_cd: 'KCIA',
    form_nm: '화산협 양식',
    party_nm: '규약당사자',
    cur_version_no: 1,
    src_file_nm: '(KCIA) 참조권 구매 신청서.docx',
    watermark_file_id: 3,
    upd_dt: NOW
  },
  {
    form_cd: 'TO21',
    form_nm: '티오이십일 양식',
    party_nm: '협약당사자',
    cur_version_no: 1,
    src_file_nm: '(KCMA) 참조권 구매 신청서_7440-21-3_2026.docx',
    watermark_file_id: 4,
    upd_dt: NOW
  }
]);
T('tb_app_form_version', [
  { form_cd: 'KCIA', version_no: 1, body_json: JSON.stringify(APPFORMS.kc), reg_dt: NOW, reg_admin_id: 1 },
  { form_cd: 'TO21', version_no: 1, body_json: JSON.stringify(APPFORMS.to), reg_dt: NOW, reg_admin_id: 1 }
]);
T('tb_app_form_src', [
  {
    src_id: 1,
    form_cd: 'KCIA',
    file_id: null,
    file_nm: '(KCIA) 참조권 구매 신청서.docx',
    reg_dt: NOW,
    reg_admin_id: 1
  },
  {
    src_id: 2,
    form_cd: 'TO21',
    file_id: null,
    file_nm: '(KCMA) 참조권 구매 신청서_7440-21-3_2026.docx',
    reg_dt: NOW,
    reg_admin_id: 1
  }
]); // 원본 보관 이력 (FR-49)

// 공지 (작성일 고정)
const day = n => {
  const d = new Date('2026-12-18T09:00:00');
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};
T(
  'tb_notice',
  NOTICES.map(n => ({
    notice_id: n.id,
    title: n.title,
    content: n.body,
    target_cd: n.target === '회원' ? 'MEMBER' : 'ALL',
    popup_yn: n.popup ? 'Y' : 'N',
    popup_start_dt: n.popup ? day(n.ago) : null,
    popup_end_dt: n.popup ? day(n.ago - 3) : null,
    file_ids: null,
    del_yn: 'N',
    reg_dt: day(n.ago) + 'T09:00:00',
    reg_admin_id: 1
  }))
);

// 회원 (테스트 계정) · 거래 테이블은 비어 있음
T('tb_company', [
  {
    biz_no: '123-45-67890',
    company_nm: '예시화학(주)',
    ceo_nm: '김대표',
    company_size_cd: 'MEDIUM',
    zip_cd: '06631',
    addr1: '서울특별시 서초구 서초대로 350',
    addr2: '3층',
    company_tel_no: '',
    homepage_url: '',
    biz_file_id: null,
    reg_dt: NOW,
    upd_dt: NOW,
    upd_type_cd: 'MEMBER',
    upd_login_id: 'hong01',
    upd_company_nm: '예시화학(주)'
  }
]);
T('tb_member', [
  {
    member_id: 1,
    login_id: 'hong01',
    pwd_hash: hash('test1234!', 'm1'),
    member_nm: '홍길동',
    email: 'hong@example.com',
    phone_no: '010-0000-0000',
    biz_no: '123-45-67890',
    status_cd: 'ACTIVE',
    reg_dt: NOW,
    last_login_dt: null,
    withdraw_dt: null
  }
]);
[
  'tb_auth_code',
  'tb_cart_item',
  'tb_quote',
  'tb_quote_item',
  'tb_application',
  'tb_application_doc',
  'tb_application_upload',
  'tb_inquiry',
  'tb_mail_log',
  'tb_audit_log'
].forEach(t => T(t, []));

const pk = {
  tb_code: null,
  tb_product_price: null,
  tb_app_common_text: null,
  tb_product_app_text: null,
  tb_app_form_version: null,
  tb_quote_item: null,
  tb_stamp_fee: null,
  tb_price_item: null,
  tb_app_form: null,
  tb_app_alpha: null,
  tb_application_doc: null
};
for (const [name, rows] of Object.entries(tables)) {
  const isSeq = !(name in pk);
  const next = isSeq ? rows.reduce((m, r) => Math.max(m, +r[Object.keys(r)[0]] || 0), 0) + 1 : null;
  fs.writeFileSync(
    path.join(out, name + '.json'),
    JSON.stringify({ table: name, next_id: next, rows }, null, 1) + '\n'
  );
}
console.log('tables', Object.keys(tables).length, 'files', files.length);
