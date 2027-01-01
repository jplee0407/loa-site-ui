// 권한 판정 규칙 (NFR-04·FR-31) — 서비스 함수가 안에서 확인하는 규칙. 운영 서버(Spring Security/Node 미들웨어)도 같은 결과를 내야 한다
// 시험 값: rules/permission.json
//
// 필요 권한(need)
//   MEMBER : 로그인한 회원
//   ADMIN  : 로그인한 관리자 (시스템관리자 SYSTEM·본부장/팀장 LEAD·실무 담당자 STAFF 모두)
//   LEAD   : 본부장/팀장과 시스템관리자 (판매자 정보·담당자 변경·관리자 계정·서비스 중지 안내 등)
//   SYSTEM : 시스템관리자만 (시스템 관리 메뉴, 시스템관리자 계정)
//   OWNER  : 관리자, 또는 그 자료의 주인인 회원 (견적서·신청서 보기 등)

/** @typedef {{type: 'MEMBER'|'ADMIN', id: number, role?: 'SYSTEM'|'LEAD'|'STAFF'} | null} Session */
/** @typedef {'MEMBER'|'ADMIN'|'LEAD'|'SYSTEM'|'OWNER'} Need */
/** @typedef {{code: 'AUTH'|'FORBIDDEN'|'NOT_FOUND', msg: string}} Denied */

/** @type {{MEMBER: Denied, ADMIN: Denied, LEAD: Denied, SYSTEM: Denied}} */
export const DENY = {
  MEMBER: { code: 'AUTH', msg: '로그인 후 이용해 주세요.' },
  ADMIN: { code: 'AUTH', msg: '관리자 로그인 후 이용해 주세요.' },
  LEAD: { code: 'FORBIDDEN', msg: '본부장·팀장 권한이 필요한 기능입니다.' },
  SYSTEM: { code: 'FORBIDDEN', msg: '시스템관리자 권한이 필요한 기능입니다.' }
};

/** 관리자 구분의 이름 (FR-51) @type {Record<string, string>} */
export const ROLE_NM = { SYSTEM: '시스템관리자', LEAD: '본부장/팀장', STAFF: '실무 담당자' };

/** 본부장·팀장의 일을 할 수 있는지. 시스템관리자는 본부장·팀장의 일을 모두 한다
 * @param {string | undefined} role @returns {boolean} */
export const canLead = role => role === 'LEAD' || role === 'SYSTEM';

/** 가격 항목을 고칠 수 있는지 (FR-86, 2026-12-23): 본부장·팀장은 모두, 실무 담당자는 edit_cd 가 ALL 인 항목만
 * @param {string | undefined} role @param {string | undefined} editCd tb_price_item.edit_cd @returns {boolean} */
export const canEditPrice = (role, editCd) => canLead(role) || editCd === 'ALL';

/** 관리자 기능의 판정 @param {Session} s @param {'ADMIN'|'LEAD'|'SYSTEM'} need @returns {Denied | null} */
function adminCheck(s, need) {
  if (!s || s.type !== 'ADMIN') return DENY.ADMIN;
  if (need === 'LEAD') return canLead(s.role) ? null : DENY.LEAD;
  if (need === 'SYSTEM') return s.role === 'SYSTEM' ? null : DENY.SYSTEM;
  return null;
}

/** 허용이면 null, 거절이면 { code, msg }
 * OWNER 거절은 '없음'으로 답한다(남의 문서가 있는지조차 알려 주지 않음)
 * @param {Session} s 지금 로그인 정보 (없으면 null)
 * @param {Need} need
 * @param {number | null} [ownerMemberId] OWNER 판정 때 자료 주인 회원 번호
 * @returns {Denied | null} */
export function accessCheck(s, need, ownerMemberId = null) {
  if (need === 'MEMBER') return s && s.type === 'MEMBER' ? null : DENY.MEMBER;
  if (need === 'ADMIN' || need === 'LEAD' || need === 'SYSTEM') return adminCheck(s, need);
  if (need === 'OWNER')
    return s && (s.type === 'ADMIN' || (s.type === 'MEMBER' && s.id === ownerMemberId))
      ? null
      : /** @type {Denied} */ ({ code: 'NOT_FOUND', msg: '요청하신 자료를 찾을 수 없습니다.' });
  throw new Error('알 수 없는 권한: ' + need);
}
