import { ref, onMounted } from 'vue';
import { api } from '@/api';
import { canLead } from '@/domain/permission';
import { REQ_ST_NM } from '@/domain/format';
export function useAdmin() {
  const me = ref(null);
  const lead = ref(false);
  onMounted(async () => {
    me.value = await api.me();
    lead.value = !!me.value && canLead(me.value.role);
  });
  return { me, lead };
}
// 구매요청 상태 (FR-33): 날인본 대기(신청서 PDF를 내려받고 아직 안 올림) / 접수완료 / 취소(올린 뒤 취소)
export const REQ_ST = {
  UPLOAD_WAIT: { t: REQ_ST_NM.UPLOAD_WAIT, cls: 'wait' },
  RECEIVED: { t: REQ_ST_NM.RECEIVED, cls: 'ok' },
  CANCELED: { t: REQ_ST_NM.CANCELED, cls: 'no' }
};
// 신청서 양식 이름 (FR-87): 화산협·티오이십일 × 후발등록·변경등록
export const FORM_NM = {
  KCIA: '화산협 양식',
  TO21: '티오이십일 양식',
  KCIA_CHG: '화산협 변경등록 양식',
  TO21_CHG: '티오이십일 변경등록 양식'
};
