// 로그인 (FR-12, FR-58, FR-60, FR-61, NFR-12). 비밀번호 PBKDF2(단방향), 5번 틀리면 잠금, 메일은 tb_mail_log 기록 + 화면 안내
import { rows, mutate, now } from '../store/db';
import { localDt } from '@/domain/format';
import {
  BizError,
  session,
  setSession,
  sessionExpired,
  checkPwd,
  needsRehash,
  hashPwd,
  authCode,
  audit,
  mail,
  isTempPwd
} from './common';
import { memberLockedMail, adminCodeMail, adminLockedMail } from './mailText';
import { findCompany } from './company';
import { getAdminServiceNotice } from './notices';
import { canLead } from '@/domain/permission';
const MAX_FAIL = 5;
// 없는 아이디·틀린 비밀번호·잠긴 계정에 똑같이 보여 준다. 어느 쪽인지 알려 주면 가입한 아이디를 찾아낼 수 있다 (FR-74)
const LOGIN_FAIL_MSG = '아이디 또는 비밀번호가 일치하지 않거나 잠긴 계정입니다. 5회 잘못 입력하면 계정이 잠기며, ';
const MEMBER_FAIL_MSG = LOGIN_FAIL_MSG + '[아이디·비밀번호 찾기]에서 임시 비밀번호를 받으면 풀립니다.';
const ADMIN_FAIL_MSG = LOGIN_FAIL_MSG + '본부장·팀장이 풀 수 있습니다.';
const CODE_FAIL_MSG =
  '인증코드가 일치하지 않거나 유효시간이 지났습니다. 5회 잘못 입력하면 계정이 잠기며, 본부장·팀장이 풀 수 있습니다.';
// 회원: 5번 틀리면 잠금(LOCKED) → [비밀번호 찾기]로 임시 비밀번호를 받으면 풀림
export async function memberLogin({ login_id, password }) {
  login_id = String(login_id || '').trim();
  const m = (await rows('tb_member')).find(
    r => r.login_id === login_id && (r.status_cd === 'ACTIVE' || r.status_cd === 'LOCKED')
  );
  if (!m || m.status_cd === 'LOCKED') {
    await audit('LOGIN_FAIL', 'member:' + login_id, 'FAIL', { type: 'MEMBER', login_id });
    throw new BizError(MEMBER_FAIL_MSG);
  }
  if (!(await checkPwd(password, m.pwd_hash))) {
    let locked = false;
    await mutate(
      'tb_member',
      r => {
        const x = r.find(y => y.member_id === m.member_id);
        x.fail_cnt = (x.fail_cnt || 0) + 1;
        if (x.fail_cnt >= MAX_FAIL) {
          x.status_cd = 'LOCKED';
          locked = true;
        }
      },
      'member login fail'
    );
    await audit('LOGIN_FAIL', 'member:' + login_id, 'FAIL', { type: 'MEMBER', login_id });
    if (locked) {
      await mail('ACCOUNT_LOCK', m.email, '[LOAHUB] 계정 잠금 안내', memberLockedMail());
    }
    throw new BizError(MEMBER_FAIL_MSG);
  }
  const temp = isTempPwd(m.pwd_hash);
  const s = {
    type: 'MEMBER',
    id: m.member_id,
    login_id: m.login_id,
    name: m.member_nm,
    company: (await findCompany(m.biz_no))?.company_nm || '',
    ...(temp && { pw_change: true }) // 임시 비밀번호로 로그인: 새 비밀번호부터 정한다
  };
  const re = needsRehash(m.pwd_hash) ? await hashPwd(password) : null; // 예전 형식 비밀번호는 새 형식으로 바꿔 저장
  setSession(s);
  await mutate(
    'tb_member',
    r => {
      const x = r.find(y => y.member_id === m.member_id);
      x.last_login_dt = now();
      x.fail_cnt = 0;
      if (re) x.pwd_hash = re;
    },
    'member login'
  );
  await audit('LOGIN', 'member', 'OK', s);
  return s;
}
/** 관리자 사이트 중지 시간에는 본부장/팀장만 로그인한다 (FR-80) */
async function requireOpen(admin) {
  if (!canLead(admin.role_cd) && (await getAdminServiceNotice()).state === 'ACTIVE')
    throw new BizError('지금은 서비스 점검 중입니다. 잠시 후 다시 이용해 주세요.', 'SERVICE_STOP');
}
export async function adminLogin({ login_id, password }) {
  const a = (await rows('tb_admin')).find(r => r.login_id === login_id);
  if (!a || a.status_cd === 'LOCKED') {
    await audit('LOGIN_FAIL', 'admin:' + login_id, 'FAIL', { type: 'ADMIN', login_id });
    throw new BizError(ADMIN_FAIL_MSG);
  }
  if (!(await checkPwd(password, a.pwd_hash))) {
    await failAdmin(a);
    throw new BizError(ADMIN_FAIL_MSG);
  }
  isTempPwd(a.pwd_hash); // 24시간이 지났으면 여기서 멈춘다
  await requireOpen(a);
  if (needsRehash(a.pwd_hash)) {
    const re = await hashPwd(password);
    await mutate(
      'tb_admin',
      r => {
        r.find(y => y.admin_id === a.admin_id).pwd_hash = re;
      },
      'admin pwd rehash'
    );
  }
  const code = authCode();
  const exp = new Date(Date.now() + 5 * 60000);
  await mutate(
    'tb_auth_code',
    (r, nextId) => {
      r.push({
        code_id: nextId(),
        purpose_cd: 'ADMIN_LOGIN',
        target_email: a.email,
        auth_code: code,
        expire_dt: localDt(exp),
        used_yn: 'N',
        reg_dt: now()
      });
    },
    'auth code'
  );
  await mail('AUTH_CODE', a.email, '[LOAHUB] 관리자 로그인 인증코드', adminCodeMail(code), code);
  return { need_code: true, email: a.email, test_code: code }; // test_code: 테스트 단계에만 화면 안내 (운영 API 응답에는 없음)
}
async function failAdmin(a) {
  let locked = false;
  await mutate(
    'tb_admin',
    r => {
      const x = r.find(y => y.admin_id === a.admin_id);
      x.fail_cnt = (x.fail_cnt || 0) + 1;
      if (x.fail_cnt >= MAX_FAIL) {
        x.status_cd = 'LOCKED';
        x.upd_dt = now();
        locked = true;
      }
    },
    'admin login fail'
  );
  await audit('LOGIN_FAIL', 'admin:' + a.login_id, 'FAIL', { type: 'ADMIN', login_id: a.login_id });
  if (locked) await mail('ACCOUNT_LOCK', a.email, '[LOAHUB] 관리자 계정 잠금 안내', adminLockedMail());
}
export async function verifyAdminCode({ login_id, code }) {
  const a = (await rows('tb_admin')).find(r => r.login_id === login_id);
  if (!a || a.status_cd === 'LOCKED') throw new BizError(CODE_FAIL_MSG);
  const c = (await rows('tb_auth_code'))
    .filter(r => r.purpose_cd === 'ADMIN_LOGIN' && r.target_email === a.email && r.used_yn === 'N')
    .pop();
  if (!c || c.auth_code !== String(code).trim() || c.expire_dt < now()) {
    await failAdmin(a);
    throw new BizError(CODE_FAIL_MSG);
  }
  await requireOpen(a);
  await mutate(
    'tb_auth_code',
    r => {
      r.find(y => y.code_id === c.code_id).used_yn = 'Y';
    },
    'auth code used'
  );
  await mutate(
    'tb_admin',
    r => {
      const x = r.find(y => y.admin_id === a.admin_id);
      x.fail_cnt = 0;
      x.last_login_dt = now();
    },
    'admin login'
  );
  const s = { type: 'ADMIN', id: a.admin_id, login_id: a.login_id, name: a.admin_nm, role: a.role_cd };
  if (isTempPwd(a.pwd_hash)) s.pw_change = true;
  setSession(s);
  await audit('LOGIN', 'admin', 'OK', s);
  return s;
}
export async function logout() {
  const s = session();
  setSession(null);
  return { ok: !!s };
}
// 자동 로그아웃 확인 (시간을 늦추지 않고 보기만 함). 화면이 주기적으로 물어보고, 만료면 로그인 화면으로 보낸다
export async function idleState() {
  const expired = sessionExpired();
  if (expired) setSession(null);
  return { expired };
}
// 화면에서 클릭·입력이 있었음을 알림 (마지막 사용 시각을 늦춘다)
export async function touch() {
  return { ok: !!session() };
}
export async function me() {
  return session();
}
