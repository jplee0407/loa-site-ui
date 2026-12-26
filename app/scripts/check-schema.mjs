// 파일 DB(data/*.json) ↔ 운영 DDL(db/schema.sql) 일치 검사 (NFR-11). 다르면 실패(exit 1)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sql = fs.readFileSync(path.join(root, 'db/schema.sql'), 'utf8');
const ddl = {};
for (const m of sql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\);/g)) {
  ddl[m[1]] = m[2]
    .split('\n')
    .map(l => l.replace(/--.*$/, '').trim())
    .filter(l => l && !/^(PRIMARY|UNIQUE|FOREIGN|CONSTRAINT)/i.test(l))
    .map(l => l.split(/\s+/)[0]);
}
let bad = 0;
const dir = process.argv[2] || path.join(root, 'data');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
for (const f of files) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const name = f.replace('.json', '');
  if (!ddl[name]) {
    console.log('DDL 없음:', name);
    bad++;
    continue;
  }
  if (t.table !== name) {
    console.log('table 이름 불일치:', f);
    bad++;
  }
  const cols = new Set(ddl[name]);
  t.rows.forEach((r, i) => {
    const k = Object.keys(r);
    const extra = k.filter(x => !cols.has(x)),
      miss = ddl[name].filter(x => !(x in r));
    if (extra.length || miss.length) {
      if (bad < 30) console.log(`${name} 행${i + 1}: 추가 [${extra}] 누락 [${miss}]`);
      bad++;
    }
  });
}
Object.keys(ddl)
  .filter(n => !files.includes(n + '.json'))
  .forEach(n => {
    console.log('파일 없음:', n);
    bad++;
  });
// 표를 더하고 설명 문서에 적지 않으면 실패 (12-26 상무: 문서도 계속 갱신)
const guide = fs.readFileSync(path.join(root, 'docs/dev/data-model.md'), 'utf8');
Object.keys(ddl)
  .filter(n => !new RegExp(`\\b${n}\\b`).test(guide))
  .forEach(n => {
    console.log('docs/dev/data-model.md 에 설명 없음:', n);
    bad++;
  });
console.log(bad ? `불일치 ${bad}건` : `일치: 테이블 ${Object.keys(ddl).length}개`);
process.exit(bad ? 1 : 0);
