// 서비스 중지 안내 (FR-80): 화면 이동마다 상태를 확인하되 30초 동안은 다시 읽지 않는다(관리자가 저장하면 바로 지움)
import { reactive } from 'vue';
import { api } from '@/api';
export const svcNotice = reactive({ data: null, at: 0 });
export async function loadServiceNotice(force) {
  if (!force && svcNotice.data && Date.now() - svcNotice.at < 30000) return svcNotice.data;
  try {
    svcNotice.data = await api.getServiceNotice();
  } catch (e) {
    svcNotice.data = svcNotice.data || { state: 'OFF' };
  } // 읽지 못하면 막지 않는다
  svcNotice.at = Date.now();
  return svcNotice.data;
}
export function dropServiceNotice() {
  svcNotice.at = 0;
}
