// 로컬 모드용: data/files(로고·직인 등)를 public/seed/files 로 복사
import fs from 'node:fs'; import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname);
const src = path.resolve(here, '../../data/files'), dst = path.resolve(here, '../public/seed/files');
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
console.log('seed files copied:', fs.readdirSync(dst).length);
