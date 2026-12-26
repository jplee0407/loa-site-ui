// 임시 비밀번호로 로그인한 뒤 새 비밀번호 정하기 (FR-12, FR-58). 구매자·관리자 화면이 함께 쓴다
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api';
import { refreshSession } from '@/composables/session';
import { errMsg, toast } from '@/composables/ui';
import { safeNext } from '@/domain/safeNext';
/** @param {{ save: 'changePassword' | 'changeAdminPassword', home: string, login: string }} where */
export function useNewPassword({ save, home, login }) {
  const router = useRouter(),
    route = useRoute();
  const uid = ref(''),
    password = ref(''),
    again = ref(''),
    err = ref(''),
    busy = ref(false);
  async function submit() {
    err.value = password.value === again.value ? '' : '새 비밀번호가 서로 다릅니다. 다시 입력해 주세요.';
    if (err.value) return;
    busy.value = true;
    try {
      await api[save]({ password: password.value });
      await refreshSession();
      toast('새 비밀번호로 변경했습니다.');
      router.replace(safeNext(route.query.next, home));
    } catch (e) {
      err.value = errMsg(e);
    } finally {
      busy.value = false;
    }
  }
  async function signOut() {
    await api.logout();
    await refreshSession();
    router.replace(login);
  }
  onMounted(async () => {
    uid.value = ((await api.me()) || {}).login_id || '';
  });
  return { uid, password, again, err, busy, submit, signOut };
}
