// 목업과 같은 body 클래스 (c-blue, admin, fold-foot)
import { onMounted, onUnmounted } from 'vue';
export function useBodyClass(cls) { onMounted(() => { document.body.className = cls; }); onUnmounted(() => { document.body.className = ''; }); }
export function setBodyClass(cls) { document.body.className = cls; }
