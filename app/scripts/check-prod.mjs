// 운영용 화면 파일에 테스트 키·계정·자료가 없는지 검사 (할 일 나13). build:prod 가 마지막에 실행한다
//   따로 실행: node scripts/check-prod.mjs dist-prod
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_KEYS } from '../src/api/secure/testKeys.js';
import { DATA_REPO } from '../src/config.js';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(app, process.argv[2] || 'dist-prod');
const rows = table => JSON.parse(fs.readFileSync(path.join(app, '../data', table + '.json'), 'utf8')).rows;
const columns = (table, ...names) => rows(table).flatMap(r => names.map(n => r[n]));

// 양식 관리 화면의 미리보기 견본에 쓰는 지어낸 회사 이름(Forms.vue)이라 이름만은 허용한다. 사업자등록번호는 찾는다
const SAMPLE_NAMES = ['예시화학(주)'];

// [종류, 찾을 글자들]. 관리자 아이디(lead 등)는 흔한 낱말이라 아이디 대신 안내 문구와 비밀번호 해시로 찾는다
const FORBIDDEN = [
  ['테스트 키', [...Object.values(TEST_KEYS.enc), TEST_KEYS.bidx]],
  ['테스트 계정', ['테스트 계정', 'hong@example.com', 'test01', ...columns('tb_member', 'login_id')]],
  ['시험 비밀번호', ['test1234', ...columns('tb_member', 'pwd_hash'), ...columns('tb_admin', 'pwd_hash')]],
  [
    '테스트 데이터',
    [
      'enc:v1:',
      'loadb:',
      ...columns('tb_company', 'company_nm', 'biz_no'),
      ...columns('tb_admin', 'admin_nm'),
      ...columns('tb_product', 'ke_no'),
      ...columns('tb_quote', 'quote_no'),
      ...columns('tb_notice', 'title')
    ]
  ],
  [
    '데이터 저장소 주소',
    [DATA_REPO.repo, DATA_REPO.owner, 'api.github.com', 'raw.githubusercontent.com', 'github_pat_', 'loa.ghtoken']
  ],
  ['테스트 화면', ['데이터 연결', '테스트 버전', '시험용 번호', 'test-note', '노트북 서버', '../full/']],
  // 개발서버용 파일에는 "개발" 표시만 허용한다
  ...(process.argv.includes('--dev') ? [] : [['개발서버 표시', ['시험용 개발서버']]])
].map(([kind, words]) => [kind, [...new Set(words.filter(w => w && !SAMPLE_NAMES.includes(w)).map(String))]]);

if (!fs.existsSync(path.join(out, 'index.html'))) {
  console.error('검사할 파일이 없습니다: ' + out);
  process.exit(1);
}
const files = fs.readdirSync(out, { recursive: true }).filter(f => fs.statSync(path.join(out, f)).isFile());
const found = files
  .filter(f => /(^|[\\/])seed[\\/]|\.map$/.test(f))
  .map(f => `${f}: 시험 파일이나 원본 코드(.map)는 넣지 않습니다`);
for (const f of files) {
  const text = fs.readFileSync(path.join(out, f), 'utf8');
  for (const [kind, words] of FORBIDDEN)
    for (const w of words) if (text.includes(w)) found.push(`${f}: ${kind} "${w.slice(0, 30)}"`);
}
if (found.length) {
  console.error(`운영용 파일 검사 실패 ${found.length}건\n` + found.join('\n'));
  process.exit(1);
}
const count = FORBIDDEN.reduce((n, [, words]) => n + words.length, 0);
console.log(`운영용 파일 검사 통과: 파일 ${files.length}개에서 금지한 글자 ${count}개를 찾아 0건`);
