// 2026-12-31 데이터 전환: 관리자 사이트의 중지 안내, 공지의 구분 칸, 관리자 매뉴얼을 읽은 기록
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

if (!fs.existsSync(path.join(dir, 'tb_admin_guide_read.json')))
  save('tb_admin_guide_read', seed('tb_admin_guide_read'));
console.log('전환 끝');
