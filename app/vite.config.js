import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
// GitHub Pages: https://jplee0407.github.io/loa-site-ui/app/  (운영에서는 base 를 '/'로)
// 검색 노출(NFR-01): 운영 주소 VITE_SITE_URL 이 있을 때만 검색 허용. 없으면(테스트 사이트) 모든 화면 noindex
const SITE_URL = (process.env.VITE_SITE_URL || '').replace(/\/+$/, '');
const seoHtml = () => { let base = '/'; return { name: 'loa-seo-html', configResolved: c => { base = c.base; },
  transformIndexHtml: html => { html = html.replaceAll('%BASE%', base); return SITE_URL ? html : html.replace('</title>', '</title>\n<meta name="robots" content="noindex,nofollow">'); } }; };
export default defineConfig({
  base: process.env.VITE_BASE || '/loa-site-ui/app/',
  plugins: [vue(), seoHtml()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)), '@seed': fileURLToPath(new URL('../data', import.meta.url)), '@db': fileURLToPath(new URL('../db', import.meta.url)) } },
  // /api 는 노트북 서버(loa-site-api)로 넘긴다. 서버에 연결해 띄울 때(npm run dev:server)만 쓰인다
  server: { fs: { allow: ['..'] }, proxy: { '/api': 'http://127.0.0.1:8080' } },
  // 큰 라이브러리(엑셀·PDF)는 필요할 때만 따로 불러오므로 크기 경고 기준을 올림, 빌드 시간 표는 끔
  build: { chunkSizeWarningLimit: 1000, rolldownOptions: { checks: { pluginTimings: false } } },
  test: { environment: 'jsdom', globals: true }
});
