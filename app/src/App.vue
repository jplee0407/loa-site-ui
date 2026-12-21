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
async function check() {
  try {
    const st = await api.idleState();
    if (!st.expired) return;
    const admin = route.path.startsWith('/admin');
    auth.user = null;
    toast('30분 동안 사용하지 않아 자동으로 로그아웃되었습니다. 다시 로그인해 주세요.', true);
    router.push({ name: admin ? 'a-login' : 'login', query: { next: route.fullPath } });
  } catch (e) {
    /* 확인 실패는 무시 */
  }
}
onMounted(() => {
  ['click', 'keydown'].forEach(e => window.addEventListener(e, activity, { passive: true }));
  timer = setInterval(check, 15000);
});
onBeforeUnmount(() => {
  ['click', 'keydown'].forEach(e => window.removeEventListener(e, activity));
  clearInterval(timer);
});
</script>
