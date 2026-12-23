// 2026-12-23 견적서 회의 반영 데이터 전환 (FR-83~87): 새 가격 항목, 등록 구분·용도 수·소비자 용도, 비고 두 칸, 변경등록 수입인지·양식, 환율 출처
// 사용: node app/scripts/migrate-2026-12-23.mjs <데이터 폴더>   (data 또는 ../loa-site-data) — 여러 번 실행해도 같은 결과
// 이미 있는 값·관리자가 고친 양식은 덮어쓰지 않는다(티오이십일 양식은 새 버전을 더하고 예전 버전은 남김)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptRows, decryptRows } from '../src/api/secure/fieldCrypto.js';
import { TEST_KEYS } from '../src/api/secure/testKeys.js';
const here = path.dirname(fileURLToPath(import.meta.url)),
  dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const MAP = JSON.parse(fs.readFileSync(path.join(here, '../../db/crypto-columns.json'), 'utf8'));
const FORMS = JSON.parse(fs.readFileSync(path.join(here, 'forms-2026-12-23.json'), 'utf8'));
const NOW = '2026-12-23T17:00:00';
async function fix(name, fn) {
  const p = path.join(dir, name + '.json');
  const t = JSON.parse(fs.readFileSync(p, 'utf8'));
  const before = JSON.stringify(t);
  await fn(t.rows, t);
  const same = JSON.stringify(t) === before;
  if (!same) fs.writeFileSync(p, JSON.stringify(t, null, 1) + '\n');
  console.log(name, same ? '그대로' : '바꿈', t.rows.length + '줄');
}
/** 없는 칸만 채움 */
const add = (r, o) => Object.keys(o).forEach(k => k in r || (r[k] = o[k]));

// 1) 가격 항목. form_yn = 신청서 표에 나오는 항목, edit_cd = LEAD 본부장·팀장만 / ALL 실무 담당자도
const it = (cd, grp, nm, ton, band, need, edit) => ({
  item_cd: cd,
  item_grp: grp,
  item_nm: nm,
  tonnage_txt: ton,
  band_no: band,
  need_cd: need,
  form_yn: 'N',
  edit_cd: edit
});
const TON = ['1톤 이상-10톤 미만', '10톤 이상-100톤 미만', '100톤 이상-1,000톤 미만', '1,000톤 이상'];
const NEW_ITEMS = [
  ...TON.map((t, i) => it('G' + i, 1, '정부생산자료 참조권', t, i, 'BAND', 'ALL')),
  it('ETC', 1, '별도 시험 비용(고분자 특성, 물리화학적 특성 등)', '-', null, 'REQUIRED', 'ALL'),
  it('EXPC', 2, '노출평가(발암, 용도당)', '10톤 이상', null, 'OPTIONAL', 'LEAD'),
  it('ADD', 2, '용도 추가(비발암, 용도당)', '10톤 이상', null, 'OPTIONAL', 'ALL'),
  it('ADDC', 2, '용도 추가(발암, 용도당)', '10톤 이상', null, 'OPTIONAL', 'ALL'),
  it('REEXP', 2, '위해성 자료 재작성(비발암, 용도당)', '10톤 이상', null, 'OPTIONAL', 'ALL'),
  it('REEXPC', 2, '위해성 자료 재작성(발암, 용도당)', '10톤 이상', null, 'OPTIONAL', 'ALL'),
  it('CU', 2, '소비자 용도 추가금액(용도당)', '10톤 이상', null, 'OPTIONAL', 'LEAD'),
  it('REDOC', 2, '변경등록 서류 작성대행', '-', null, 'OPTIONAL', 'LEAD'),
  it('F26', 2, '별지 26호 서식 작성(용도당)', '-', null, 'OPTIONAL', 'ALL')
];
await fix('tb_price_item', R => {
  R.forEach(r => add(r, { form_yn: 'Y', edit_cd: 'LEAD' }));
  NEW_ITEMS.forEach((n, i) => {
    if (!R.some(r => r.item_cd === n.item_cd)) R.push({ ...n, sort_ord: 10 + i });
  });
});
// 2) 상품: 발암·간소화, 비고 두 칸. 비고에서 이제 쓰지 않는 문장(용도당 α 금액, 외화 안내)은 뺀다 — 금액은 견적서 표에, 환율은 자동 줄에 나옴
let sale = [];
await fix('tb_product', R => {
  R.forEach(r => {
    add(r, { carc_yn: 'N', simple_yn: 'N', quote_note_chg: '', note_same_yn: 'N' });
    r.quote_note = String(r.quote_note || '')
      .split('\n')
      .filter(l => !/노출 시나리오 작성\(α\)/.test(l) && !/시험자료 참조권은 (유로|달러)/.test(l))
      .join('\n');
  });
  sale = R.filter(r => r.sale_yn === 'Y').map(r => r.product_id);
});
// 3) 가격: 판매물질에 새 항목 테스트(더미) 금액. 이미 금액이 있으면 그대로
const DUMMY = {
  G0: 200000, G1: 400000, G2: 600000, G3: 800000, ETC: null,
  EXP: 3000000, EXPC: 3500000, ADD: 3000000, ADDC: 3500000, REEXP: 1500000, REEXPC: 2000000,
  CU: 1000000, REDOC: 500000, F26: 200000
}; // prettier-ignore
await fix('tb_product_price', async (R, t) => {
  const plain = await decryptRows(
    MAP,
    TEST_KEYS,
    'tb_product_price',
    R.map(r => ({ ...r }))
  );
  let n = 0;
  sale.forEach(id => {
    const done = plain.some(r => r.product_id === id && r.item_cd === 'F26'); // 이미 전환한 상품은 관리자가 비운 금액을 다시 채우지 않음
    if (done) return;
    Object.keys(DUMMY).forEach(cd => {
      const x = plain.find(r => r.product_id === id && r.item_cd === cd);
      if (!x) plain.push({ product_id: id, item_cd: cd, currency_cd: 'KRW', price_amt: DUMMY[cd] });
      else if (x.price_amt == null) Object.assign(x, { currency_cd: 'KRW', price_amt: DUMMY[cd] });
    });
    n++;
  });
  if (n) t.rows = await encryptRows(MAP, TEST_KEYS, 'tb_product_price', plain);
});
// 4) 견적 조건·수입인지·환율
await fix('tb_quote_setting', R =>
  R.forEach(r => {
    if (r.common_note === '※ 부가세는 별도입니다. 전자수입인지(행정수수료)는 부가세 대상이 아닙니다.')
      r.common_note =
        '※ 부가세는 별도입니다. 정부수입인지는 부가세 대상이 아닙니다.\n※ 정부수입인지는 직접 구입해 제공하시거나, 구매대행을 의뢰하시면 부가세를 포함해 청구합니다.';
    add(r, {
      common_note_chg:
        '※ 본 견적은 변경등록 비용이며, 톤수 상향의 참조권 비용은 기등록 톤수구간의 비용을 뺀 금액입니다.\n※ 협의체 운영비용과 참조권 판매 행정비용은 다시 청구하지 않습니다.\n※ 부가세는 별도입니다. 정부수입인지(변경등록)는 직접 구입해 제공하시거나, 구매대행을 의뢰하시면 부가세를 포함해 청구합니다.'
    });
  })
);
const CHG_FEE = { SMALL: 10000, MEDIUM: 25000, LARGE: 50000 };
await fix('tb_stamp_fee', R => R.forEach(r => add(r, { chg_fee_amt: CHG_FEE[r.company_size_cd] })));
await fix('tb_fx_rate', R => R.forEach(r => add(r, { src_nm: '한국수출입은행' })));
// 5) 거래: 예전 줄은 모두 후발등록, 용도 1개, 소비자 용도 없음, 별지 26호 없음, 수입인지 포함
const ORDER = { reg_cd: 'NEW', from_band_no: null, use_cnt: 1, cu_yn: 'N', opt_f26_yn: 'N', opt_stamp_yn: 'Y' };
await fix('tb_cart_item', R => R.forEach(r => add(r, ORDER)));
await fix('tb_quote_item', R => R.forEach(r => add(r, ORDER)));
await fix('tb_application', R =>
  R.forEach(r => add(r, { reg_cd: 'NEW', from_band_no: null, use_cnt: 1, buyer_type_cd: 'NONPARTY' }))
);
// 6) 워터마크 원본(가운데 하나로 넣는 로고)과 신청서 양식 4종
const WM = {};
await fix('tb_file', (R, t) =>
  ['kcia', 'to21'].forEach(k => {
    const nm = 'wm2-' + k + '.png',
      sp = 'files/' + nm;
    let f = R.find(r => r.storage_path === sp);
    const src = path.join(here, '../../data/files', nm),
      dst = path.join(dir, sp);
    if (path.resolve(src) !== path.resolve(dst) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
    if (!f) {
      f = {
        file_id: t.next_id++,
        file_nm: nm,
        mime_type: 'image/png',
        file_size: fs.statSync(src).size,
        storage_path: sp,
        reg_dt: NOW
      };
      R.push(f);
    }
    WM[k] = f.file_id;
  })
);
const ADDF = [
  ['KCIA_CHG', '화산협 양식(변경등록)', '규약당사자', '(KCIA) 톤수상향 참조권 구매 신청서.docx', 'kcia'],
  ['TO21_CHG', '티오이십일 양식(변경등록)', '협약당사자', '(TO21) 톤수상향 참조권 구매 신청서.docx', 'to21']
];
let newTo21 = 0;
await fix('tb_app_form', R => {
  if (R.some(r => r.form_cd === 'KCIA_CHG')) return;
  R.forEach(r => {
    r.watermark_file_id = WM[r.form_cd === 'KCIA' ? 'kcia' : 'to21'];
    if (r.form_cd === 'TO21') newTo21 = ++r.cur_version_no;
    r.upd_dt = NOW;
  });
  ADDF.forEach(([form_cd, form_nm, party_nm, src_file_nm, w]) =>
    R.push({ form_cd, form_nm, party_nm, cur_version_no: 1, src_file_nm, watermark_file_id: WM[w], upd_dt: NOW })
  );
});
const ver = (fc, no) => ({
  form_cd: fc,
  version_no: no,
  body_json: JSON.stringify({
    ...FORMS[fc].body,
    b2c: { foot: '', notes: FORMS[fc].notes, alpha: FORMS[fc].alpha.toLowerCase() }
  }),
  reg_dt: NOW,
  reg_admin_id: 1
});
await fix('tb_app_form_version', R => {
  if (newTo21) R.push(ver('TO21', newTo21));
  ADDF.forEach(([fc]) => R.some(r => r.form_cd === fc) || R.push(ver(fc, 1)));
});
await fix('tb_app_form_src', (R, t) =>
  ADDF.forEach(([fc, , , nm]) => {
    if (!R.some(r => r.form_cd === fc))
      R.push({ src_id: t.next_id++, form_cd: fc, file_id: null, file_nm: nm, reg_dt: NOW, reg_admin_id: 1 });
  })
);
await fix('tb_app_common_text', R => {
  const set = fc =>
    [
      ['FOOT', ''],
      ['NOTES', FORMS[fc].notes],
      ['ALPHA', FORMS[fc].alpha]
    ].forEach(([field_cd, v]) => {
      const x = R.find(r => r.form_cd === fc && r.field_cd === field_cd);
      if (x) x.content_json = JSON.stringify(v);
      else R.push({ form_cd: fc, field_cd, content_json: JSON.stringify(v) });
    });
  if (newTo21) set('TO21');
  ADDF.forEach(([fc]) => R.some(r => r.form_cd === fc) || set(fc));
});
const ALPHA = [
  ['TO', '티오이십일(비발암·발암)', ['① 비발암물질인 경우, 등록하려는 용도당 : α = 300만원', '② 발암물질인 경우, 등록하려는 용도당 : α = 400만원']],
  ['TOC', '티오이십일(변경등록)', ['비발암물질인 경우 (α) : 300만원 (부가세 별도)']]
]; // prettier-ignore
await fix('tb_app_alpha', R =>
  ALPHA.forEach(([alpha_cd, alpha_nm, l]) => {
    if (!R.some(r => r.alpha_cd === alpha_cd)) R.push({ alpha_cd, alpha_nm, lines_json: JSON.stringify(l) });
  })
);
console.log('끝:', dir);
