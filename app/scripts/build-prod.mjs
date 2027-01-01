// 운영용 화면 파일 만들기: npm run build:prod → dist-prod/ (할 일 나13)
//   개발서버용: node scripts/build-prod.mjs --dev → dist-dev/. 운영과 똑같고 "개발" 표시와 검색 차단만 다르다 (NFR-11)
//   테스트 사이트용 dist/ 와 따로 만든다. 운영 주소를 바꾸려면 VITE_SITE_URL 을 넣고 실행한다
//   마지막 검사(check-prod.mjs)에 걸리면 만든 폴더를 지우고 실패로 끝난다 → 잘못된 파일을 실수로 올리지 않게
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = process.argv.includes('--dev');
const OUT = DEV ? 'dist-dev' : 'dist-prod';
const env = {
  ...process.env,
  VITE_SITE_URL: process.env.VITE_SITE_URL || (DEV ? 'https://dev.loahub.net' : 'https://loahub.net'),
  VITE_BASE: '/',
  VITE_DATA_MODE: 'rest',
  VITE_TEST_UI: 'off',
  VITE_DEV_SITE: DEV ? 'on' : 'off',
  LOA_OUT_DIR: OUT
};
const out = path.join(app, OUT);
const run = (...args) => spawnSync(process.execPath, args, { cwd: app, env, stdio: 'inherit' }).status === 0;
const removeOut = () => fs.rmSync(out, { recursive: true, force: true });

removeOut();
let done =
  run('node_modules/vite/bin/vite.js', 'build') && run('scripts/seo-files.mjs') && run('scripts/error-pages.mjs');
if (done) {
  fs.rmSync(path.join(out, 'seed'), { recursive: true, force: true }); // 테스트 사이트용 시험 파일
  fs.rmSync(path.join(out, '.prerender-routes.json'), { force: true });
  done = run('--disable-warning=ExperimentalWarning', 'scripts/check-prod.mjs', OUT, ...(DEV ? ['--dev'] : []));
}
if (!done) {
  removeOut();
  console.error((DEV ? '개발서버용' : '운영용') + ' 빌드 실패: 만든 파일을 지웠습니다.');
  process.exit(1);
}
console.log(`${DEV ? '개발서버용' : '운영용'} 빌드 완료: app/${OUT}/ (${env.VITE_SITE_URL})`);
