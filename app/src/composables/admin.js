import { ref, onMounted } from 'vue'; import { api } from '@/api';
export function useAdmin() { const me = ref(null); const lead = ref(false); onMounted(async () => { me.value = await api.me(); lead.value = !!me.value && me.value.role === 'LEAD'; }); return { me, lead }; }
// 구매요청 상태 (FR-33): 날인본 대기(신청서 PDF를 내려받고 아직 안 올림) / 접수완료 / 취소(올린 뒤 취소)
export const REQ_ST = { UPLOAD_WAIT: { t: '날인본 대기', cls: 'wait' }, RECEIVED: { t: '접수완료', cls: 'ok' }, CANCELED: { t: '취소', cls: 'no' } };
export const inRange = (d, a, b) => { d = String(d || '').slice(0, 10); return (!a || d >= a) && (!b || d <= b); };
