// 데이터 보안 전환 (12-19): 평문 파일 DB → 암호화 칸·검색용 지문·새 비밀번호 형식
// 사용: node scripts/secure-data.mjs <데이터 폴더>   예) node scripts/secure-data.mjs ../data   /   node scripts/secure-data.mjs ../../loa-site-data
// 여러 번 실행해도 안전하다(이미 암호화된 값은 건너뜀). 운영 이관 때 같은 규칙으로 DB 값을 바꾸면 된다 (docs/dev/security.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptRows } from '../src/api/secure/fieldCrypto.js';
import { TEST_KEYS } from '../src/api/secure/testKeys.js';
import { verifyPassword, hashPassword, needsRehash } from '../src/api/secure/crypto.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || path.join(here, '../../data'));
const MAP = JSON.parse(fs.readFileSync(path.join(here, '../../db/crypto-columns.json'), 'utf8'));
const TEST_PW = 'test1234!'; // 테스트 계정 공통 비밀번호 (AGENTS.md 7장) — 이 비밀번호인 예전 형식만 새 형식으로 바꿈. 나머지는 로그인할 때 바뀜
const read = n => {
  const f = path.join(dir, n + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const write = (n, t) => fs.writeFileSync(path.join(dir, n + '.json'), JSON.stringify(t, null, 1) + '\n');
const tables = new Set([...Object.keys(MAP.columns), ...Object.keys(MAP.blind_index), 'tb_code']);
let changed = 0;
for (const n of tables) {
  const t = read(n);
  if (!t) {
    console.log('없음', n);
    continue;
  }
  const before = JSON.stringify(t);
  if (n === 'tb_member' || n === 'tb_admin')
    for (const r of t.rows) {
      if (n === 'tb_member' && r.fail_cnt == null) r.fail_cnt = 0;
      if (needsRehash(r.pwd_hash) && (await verifyPassword(TEST_PW, r.pwd_hash)))
        r.pwd_hash = await hashPassword(TEST_PW);
    }
  if (n === 'tb_member') {
    // 칸 순서를 DDL 과 맞춤 (보기 좋게)
    t.rows = t.rows.map(r => {
      const o = {};
      for (const k of Object.keys(r)) {
        o[k] = r[k];
        if (k === 'email') o.email_bidx = r.email_bidx ?? null;
        if (k === 'status_cd') o.fail_cnt = r.fail_cnt ?? 0;
      }
      return o;
    });
  }
  if (n === 'tb_code' && !t.rows.some(r => r.code_grp === 'MEMBER_STATUS' && r.code === 'LOCKED')) {
    const i = t.rows.findIndex(r => r.code_grp === 'MEMBER_STATUS' && r.code === 'WITHDRAWN');
    t.rows.splice(i, 0, { code_grp: 'MEMBER_STATUS', code: 'LOCKED', code_nm: '잠금', sort_ord: 2, use_yn: 'Y' });
    t.rows[i + 1].sort_ord = 3;
  }
  t.rows = await encryptRows(MAP, TEST_KEYS, n, t.rows);
  if (JSON.stringify(t) !== before) {
    write(n, t);
    changed++;
    console.log('바꿈', n, t.rows.length + '행');
  }
}
console.log(dir, '—', changed ? changed + '개 파일 바꿈' : '바꿀 것 없음');
