// 공지 (CFG-10, FR-08, FR-52, FR-53) — 단계 ①은 목록·New 표시만, 나머지는 단계 ④
import { rows, mutate, now } from '../store/db';
import { session, requireAdmin, audit, BizError } from './common';
import { noticeState, KINDS } from '@/domain/serviceNotice';
const day = s => new Date(String(s).slice(0, 10) + 'T00:00:00');
const popupOn = (n, today) =>
  n.popup_yn === 'Y' && !!n.popup_start_dt && day(n.popup_start_dt) <= today && today <= day(n.popup_end_dt);
/** 관리자 사이트에 띄울 팝업. 관리자에게만 준다 (FR-08) */
export async function listAdminPopups() {
  requireAdmin();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return (await rows('tb_notice'))
    .filter(n => n.del_yn === 'N' && n.target_cd === 'ADMIN' && popupOn(n, today))
    .sort((a, b) => b.notice_id - a.notice_id);
}
export async function listNotices() {
  const s = session(),
    member = s && s.type === 'MEMBER',
    today = new Date();
  today.setHours(0, 0, 0, 0);
  return (await rows('tb_notice'))
    .filter(n => n.del_yn === 'N' && (n.target_cd === 'ALL' || (member && n.target_cd === 'MEMBER')))
    .sort((a, b) => b.notice_id - a.notice_id)
    .map(n => ({
      ...n,
      is_new: (today - day(n.reg_dt)) / 86400000 < 3,
      popup_on: popupOn(n, today)
    }));
}
/** 지금 띄울 팝업 공지 */
export const listPopups = async () => (await listNotices()).filter(n => n.popup_on);
export const hasNewNotice = async () => (await listNotices()).some(n => n.is_new);
export async function getNotice({ notice_id }) {
  const list = await listNotices();
  const i = list.findIndex(n => n.notice_id === +notice_id);
  if (i < 0) return null;
  const F = await rows('tb_file');
  const n = list[i];
  const files = String(n.file_ids || '')
    .split(',')
    .filter(Boolean)
    .map(id => F.find(f => f.file_id === +id))
    .filter(Boolean);
  return { ...n, files, prev: list[i + 1] || null, next: list[i - 1] || null };
}

// ---- 서비스 중지 안내 (CFG-11, FR-80, 2026-12-21)
// 누구나 읽음(로그인 전 화면도 확인해야 함). state = 지금 상태(OFF/WAIT/NOTICE/ACTIVE/ENDED). 관리자 정보(수정자)는 돌려주지 않는다
// 운영: 서버가 ACTIVE 동안 구매자·공개 화면 요청에 503 + 안내 화면을 주고, 관리자(/admin, /api/admin)와 이 기능은 통과시킨다
const SITES = { BUYER: { id: 1, nm: '구매자 사이트' }, ADMIN: { id: 2, nm: '관리자 사이트' } };
export const getServiceNotice = () => readNotice(SITES.BUYER);
export const getAdminServiceNotice = () => readNotice(SITES.ADMIN);
async function readNotice(site) {
  const n = (await rows('tb_service_notice')).find(x => x.setting_id === site.id);
  if (!n) return { state: 'OFF' };
  const { upd_admin_id, ...pub } = n;
  return { ...pub, state: noticeState(n, now()) };
}
// 저장: 본부장/팀장만 (사이트 전체를 멈추는 설정이라서). 사용하려면 제목·문구·시작 시각이 있어야 하고, 끝 시각은 시작보다 뒤
export async function saveServiceNotice(input) {
  const s = requireAdmin(true),
    site = SITES[input.site_cd];
  if (!site) throw new BizError('구매자 사이트와 관리자 사이트 가운데 하나를 골라 주세요.');
  const f = { ...input };
  f.title = String(f.title || '').trim();
  f.body = String(f.body || '').trim();
  f.contact = String(f.contact || '').trim();
  f.pre_days = Math.max(0, Math.min(30, parseInt(f.pre_days, 10) || 0));
  if (!KINDS[f.kind_cd]) f.kind_cd = 'ETC';
  if (f.use_yn === 'Y') {
    if (!f.title || !f.body) throw new BizError('제목과 안내 문구를 입력해 주세요.');
    if (!f.start_dt) throw new BizError('중지 시작 일시를 입력해 주세요.');
  }
  if (f.start_dt && f.end_dt && String(f.end_dt) <= String(f.start_dt))
    throw new BizError('중지 끝 일시는 시작 일시보다 뒤로 입력해 주세요.');
  await mutate(
    'tb_service_notice',
    r => {
      let x = r.find(one => one.setting_id === site.id);
      if (!x) {
        x = { setting_id: site.id };
        r.push(x);
      }
      Object.assign(x, {
        use_yn: f.use_yn === 'Y' ? 'Y' : 'N',
        kind_cd: f.kind_cd,
        title: f.title,
        body: f.body,
        contact: f.contact,
        start_dt: f.start_dt || null,
        end_dt: f.end_dt || null,
        pre_days: f.pre_days,
        upd_dt: now(),
        upd_admin_id: s.id
      });
    },
    'service notice'
  );
  await audit(
    'UPDATE',
    '서비스 중지 안내(' +
      site.nm +
      ') ' +
      (f.use_yn === 'Y' ? '사용 ' + (f.start_dt || '') + ' ~ ' + (f.end_dt || '') : '사용 안 함')
  );
  return readNotice(site);
}
