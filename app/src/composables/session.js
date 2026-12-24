import { reactive } from 'vue';
import { api } from '@/api';
export const auth = reactive({ user: null });
export async function refreshSession() {
  try {
    auth.user = await api.me();
  } catch (e) {
    if (e.code !== 'SIGNED_OUT') throw e;
    auth.user = null; // 다른 기기에서 로그인함. 안내는 App.vue 가 한다
  }
  return auth.user;
}
