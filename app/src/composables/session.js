import { reactive } from 'vue';
import { api } from '@/api';
export const auth = reactive({ user: null });
export async function refreshSession() {
  auth.user = await api.me();
  return auth.user;
}
