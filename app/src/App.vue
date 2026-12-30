<template>
  <router-view />
  <div v-if="ui.toast" class="toast" :class="{ err: ui.toastErr }" role="status">{{ ui.toast }}</div>
</template>
<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ui, toast } from '@/composables/ui';
import { api } from '@/api';
import { auth } from '@/composables/session';
import { SERVER_STATE_EVENT } from '@/api/rest';
import { loadAdminNotice, loadServiceNotice } from '@/composables/serviceNotice';
// 자동 로그아웃 (30분 동안 사용이 없으면, 회원·관리자 공통 — NFR-12)
const router = useRouter(),
  route = useRoute();
let timer = null,
  lastTouch = 0;
function activity() {
  const t = Date.now();
  if (t - lastTouch > 60000) {
    lastTouch = t;
    api.touch().catch(() => {});
  }
}
function goLogin(message) {
  const admin = route.path.startsWith('/admin'),
    name = admin ? 'a-login' : 'login';
  auth.user = null;
  toast(message, true);
  if (route.name !== name) router.push({ name, query: { next: route.fullPath } });
}
// 서버가 알려 준 상태: 다른 기기에서 로그인함·로그인이 풀림·서비스 중지·임시 비밀번호로 로그인함 (서버에 연결했을 때만)
async function onServerState({ detail: { code, message } }) {
  await router.isReady(); // 새로고침 직후에는 어느 화면인지 정해진 뒤에 처리
  const needsLogin = route.matched.some(r => r.meta.member || r.meta.admin || r.name === 'a-new-pw');
  if (code === 'SERVICE_STOP') {
    const admin = route.path.startsWith('/admin');
    await (admin ? loadAdminNotice : loadServiceNotice)(true);
    // 요청 여러 개가 함께 막히면 여러 번 불린다. 이미 안내 화면이면 돌아갈 주소를 덮지 않게 그대로 둔다
    const name = admin ? 'a-maintenance' : 'maintenance';
    if (route.name !== 'a-login' && route.name !== name) router.push({ name, query: { next: route.fullPath } });
  } else if (code === 'PW_CHANGE') {
    const name = route.path.startsWith('/admin') ? 'a-new-pw' : 'new-pw';
    if (route.name !== name) router.push({ name, query: { next: route.fullPath } });
  } else if (code === 'SIGNED_OUT' || needsLogin) goLogin(message);
}
async function check() {
  try {
    const st = await api.idleState();
    if (!st.expired) return;
    goLogin('30분 동안 사용하지 않아 자동으로 로그아웃되었습니다. 다시 로그인해 주세요.');
  } catch (e) {
    /* 확인 실패는 무시 */
  }
}
onMounted(() => {
  ['click', 'keydown'].forEach(e => window.addEventListener(e, activity, { passive: true }));
  window.addEventListener(SERVER_STATE_EVENT, onServerState);
  timer = setInterval(check, 15000);
});
onBeforeUnmount(() => {
  ['click', 'keydown'].forEach(e => window.removeEventListener(e, activity));
  window.removeEventListener(SERVER_STATE_EVENT, onServerState);
  clearInterval(timer);
});
</script>
