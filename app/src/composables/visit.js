// 유입 통계 기록 (FR-89): 구매자 화면에 들어온 날마다 한 번 서버에 알린다. 쿠키와 경로 판정은 서버가 한다
import { api } from '@/api';
import { usesServer } from '@/config';
import { localYmd } from '@/domain/format';
import { arrivalOf } from '@/domain/traffic';

const NOT_COUNTED = ['maintenance', 'connect'];
// 화면을 옮기면 주소가 바뀌므로 처음 열릴 때 읽어 둔다
let cameFrom = typeof location === 'undefined' ? {} : readSource();
let sentDay = '';

function readSource() {
  const [opened] = performance.getEntriesByType('navigation');
  return arrivalOf({
    referrer: document.referrer,
    url: location.href,
    isNew: !opened || opened.type === 'navigate' || opened.type === 'prerender'
  });
}

export function recordVisit(to) {
  const today = localYmd(new Date());
  if (!usesServer() || !navigator.cookieEnabled || sentDay === today) return;
  if (to.path.startsWith('/admin') || NOT_COUNTED.includes(to.name)) return;
  sentDay = today;
  api.recordVisit(cameFrom).catch(() => {}); // 통계가 실패해도 화면은 그대로 쓴다
  cameFrom = { ref_host: '', ref_url: '', utm_source: '' }; // 열어 둔 채 날이 바뀐 것은 다시 들어온 것이 아니다
}
