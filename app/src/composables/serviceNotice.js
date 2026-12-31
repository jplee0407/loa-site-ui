// 서비스 중지 안내 (FR-80): 구매자 사이트와 관리자 사이트를 따로 둔다
// 화면 이동마다 상태를 확인하되 30초 동안은 다시 읽지 않는다(관리자가 저장하면 바로 지움)
import { reactive } from 'vue';
import { api } from '@/api';

export const svcNotice = reactive({ data: null, at: 0 });
export const adminNotice = reactive({ data: null, at: 0 });

/** 앱 서버가 꺼져 웹서버가 대신 답했는지. Apache는 503으로 답하는데, 앱이 스스로 낸 503에는 오류 이름(code)이 있다 */
export const isServerDown = e => [502, 504].includes(e.status) || (e.status === 503 && !e.code);

/** 처음 열 때 서버가 꺼져 있으면 정적 안내로 옮긴다. 쓰던 중이면 입력한 내용이 사라지지 않게 그대로 둔다 */
async function load(kept, read, force, downPage) {
  if (!force && kept.data && Date.now() - kept.at < 30000) return kept.data;
  try {
    kept.data = await read();
  } catch (e) {
    if (!kept.data && isServerDown(e)) location.replace(import.meta.env.BASE_URL + downPage);
    kept.data = kept.data || { state: 'OFF' };
  } // 읽지 못하면 막지 않는다
  kept.at = Date.now();
  return kept.data;
}
export const loadServiceNotice = force => load(svcNotice, () => api.getServiceNotice(), force, 'service-down.html');
export const loadAdminNotice = force =>
  load(adminNotice, () => api.getAdminServiceNotice(), force, 'service-down-admin.html');
export function dropServiceNotice() {
  svcNotice.at = 0;
  adminNotice.at = 0;
}
