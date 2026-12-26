import { createApp } from 'vue';
import { vBizno, vTel, vMobile } from '@/composables/inputMask';
import { vFile } from '@/composables/fileInput';
import App from './App.vue';
import router from './router';
import { usePrintFit } from '@/composables/printFit';
// AG Grid 모양은 AG Grid를 쓰는 화면(components/AgList.vue)이 열릴 때 스스로 넣음(v33 이후 테마 방식) — 다른 화면은 받지 않음
import './styles/font.css';
import './styles/style.css';
import './styles/full.css';
import './styles/base.css';
import { safeNext } from '@/domain/safeNext';
// 새 버전이 배포되면 열려 있던 화면은 옛 파일을 찾다가 실패한다 → 한 번만 자동 새로고침해 새 버전을 받는다
window.addEventListener('vite:preloadError', e => {
  e.preventDefault();
  try {
    if (sessionStorage.getItem('loa.reloaded') === '1') return;
    sessionStorage.setItem('loa.reloaded', '1');
  } catch (x) {}
  location.reload();
});
window.addEventListener('load', () =>
  setTimeout(() => {
    try {
      sessionStorage.removeItem('loa.reloaded');
    } catch (x) {}
  }, 10000)
);
router.onError((err, to) => {
  if (
    /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(err && err.message))
  ) {
    try {
      if (sessionStorage.getItem('loa.reloaded') === '1') return;
      sessionStorage.setItem('loa.reloaded', '1');
    } catch (x) {}
    location.href = router.resolve(safeNext(to.fullPath)).href;
  }
});
usePrintFit();
createApp(App)
  .use(router)
  .directive('bizno', vBizno)
  .directive('tel', vTel)
  .directive('mobile', vMobile)
  .directive('file', vFile)
  .mount(document.body); // 목업 CSS(body > main 등)와 같은 구조가 되도록 body에 바로 그림
