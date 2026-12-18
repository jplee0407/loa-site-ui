// 로그인 (FR-12, FR-58, FR-60, FR-61). 테스트 단계: 비밀번호 SHA-256, 메일은 tb_mail_log 기록 + 화면 안내
import { rows, mutate, now } from '../store/db';
import { BizError, session, setSession, checkPwd, audit, mail } from './common';
const MAX_FAIL = 5;
export async function memberLogin({ login_id, password }) {
  const m = (await rows('tb_member')).find(r => r.login_id === login_id && r.status_cd === 'ACTIVE');
  if (!m || !(await checkPwd(password, m.pwd_hash))) { await audit('LOGIN_FAIL', 'member:' + login_id, 'FAIL', { type: 'MEMBER', login_id }); throw new BizError('아이디 또는 비밀번호가 맞지 않습니다.'); }
  const s = { type: 'MEMBER', id: m.member_id, login_id: m.login_id, name: m.member_nm, company: m.company_nm };
  setSession(s);
  await mutate('tb_member', r => { const x = r.find(y => y.member_id === m.member_id); x.last_login_dt = now(); }, 'member login');
  await audit('LOGIN', 'member', 'OK', s); return s;
}
export async function adminLogin({ login_id, password }) {
  const a = (await rows('tb_admin')).find(r => r.login_id === login_id);
  if (!a) throw new BizError('아이디 또는 비밀번호가 맞지 않습니다.');
  if (a.status_cd === 'LOCKED') throw new BizError('잠긴 계정입니다. 본부장/팀장에게 잠금 해제를 요청하세요.', 'LOCKED');
  if (!(await checkPwd(password, a.pwd_hash))) { await failAdmin(a); throw new BizError('아이디 또는 비밀번호가 맞지 않습니다.'); }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const exp = new Date(Date.now() + 5 * 60000); const z = x => ('0' + x).slice(-2);
  await mutate('tb_auth_code', (r, nextId) => { r.push({ code_id: nextId(), purpose_cd: 'ADMIN_LOGIN', target_email: a.email, auth_code: code, expire_dt: `${exp.getFullYear()}-${z(exp.getMonth() + 1)}-${z(exp.getDate())}T${z(exp.getHours())}:${z(exp.getMinutes())}:${z(exp.getSeconds())}`, used_yn: 'N', reg_dt: now() }); }, 'auth code');
  await mail('AUTH_CODE', a.email, '[LOA] 관리자 로그인 인증코드', '인증코드: ' + code + ' (5분간 유효)');
  return { need_code: true, email: a.email, test_code: code }; // test_code: 테스트 단계에만 화면 안내 (운영 API 응답에는 없음)
}
async function failAdmin(a) {
  let locked = false;
  await mutate('tb_admin', r => { const x = r.find(y => y.admin_id === a.admin_id); x.fail_cnt = (x.fail_cnt || 0) + 1; if (x.fail_cnt >= MAX_FAIL) { x.status_cd = 'LOCKED'; locked = true; } }, 'admin login fail');
  await audit('LOGIN_FAIL', 'admin:' + a.login_id, 'FAIL', { type: 'ADMIN', login_id: a.login_id });
  if (locked) { await mail('ACCOUNT_LOCK', a.email, '[LOA] 관리자 계정이 잠겼습니다', '비밀번호·인증코드를 5번 틀려 계정을 잠갔습니다.'); throw new BizError('5번 틀려 계정을 잠갔습니다. 본부장/팀장에게 잠금 해제를 요청하세요.', 'LOCKED'); }
}
export async function verifyAdminCode({ login_id, code }) {
  const a = (await rows('tb_admin')).find(r => r.login_id === login_id);
  const c = (await rows('tb_auth_code')).filter(r => r.purpose_cd === 'ADMIN_LOGIN' && r.target_email === a.email && r.used_yn === 'N').pop();
  if (!c || c.auth_code !== String(code).trim() || c.expire_dt < now()) { await failAdmin(a); throw new BizError('인증코드가 맞지 않거나 시간이 지났습니다.'); }
  await mutate('tb_auth_code', r => { r.find(y => y.code_id === c.code_id).used_yn = 'Y'; }, 'auth code used');
  await mutate('tb_admin', r => { const x = r.find(y => y.admin_id === a.admin_id); x.fail_cnt = 0; x.last_login_dt = now(); }, 'admin login');
  const s = { type: 'ADMIN', id: a.admin_id, login_id: a.login_id, name: a.admin_nm, role: a.role_cd };
  setSession(s); await audit('LOGIN', 'admin', 'OK', s); return s;
}
export async function logout() { const s = session(); setSession(null); return { ok: !!s }; }
export async function me() { return session(); }
