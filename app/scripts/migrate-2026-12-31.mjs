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

// 견적서 비고 방식 (FR-85): INHERIT는 공통 비고 + 이 물질의 문구다. 0.95.6에서 공통 비고와 합쳐 둔 문구는 앞의 공통 비고를 뗀다(서버의 V30과 같음)
const product = read(path.join(dir, 'tb_product.json')),
  common = read(path.join(dir, 'tb_quote_setting.json')).rows[0];
const trim = text =>
  String(text || '')
    .replaceAll('\r', '')
    .trim();
const splitNote = (mode, own, shared) => {
  if (!mode) return ['INHERIT', trim(own)];
  const front = trim(shared),
    note = trim(own);
  if (mode !== 'CUSTOM' || !front || !(note + '\n').startsWith(front + '\n')) return [mode, own || ''];
  return ['INHERIT', note.slice(front.length).trim()];
};
product.rows = product.rows.map(row => {
  const [mode, note] = splitNote(row.quote_note_mode_cd, row.quote_note, common.common_note),
    change = row.note_same_yn === 'Y' ? row.quote_note : row.quote_note_chg,
    [changeMode, changeNote] = splitNote(row.quote_note_chg_mode_cd, change, common.common_note_chg);
  return {
    ...row,
    quote_note: note,
    quote_note_chg: changeNote,
    note_same_yn: 'N',
    quote_note_mode_cd: mode,
    quote_note_chg_mode_cd: changeMode
  };
});
save('tb_product', product);

for (const name of ['tb_admin_guide_read', 'tb_manual_customer', 'tb_manual_cart_item'])
  if (!fs.existsSync(path.join(dir, name + '.json'))) save(name, seed(name));
console.log('전환 끝');
