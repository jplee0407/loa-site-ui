// 유입 통계 기록 (FR-89): 구매자 화면에 들어온 날마다 한 번 서버에 알린다. 쿠키와 경로 판정은 서버가 한다
import { api } from '@/api';
import { usesServer } from '@/config';
import { localYmd } from '@/domain/format';

const NOT_COUNTED = ['maintenance', 'connect'];
// 화면을 옮기면 주소가 바뀌므로 처음 열릴 때 읽어 둔다
const cameFrom = typeof location === 'undefined' ? {} : readSource();
let sentDay = '';

/** 바로 전 사이트의 이름만 읽는다. 전체 주소와 검색어는 서버에 보내지 않는다 */
function readSource() {
  const utm = new URLSearchParams(location.search).get('utm_source') || '';
  const host = document.referrer ? new URL(document.referrer).hostname : '';
  return { ref_host: host === location.hostname ? '' : host, utm_source: utm };
}

export function recordVisit(to) {
  const today = localYmd(new Date());
  if (!usesServer() || !navigator.cookieEnabled || sentDay === today) return;
  if (to.path.startsWith('/admin') || NOT_COUNTED.includes(to.name)) return;
  sentDay = today;
  api.recordVisit(cameFrom).catch(() => {}); // 통계가 실패해도 화면은 그대로 쓴다
}
