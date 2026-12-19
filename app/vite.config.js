import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
// GitHub Pages: https://jplee0407.github.io/loa-site-ui/app/  (운영에서는 base 를 '/'로)
export default defineConfig({
  base: process.env.VITE_BASE || '/loa-site-ui/app/',
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)), '@seed': fileURLToPath(new URL('../data', import.meta.url)), '@db': fileURLToPath(new URL('../db', import.meta.url)) } },
  server: { fs: { allow: ['..'] } },
  test: { environment: 'jsdom', globals: true }
});
