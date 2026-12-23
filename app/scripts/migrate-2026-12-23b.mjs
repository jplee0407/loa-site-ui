// 2026-12-23 v0.66 확인 답 반영 데이터 전환: 환경공단 비고(물질별), API 연동 은행명, 소비자 용도 추가금액 권한
// 사용: node app/scripts/migrate-2026-12-23b.mjs <데이터 폴더>   — 여러 번 실행해도 같은 결과. 관리자가 고친 문구는 건드리지 않는다
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const NOW = '2026-12-23T19:00:00';
const file = n => path.join(dir, n + '.json');
const write = (n, t) => fs.writeFileSync(file(n), JSON.stringify(t, null, 1) + '\n');
function fix(n, fn) {
  const t = JSON.parse(fs.readFileSync(file(n), 'utf8')),
    before = JSON.stringify(t);
  const v = fn(t.rows);
  if (JSON.stringify(t) !== before) write(n, t);
  console.log(n, JSON.stringify(t) === before ? '그대로' : '바꿈');
  return v;
}
if (!fs.existsSync(file('tb_fx_bank')))
  write('tb_fx_bank', {
    table: 'tb_fx_bank',
    next_id: 2,
    rows: [{ bank_id: 1, bank_nm: '한국수출입은행', memo: '최초 값', reg_dt: NOW, reg_admin_id: 1 }]
  });
fix('tb_price_item', R => R.forEach(r => r.item_cd === 'CU' && (r.edit_cd = 'ALL')));
fix('tb_product', R => R.forEach(r => 'keco_yn' in r || (r.keco_yn = 'N')));
// 티오이십일 후발등록 공통 비고에서 환경공단 항목(3번과 단서)을 빼고 뒤 번호를 당김 → 양식 새 버전
const OLD3 = '3. ‘시험자료 참조권’ 비용은 구매자가 한국환경공단에',
  OLD3B = '* 단, 한국환경공단에';
const cut = a => {
  const i = a.findIndex(t => t.startsWith(OLD3));
  if (i < 0) return null;
  const n = a[i + 1] && a[i + 1].startsWith(OLD3B) ? 2 : 1;
  return [...a.slice(0, i), ...a.slice(i + n).map(t => t.replace(/^\d+(?=\.)/, d => String(+d - 1)))];
};
const notes = fix('tb_app_common_text', R => {
  const x = R.find(r => r.form_cd === 'TO21' && r.field_cd === 'NOTES'),
    v = x && cut(JSON.parse(x.content_json));
  if (v) x.content_json = JSON.stringify(v);
  return v;
});
if (notes) {
  let from, to;
  fix('tb_app_form', R => {
    const f = R.find(r => r.form_cd === 'TO21');
    from = f.cur_version_no;
    to = ++f.cur_version_no;
    f.upd_dt = NOW;
  });
  fix('tb_app_form_version', R => {
    const b = JSON.parse(R.find(r => r.form_cd === 'TO21' && r.version_no === from).body_json);
    b.b2c = { ...b.b2c, notes };
    R.push({ form_cd: 'TO21', version_no: to, body_json: JSON.stringify(b), reg_dt: NOW, reg_admin_id: 1 });
  });
}
console.log('끝:', dir);
