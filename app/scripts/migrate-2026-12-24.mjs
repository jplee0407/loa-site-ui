// 2026-12-24 v0.77 데이터 전환: 회원마다 복사돼 있던 회사 정보를 tb_company(사업자등록번호마다 한 줄)로 옮김,
// 감사로그에 고친 사람 소속·이름·전후 칸 추가, 쓰지 않는 문의 구분 칸 삭제
// 사용: node app/scripts/migrate-2026-12-24.mjs <데이터 폴더>   — 여러 번 실행해도 같은 결과
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const COMPANY_COLS = [
  'company_nm',
  'ceo_nm',
  'company_size_cd',
  'zip_cd',
  'addr1',
  'addr2',
  'company_tel_no',
  'homepage_url',
  'biz_file_id'
];
const file = n => path.join(dir, n + '.json');
const read = n => JSON.parse(fs.readFileSync(file(n), 'utf8'));
const write = (n, t) => fs.writeFileSync(file(n), JSON.stringify(t, null, 1) + '\n');
const drop = (r, cols) => cols.forEach(c => delete r[c]);

// 문의: 구분이 판매문의가 아닌 행이 있으면 지우지 않고 멈춘다
const inquiry = read('tb_inquiry');
if (inquiry.rows.some(r => (r.kind_cd && r.kind_cd !== 'SALE') || r.buy_from_nm)) {
  console.log('예전 문의 구분이 남아 있어 멈춥니다. 자료를 확인해 주세요.');
  process.exit(1);
}

const member = read('tb_member');
if (!fs.existsSync(file('tb_company'))) {
  // 기준: 정상 회원 중 가장 먼저 가입한 사람(지금까지 가입 화면이 보여 주던 값). 다른 회원과 다르면 알려 준다
  const order = [...member.rows].sort(
    (a, b) => (a.status_cd === 'ACTIVE' ? 0 : 1) - (b.status_cd === 'ACTIVE' ? 0 : 1) || a.member_id - b.member_id
  );
  const companies = [];
  for (const m of order) {
    const c = companies.find(x => x.biz_no === m.biz_no);
    if (c) {
      const other = COMPANY_COLS.filter(k => (c[k] ?? '') !== (m[k] ?? ''));
      if (other.length) console.log(`확인: ${m.biz_no} ${m.login_id} 의 다른 값은 쓰지 않음 → ${other.join(', ')}`);
      continue;
    }
    const info = Object.fromEntries(COMPANY_COLS.map(k => [k, m[k] ?? (k === 'biz_file_id' ? null : '')]));
    companies.push({
      biz_no: m.biz_no,
      ...info,
      reg_dt: m.reg_dt,
      upd_dt: m.reg_dt,
      upd_type_cd: 'MEMBER',
      upd_login_id: m.login_id,
      upd_company_nm: m.company_nm
    });
  }
  write('tb_company', { table: 'tb_company', rows: companies });
  console.log('tb_company', companies.length + '개 회사');
}
member.rows.forEach(r => drop(r, COMPANY_COLS));
write('tb_member', member);
inquiry.rows.forEach(r => drop(r, ['kind_cd', 'buy_from_nm']));
write('tb_inquiry', inquiry);
const log = read('tb_audit_log');
log.rows.forEach(r => ['actor_company_nm', 'actor_nm', 'detail'].forEach(c => (r[c] ??= null)));
write('tb_audit_log', log);
console.log('끝:', dir);
