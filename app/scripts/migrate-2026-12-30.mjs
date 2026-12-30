// 2026-12-30 데이터 전환: 용도 고르기, 추가금액 따로 고르기, 비발암, 물질별 환경공단 안내, 비화산협 유효기간의 새 칸과 신청서 문구의 오타
// 사용: node app/scripts/migrate-2026-12-30.mjs <데이터 폴더>   — 여러 번 실행해도 같은 결과
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const TYPOS = { 공통제출: '공동제출', '권 한을': '권한을', '화학 물질정보처리시스템': '화학물질정보처리시스템' };
/** 표의 모든 줄에 없는 칸을 채운다 @param {(row: any) => object} missing 칸마다의 처음 값 */
function change(name, missing) {
  const file = path.join(dir, name + '.json'),
    table = JSON.parse(fs.readFileSync(file, 'utf8'));
  table.rows = table.rows.map(row => ({ ...row, ...missing(row), ...row }));
  fs.writeFileSync(file, JSON.stringify(table, null, 1) + '\n');
  console.log(name, table.rows.length + '줄');
}
const order = () => ({ use_kind_cd: null, opt_cu_yn: null }); // 고르기 전의 자료는 비워 둔다
change('tb_cart_item', order);
change('tb_quote_item', order);
change('tb_application', () => ({ use_kind_cd: null }));
change('tb_manual_quote_item', () => ({ use_kind_cd: null }));
change('tb_product', p => ({ noncarc_yn: p.carc_yn === 'Y' ? 'N' : 'Y', keco_note: null }));
change('tb_quote_setting', s => ({ other_valid_period: s.valid_period, other_valid_until_dt: s.valid_until_dt }));

const forms = path.join(dir, 'tb_app_form_version.json');
const fixed = Object.entries(TYPOS).reduce(
  (text, [typo, right]) => text.replaceAll(typo, right),
  fs.readFileSync(forms, 'utf8')
);
fs.writeFileSync(forms, fixed);
