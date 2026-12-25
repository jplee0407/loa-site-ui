// 관리자의 부서. 상품의 담당팀으로도 보이므로 정해진 이름만 쓴다 (FR-41). 서버의 admin/Team.java와 같다
export const TEAMS = ['화학규제본부', '승인대응팀', '규제대응팀', '등록대응팀'];

/** 비우거나, 목록에 있거나, 예전에 저장한 그대로일 때만 받는다. @param {string} team @param {string} [saved] */
export const teamOk = (team, saved) => !team || TEAMS.includes(team) || team === saved;
