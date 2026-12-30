// 서비스 중지 안내 (CFG-11, FR-80, 2026-12-21) — 지금 상태 계산·기본 문구. 화면·서비스·운영 서버가 같은 규칙을 쓴다
// 상태: OFF(사용 안 함) / WAIT(시작 전, 예고 전) / NOTICE(시작 전 예고 기간: 사이트 위쪽 띠) / ACTIVE(중지 중: 구매자·공개 화면 대신 안내) / ENDED(끝남)
// 시각은 'YYYY-MM-DDTHH:mm' (한국 시간) 글자로 비교한다
import { localDt } from './format';
const m16 = v =>
  String(v || '')
    .replace(' ', 'T')
    .slice(0, 16);
/** 지금 상태 (시험 값: rules/service-notice.json)
 * @param {import('./types').ServiceNotice | null} n @param {string} nowStr 'YYYY-MM-DDTHH:mm…'
 * @returns {'OFF'|'WAIT'|'NOTICE'|'ACTIVE'|'ENDED'} */
export function noticeState(n, nowStr) {
  if (!n || n.use_yn !== 'Y' || !n.start_dt) return 'OFF';
  const t = m16(nowStr),
    s = m16(n.start_dt),
    e = m16(n.end_dt);
  if (t < s) {
    const d = new Date(s + ':00');
    d.setDate(d.getDate() - (+n.pre_days || 0));
    const p = localDt(d).slice(0, 16);
    return +n.pre_days > 0 && t >= p ? 'NOTICE' : 'WAIT';
  }
  if (!e || t < e) return 'ACTIVE';
  return 'ENDED';
}
/** 두 사이트의 상태 가운데 먼저 알려야 할 것 @param {string[]} states @returns {string} */
export const mainState = states => ['ACTIVE', 'NOTICE', 'WAIT'].find(state => states.includes(state)) || 'OFF';
const W = ['일', '월', '화', '수', '목', '금', '토'];
// '2026-12-24(목) 02:00' 모양
export function fmtWhen(v) {
  const s = m16(v);
  if (!s) return '';
  const d = new Date(s + ':00');
  return s.slice(0, 10) + '(' + W[d.getDay()] + ') ' + s.slice(11, 16);
}
export function periodText(n) {
  if (!n || !n.start_dt) return '';
  const s = fmtWhen(n.start_dt),
    e = m16(n.end_dt);
  if (!e) return s + ' ~ 작업이 끝나는 대로';
  return s + ' ~ ' + (e.slice(0, 10) === m16(n.start_dt).slice(0, 10) ? e.slice(11, 16) : fmtWhen(e));
}
export const KINDS = { REGULAR: '정기 점검', URGENT: '긴급 점검', MOVE: '서비스 이전', ETC: '기타' };
// 문구 예시 — 관리자가 고를 수 있는 기본 문구(상용 서비스 문구, NFR-13). 고른 뒤 자유롭게 고칠 수 있다
export const ADMIN_PRESETS = {
  REGULAR: {
    title: '관리자 사이트 점검 안내',
    body: '시스템 점검으로 관리자 사이트를 잠시 멈춥니다.\n점검 시간에는 구매요청, 견적 발급, 문의, 상품 등 모든 관리자 업무를 이용하실 수 없습니다.\n점검이 끝나면 다시 로그인해 이용해 주세요.'
  },
  URGENT: {
    title: '관리자 사이트 긴급 점검 안내',
    body: '시스템 안정화를 위해 관리자 사이트의 긴급 점검을 진행하고 있습니다.\n점검 직전에 저장하지 않은 내용은 남아 있지 않을 수 있으니, 점검이 끝난 뒤 다시 확인해 주세요.'
  },
  MOVE: {
    title: '관리자 사이트 이전 안내',
    body: '새 시스템으로 옮기는 동안 관리자 사이트를 잠시 멈춥니다.\n구매요청과 견적, 상품 자료는 그대로 옮겨집니다.'
  },
  ETC: { title: '관리자 사이트 일시 중지 안내', body: '사정으로 관리자 사이트를 잠시 멈춥니다.' }
};
export const PRESETS = {
  REGULAR: {
    title: '서비스 점검 안내',
    body: '더 안정적인 서비스를 위해 시스템 점검을 진행합니다.\n점검 시간에는 물질 검색, 견적, 참조권 구매신청, 마이페이지 등 LOAHUB의 모든 서비스를 이용하실 수 없습니다.\n이용에 불편을 드려 죄송합니다. 점검이 끝나면 바로 다시 이용하실 수 있습니다.'
  },
  URGENT: {
    title: '긴급 점검 안내',
    body: '서비스 안정화를 위해 긴급 점검을 진행하고 있습니다.\n점검 중에는 LOAHUB의 모든 서비스를 이용하실 수 없습니다. 점검 직전에 작성하던 내용은 저장되지 않았을 수 있으니, 점검이 끝난 뒤 다시 확인해 주세요.\n갑작스럽게 이용을 멈추게 되어 죄송합니다. 최대한 빨리 정상화하겠습니다.'
  },
  MOVE: {
    title: '서비스 이전 안내',
    body: 'LOAHUB 서비스를 새 시스템으로 옮기는 동안 잠시 이용을 멈춥니다.\n작업 시간에는 모든 서비스를 이용하실 수 없으며, 회원 정보와 견적·구매 내역은 그대로 옮겨집니다.\n작업이 끝나면 loahub.net 에서 다시 이용하실 수 있습니다.'
  },
  ETC: {
    title: '서비스 일시 중지 안내',
    body: '사정으로 LOAHUB 서비스를 잠시 멈춥니다.\n중지 시간에는 모든 서비스를 이용하실 수 없습니다. 이용에 불편을 드려 죄송합니다.'
  }
};
