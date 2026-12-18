import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import './styles/mock/style.css';
import './styles/mock/full.css';
import './styles/base.css';
// 새 버전이 배포되면 열려 있던 화면은 옛 파일을 찾다가 실패한다 → 한 번만 자동 새로고침해 새 버전을 받는다
window.addEventListener('vite:preloadError', e => { e.preventDefault(); try { if (sessionStorage.getItem('loa.reloaded') === '1') return; sessionStorage.setItem('loa.reloaded', '1'); } catch (x) {} location.reload(); });
window.addEventListener('load', () => setTimeout(() => { try { sessionStorage.removeItem('loa.reloaded'); } catch (x) {} }, 10000));
router.onError((err, to) => { if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(err && err.message))) { try { if (sessionStorage.getItem('loa.reloaded') === '1') return; sessionStorage.setItem('loa.reloaded', '1'); } catch (x) {} location.hash = to.fullPath; location.reload(); } });
createApp(App).use(router).mount(document.body); // 목업 CSS(body > main 등)와 같은 구조가 되도록 body에 바로 그림
