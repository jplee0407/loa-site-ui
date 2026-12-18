// 공지 (CFG-10, FR-08, FR-52, FR-53) — 단계 ①은 목록·New 표시만, 나머지는 단계 ④
import { rows } from '../store/db';
import { session } from './common';
const day = s => new Date(String(s).slice(0, 10) + 'T00:00:00');
export async function listNotices() {
  const s = session(), member = s && s.type === 'MEMBER', today = new Date(); today.setHours(0, 0, 0, 0);
  return (await rows('tb_notice')).filter(n => n.del_yn === 'N' && (n.target_cd === 'ALL' || member)).sort((a, b) => b.notice_id - a.notice_id)
    .map(n => ({ ...n, is_new: (today - day(n.reg_dt)) / 86400000 < 3, popup_on: n.popup_yn === 'Y' && n.popup_start_dt && day(n.popup_start_dt) <= today && today <= day(n.popup_end_dt) }));
}
