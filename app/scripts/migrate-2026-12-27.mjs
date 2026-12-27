// 2026-12-27 데이터 전환: 후발등록 신청서 2종(KCIA, TO21)의 문구를 현업 원본 Word와 맞춘 새 버전을 더한다 (FR-49)
// 사용: node app/scripts/migrate-2026-12-27.mjs <데이터 폴더>   — 여러 번 실행해도 같은 결과
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const TODAY = '2026-12-27T00:00:00';
const forms = JSON.parse(fs.readFileSync(new URL('forms-2026-12-27.json', import.meta.url), 'utf8'));
const file = name => path.join(dir, name + '.json');
const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const write = (name, table) => fs.writeFileSync(file(name), JSON.stringify(table, null, 1) + '\n');

const form = read('tb_app_form');
const version = read('tb_app_form_version');
for (const [form_cd, body] of Object.entries(forms.body)) {
  const body_json = JSON.stringify(body);
  const own = version.rows.filter(v => v.form_cd === form_cd);
  const row = form.rows.find(f => f.form_cd === form_cd);
  if (own.find(v => v.version_no === row.cur_version_no).body_json === body_json) continue;
  const version_no = Math.max(...own.map(v => v.version_no)) + 1;
  version.rows.push({ form_cd, version_no, body_json, reg_dt: TODAY, reg_admin_id: 1 });
  Object.assign(row, { cur_version_no: version_no, upd_dt: TODAY });
  console.log(form_cd, 'v' + version_no);
}
write('tb_app_form', form);
write('tb_app_form_version', version);

const common = read('tb_app_common_text');
const setText = (field_cd, value) =>
  (common.rows.find(c => c.form_cd === 'KCIA' && c.field_cd === field_cd).content_json = JSON.stringify(value));
setText('FOOT', forms.KCIA_FOOT);
setText('NOTES', forms.KCIA_NOTES);
write('tb_app_common_text', common);
