// 빌드 전 준비: 로컬 모드용 초기 파일(data/files)을 public/seed/files 로 복사
// (2026-12-19부터 디자인 CSS·이미지는 앱 안 src/styles/, public/img/ 가 원본. 목업 site/ 에서 가져오지 않음)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../..');
const src = path.join(root, 'data/files'),
  dst = path.join(here, '../public/seed/files');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
console.log('seed files copied');
