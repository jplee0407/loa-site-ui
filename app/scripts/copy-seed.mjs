// 빌드 전 준비: ① 목업 디자인(CSS·이미지)을 그대로 가져옴 → 화면이 목업과 같게 유지 ② 로컬 모드용 초기 파일 복사
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
cp(path.join(root, 'site/assets/style.css'), path.join(here, '../src/styles/mock/style.css'));
cp(path.join(root, 'site/full/assets/full.css'), path.join(here, '../src/styles/mock/full.css'));
for (const f of fs.readdirSync(path.join(root, 'site/assets/img'))) cp(path.join(root, 'site/assets/img', f), path.join(here, '../public/img', f));
const src = path.join(root, 'data/files'), dst = path.join(here, '../public/seed/files');
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
console.log('mock css/img + seed files copied');
