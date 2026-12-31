// 2026-12-31 데이터 전환: 관리자 사이트의 중지 안내, 공지의 구분 칸, 관리자 매뉴얼을 읽은 기록, 견적서 비고 방식, 수기 발급의 고객사와 카트
// 사용: node app/scripts/migrate-2026-12-31.mjs <데이터 폴더>   — 여러 번 실행해도 같은 결과
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.log('데이터 폴더를 지정해 주세요.');
  process.exit(1);
}
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const seed = name => read(new URL(`../../data/${name}.json`, import.meta.url));
const save = (name, table) => fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(table, null, 1) + '\n');

const notice = read(path.join(dir, 'tb_notice.json'));
notice.rows = notice.rows.map(row => ({ kind_cd: 'GENERAL', ...row }));
save('tb_notice', notice);

const stop = read(path.join(dir, 'tb_service_notice.json')),
  first = seed('tb_service_notice');
stop.rows.push(...first.rows.filter(row => !stop.rows.some(old => old.setting_id === row.setting_id)));
stop.next_id = first.next_id;
save('tb_service_notice', stop);

// 견적서 비고 방식 (FR-85): 물질별 문구가 있던 상품은 견적서 내용이 그대로이게 공통 비고와 합쳐 직접 입력으로 옮긴다
const product = read(path.join(dir, 'tb_product.json')),
  common = read(path.join(dir, 'tb_quote_setting.json')).rows[0];
const trim = text => String(text || '').trim();
const merged = (shared, own) => (trim(own) ? [trim(shared), trim(own)].filter(Boolean).join('\n') : '');
product.rows = product.rows.map(row => {
  if (row.quote_note_mode_cd) return row;
  const note = merged(common.common_note, row.quote_note),
    change = merged(common.common_note_chg, row.note_same_yn === 'Y' ? row.quote_note : row.quote_note_chg);
  return {
    ...row,
    quote_note: note,
    quote_note_chg: change,
    note_same_yn: 'N',
    quote_note_mode_cd: note ? 'CUSTOM' : 'INHERIT',
    quote_note_chg_mode_cd: change ? 'CUSTOM' : 'INHERIT'
  };
});
save('tb_product', product);

for (const name of ['tb_admin_guide_read', 'tb_manual_customer', 'tb_manual_cart_item'])
  if (!fs.existsSync(path.join(dir, name + '.json'))) save(name, seed(name));
console.log('전환 끝');
