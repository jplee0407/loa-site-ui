import { ref, onMounted } from 'vue';
import { api } from '@/api';
import { REQ_ST_NM } from '@/domain/format';
export function useAdmin() {
  const me = ref(null);
  const lead = ref(false);
  onMounted(async () => {
    me.value = await api.me();
    lead.value = !!me.value && me.value.role === 'LEAD';
  });
  return { me, lead };
}
// 구매요청 상태 (FR-33): 날인본 대기(신청서 PDF를 내려받고 아직 안 올림) / 접수완료 / 취소(올린 뒤 취소)
export const REQ_ST = {
  UPLOAD_WAIT: { t: REQ_ST_NM.UPLOAD_WAIT, cls: 'wait' },
  RECEIVED: { t: REQ_ST_NM.RECEIVED, cls: 'ok' },
  CANCELED: { t: REQ_ST_NM.CANCELED, cls: 'no' }
};
