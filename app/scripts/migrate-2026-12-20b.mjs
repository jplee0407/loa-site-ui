// 2026-12-20 데이터 구조 변경: tb_admin.upd_dt(최근 갱신일), tb_mail_log.req_type_cd·req_id(요청자) 칸 추가
// 사용: node app/scripts/migrate-2026-12-20b.mjs <데이터 폴더>   (data/ 또는 ../loa-site-data) — 여러 번 실행해도 같은 결과
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const SYS = ['AUTH_CODE', 'ACCOUNT_LOCK', 'FIND_ID', 'RESET_PWD'];
function fix(name, fn) {
  const p = path.join(dir, name + '.json');
  const t = JSON.parse(fs.readFileSync(p, 'utf8'));
  let n = 0;
  t.rows.forEach(r => {
    if (fn(r)) n++;
  });
  fs.writeFileSync(p, JSON.stringify(t, null, 1) + '\n');
  console.log(name, '바꾼 줄', n, '/', t.rows.length);
}
fix('tb_admin', r => {
  if ('upd_dt' in r) return false;
  r.upd_dt = null;
  return true;
});
fix('tb_mail_log', r => {
  if ('req_type_cd' in r) return false;
  r.req_type_cd = SYS.includes(r.mail_kind_cd) ? 'SYSTEM' : null;
  r.req_id = null;
  return true;
});
