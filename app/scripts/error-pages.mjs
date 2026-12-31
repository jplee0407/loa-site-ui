// 웹서버(Apache)가 직접 보여 주는 오류 안내 화면 만들기 (npm run build 와 build:prod 가 자동 실행, NFR-13)
//   앱이나 화면 파일이 답하지 못할 때만 쓴다. 오류 번호와 프로그램 이름은 넣지 않는다.
//   모양은 점검 화면(public/service-down.html)의 <style>을 그대로 써서 두 화면이 어긋나지 않게 한다.
//   웹서버 설정은 loa-site-api/ops/container/web/httpd.conf
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(app, process.env.LOA_OUT_DIR || 'dist', 'error');
const HOME = process.env.VITE_BASE || '/loa-site-ui/app/';
const downPage = fs.readFileSync(path.join(app, 'public', 'service-down.html'), 'utf8');
const style = downPage.match(/<style>[\s\S]*?<\/style>/)[0];
const contact = downPage.match(/<p class="contact">[\s\S]*?<\/p>/)[0];

const PAGES = {
  'bad-request': {
    title: '요청을 처리할 수 없습니다',
    body: '주소가 잘못되었거나 너무 깁니다.<br>주소를 다시 확인하시거나 처음 화면에서 다시 이용해 주세요.'
  },
  forbidden: {
    title: '이용할 수 없는 화면입니다',
    body: '이 화면을 볼 수 있는 권한이 없습니다.<br>계속 이용하셔야 한다면 아래 연락처로 문의해 주세요.'
  },
  'not-found': {
    title: '페이지를 찾을 수 없습니다',
    body: '요청하신 페이지가 없거나 주소가 바뀌었습니다.<br>주소를 다시 확인하시거나 처음 화면에서 다시 이용해 주세요.'
  },
  'too-large': {
    title: '파일이 너무 큽니다',
    body: '한 번에 보낼 수 있는 크기를 넘었습니다.<br>파일의 크기나 개수를 줄여 다시 올려 주세요.'
  },
  'server-error': {
    title: '잠시 후 다시 이용해 주세요',
    body: '일시적인 오류로 화면을 보여 드리지 못했습니다.<br>같은 안내가 계속 나오면 아래 연락처로 문의해 주세요.'
  }
};

const ICON =
  '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/></svg>';

const pageOf = ({ title, body }) => `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title} | LOAHUB</title>
${style}
</head><body>
<div class="card">
  <div class="ico" aria-hidden="true">${ICON}</div>
  <h1>${title}</h1>
  <p class="body" style="text-align:center;word-break:keep-all">${body}</p>
  ${contact}
  <a class="btn" href="${HOME}">처음 화면으로</a>
</div>
<p class="foot">LOAHUB · ㈜티오이십일 · loahub.net</p>
</body></html>
`;

fs.mkdirSync(outDir, { recursive: true });
for (const [name, page] of Object.entries(PAGES)) fs.writeFileSync(path.join(outDir, name + '.html'), pageOf(page));
console.log(`오류 안내 화면 ${Object.keys(PAGES).length}개: ${path.relative(app, outDir)}`);
