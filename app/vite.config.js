import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { noTestCode, stripTestNotes } from './scripts/no-test-code.mjs';
// GitHub Pages: https://jplee0407.github.io/loa-site-ui/app/  (운영에서는 base 를 '/'로)
// 검색 노출(NFR-01): 운영 주소 VITE_SITE_URL 이 있을 때만 검색 허용. 없으면(테스트 사이트) 모든 화면 noindex
const SITE_URL = (process.env.VITE_SITE_URL || '').replace(/\/+$/, '');
// 운영 빌드(운영 주소가 있을 때)는 서버에 연결하는 설정이 아니면 멈춘다. 빠지면 공개된 테스트 자료로 사이트가 열린다
if (SITE_URL && (process.env.VITE_DATA_MODE !== 'rest' || process.env.VITE_TEST_UI === 'on'))
  throw new Error('운영 빌드에는 VITE_DATA_MODE=rest 가 필요하고 VITE_TEST_UI=on 은 쓸 수 없습니다.');
// 보안 정책(CSP): 이 사이트의 코드·글꼴만 실행한다. 빌드한 화면에만 넣는다(개발 서버는 끼워 넣는 코드를 쓴다).
// 문서와 표가 style 속성을 쓰므로 style만 inline 을 허용한다. 남의 사이트에 끼워 넣지 못하게 하는 frame-ancestors 는 웹서버 머리글로만 된다
const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self'" + (SITE_URL ? '' : ' https://api.github.com https://raw.githubusercontent.com'), "object-src 'self' blob:", "frame-src 'self' blob:", "base-uri 'none'", "form-action 'self'"].join('; ');
const cspHtml = () => ({ name: 'loa-csp', apply: 'build', transformIndexHtml: html => html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">') });
const seoHtml = () => { let base = '/'; return { name: 'loa-seo-html', configResolved: c => { base = c.base; },
  transformIndexHtml: html => { html = html.replaceAll('%BASE%', base); return SITE_URL && process.env.VITE_DEV_SITE !== 'on' ? html : html.replace('</title>', '</title>\n<meta name="robots" content="noindex,nofollow">'); } }; };
export default defineConfig({
  base: process.env.VITE_BASE || '/loa-site-ui/app/',
  // 운영 빌드(npm run build:prod)에서는 테스트 서비스·키·안내 상자를 뺀다
  plugins: [SITE_URL && noTestCode(), vue({ template: { compilerOptions: { nodeTransforms: SITE_URL ? [stripTestNotes] : [] } } }), seoHtml(), cspHtml()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)), '@seed': fileURLToPath(new URL('../data', import.meta.url)), '@db': fileURLToPath(new URL('../db', import.meta.url)) } },
  // /api 는 노트북 서버(loa-site-api)로 넘긴다. 서버에 연결해 띄울 때(npm run dev:server)만 쓰인다
  server: { fs: { allow: ['..'] }, proxy: { '/api': process.env.LOA_API || 'http://127.0.0.1:8080' } },
  // 큰 라이브러리(엑셀·PDF)는 필요할 때만 따로 불러오므로 크기 경고 기준을 올림, 빌드 시간 표는 끔
  build: { outDir: process.env.LOA_OUT_DIR || 'dist', chunkSizeWarningLimit: 1000, rolldownOptions: { checks: { pluginTimings: false } } },
  test: { environment: 'jsdom', globals: true }
});
