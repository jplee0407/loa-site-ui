// 회원가입·찾기·내 정보·탈퇴 (FR-09~13, FR-54, FR-60)
import { bizNoCheck, BIZNO_MSG } from '@/domain/bizno';
import { COMPANY_KEYS, maskName } from '@/domain/company';
import { rows, mutate, now, bidx } from '../store/db';
import {
  BizError,
  setSession,
  requireMember,
  hashPwd,
  authCode,
  tempPassword,
  audit,
  mail,
  hashTemp,
  requireForPassword,
  requireCurrentPassword,
  emailJustChanged,
  isEmail,
  requireNotTemp,
  finishPasswordChange
} from './common';
import { signupCodeMail, memberIdMail, memberTempMail } from './mailText';
import { storeFile } from './files';
import { findCompany, companyFields, memberWithCompany, lastEdit, saveCompany, auditEdit } from './company';
const CODE_MIN = 5;
const exp = mins => {
  const d = new Date(Date.now() + mins * 60000),
    z = x => ('0' + x).slice(-2);
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
};
// 비밀번호 규칙 (FR-54, KISA 권고): 영문·숫자·특수문자 3종류 모두, 8~20자, 공백 없음, 아이디 포함 금지
export const PW_SPECIAL = /[!-/:-@[-`{-~]/; // 키보드 특수문자 (ASCII 구두점)
export function pwRules(pw, id) {
  return {
    len: pw.length >= 8 && pw.length <= 20,
    alpha: /[A-Za-z]/.test(pw),
    digit: /\d/.test(pw),
    special: PW_SPECIAL.test(pw),
    space: !/\s/.test(pw),
    noid: !!pw && (!id || !pw.toLowerCase().includes(String(id).toLowerCase()))
  };
}
export const pwOk = (pw, id) => Object.values(pwRules(String(pw || ''), id)).every(Boolean);
export async function checkLoginId({ login_id }) {
  if (!/^[A-Za-z0-9]{4,20}$/.test(login_id || '')) throw new BizError('아이디는 영문·숫자 4~20자로 입력해 주세요.');
  const used = (await rows('tb_member')).some(m => m.login_id.toLowerCase() === login_id.toLowerCase());
  return { available: !used };
}
async function issueCode(purpose, email) {
  const today = now().slice(0, 10);
  const eb = await bidx('tb_auth_code', 'target_email', email); // 이메일은 암호화돼 있어 검색용 지문으로 찾는다
  const sentToday = (await rows('tb_auth_code')).filter(
    c => c.purpose_cd === purpose && c.target_email_bidx === eb && c.reg_dt.slice(0, 10) === today
  ).length;
  if (sentToday >= 5) throw new BizError('하루 인증코드 발송 횟수(5회)를 모두 사용했습니다. 내일 다시 시도해 주세요.');
  const code = authCode();
  await mutate(
    'tb_auth_code',
    (r, nextId) => {
      r.push({
        code_id: nextId(),
        purpose_cd: purpose,
        target_email: email,
        auth_code: code,
        expire_dt: exp(CODE_MIN),
        used_yn: 'N',
        reg_dt: now()
      });
    },
    'auth code ' + purpose
  );
  await mail('AUTH_CODE', email, '[LOAHUB] 이메일 인증코드 안내', signupCodeMail(code), code);
  return { sent: true, count: sentToday + 1, test_code: code };
}
export async function sendSignupCode({ email }) {
  if (!isEmail(email)) throw new BizError('이메일 주소를 정확히 입력해 주세요.');
  return issueCode('SIGNUP', email);
}
export async function verifyCode({ purpose = 'SIGNUP', email, code }) {
  const eb = await bidx('tb_auth_code', 'target_email', email);
  const c = (await rows('tb_auth_code'))
    .filter(x => x.purpose_cd === purpose && x.target_email_bidx === eb && x.used_yn === 'N')
    .pop();
  if (!c) throw new BizError('먼저 [인증코드 받기]를 눌러 인증코드를 받아 주세요.');
  if (c.expire_dt < now())
    throw new BizError('인증코드 유효시간(5분)이 지났습니다. [다시 받기]로 새 코드를 받아 주세요.');
  if (c.auth_code !== String(code).trim()) throw new BizError('인증코드가 일치하지 않습니다. 다시 확인해 주세요.');
  return { ok: true, code_id: c.code_id };
}
// 가입 확인 (FR-09·10): 모양 → 이미 등록된 회사면 회사 정보와 마지막으로 고친 사람 → 새 회사면 확인 숫자까지.
// 로그인 전에도 부르므로 고친 사람 이름은 일부를 가린다
export async function checkBizNo({ biz_no }) {
  biz_no = String(biz_no || '').trim();
  if (bizNoCheck(biz_no) === 'format') throw new BizError(BIZNO_MSG.format);
  const c = await findCompany(biz_no);
  if (!c) {
    if (bizNoCheck(biz_no) !== 'ok') throw new BizError(BIZNO_MSG.digit);
    return { exists: false };
  }
  const f = c.biz_file_id ? (await rows('tb_file')).find(x => x.file_id === c.biz_file_id) : null,
    last = await lastEdit(c);
  return {
    exists: true,
    company: companyFields(c),
    biz_file: f ? { file_nm: f.file_nm, reg_dt: f.reg_dt } : null,
    last: { ...last, name: maskName(last.name) }
  };
}
const pick = (src, keys) => Object.fromEntries(keys.filter(k => k in src).map(k => [k, src[k]]));
export async function signup(input) {
  const req = ['biz_no', 'login_id', 'password', 'member_nm', 'phone_no', 'email', 'code'];
  if (req.some(k => !String(input[k] || '').trim())) throw new BizError('필수 항목(*)을 모두 입력해 주세요.');
  if (!input.agree_terms || !input.agree_privacy) throw new BizError('필수 약관에 모두 동의해 주세요.');
  // 이미 등록된 회사: 그대로 쓰거나(확인), 가입자가 고친 항목만 회사 정보에 반영 (FR-10)
  const v = await verifyCode({ email: input.email, code: input.code }); // 등록된 회사인지는 이메일을 확인한 사람에게만 답한다
  const known = (await checkBizNo({ biz_no: input.biz_no })).exists;
  if (!known && !input.biz_file) throw new BizError('사업자등록증을 첨부해 주세요.');
  const r = pwRules(input.password, input.login_id);
  if (Object.values(r).some(v => !v)) throw new BizError('비밀번호 규칙에 맞게 입력해 주세요.');
  if (!(await checkLoginId({ login_id: input.login_id })).available) throw new BizError('이미 사용 중인 아이디입니다.');
  const file = input.biz_file ? await storeFile(input.biz_file, 'doc') : null;
  const fields = pick(input.company || {}, COMPANY_KEYS),
    company = await findCompany(input.biz_no);
  await saveCompany({
    biz_no: input.biz_no,
    fields,
    file,
    editor: {
      type: 'MEMBER',
      login_id: input.login_id,
      name: input.member_nm,
      company_nm: fields.company_nm || (company && company.company_nm)
    }
  });
  const pwd = await hashPwd(input.password);
  let id;
  await mutate(
    'tb_member',
    (m, nextId) => {
      id = nextId();
      m.push({
        member_id: id,
        login_id: input.login_id,
        pwd_hash: pwd,
        member_nm: input.member_nm,
        email: input.email,
        phone_no: input.phone_no,
        position_nm: (input.position_nm || '').trim(),
        biz_no: input.biz_no,
        status_cd: 'ACTIVE',
        fail_cnt: 0,
        reg_dt: now(),
        last_login_dt: null,
        withdraw_dt: null
      });
    },
    'signup ' + input.login_id
  );
  await mutate(
    'tb_auth_code',
    c => {
      const x = c.find(y => y.code_id === v.code_id);
      if (x) x.used_yn = 'Y';
    },
    'auth code used'
  );
  await audit('CREATE', '회원가입 ' + input.login_id, 'OK', {
    type: 'MEMBER',
    login_id: input.login_id
  });
  return { member_id: id };
}
// 아이디 찾기·비밀번호 재설정 (FR-12): 메일 발송 기록. 비밀번호는 임시 비밀번호로 바꾸고 메일로 안내
// 이메일은 암호화돼 있어 검색용 지문(email_bidx)으로 찾고, 이름은 복호화한 값과 비교한다 (운영: WHERE email_bidx = ? 후 이름 비교)
const LIVE = st => st === 'ACTIVE' || st === 'LOCKED';
export const WITHDRAWN_NM = '탈퇴회원';
export async function findId({ member_nm, email }) {
  const eb = await bidx('tb_member', 'email', email);
  const m = (await rows('tb_member')).find(
    x => x.email_bidx === eb && x.member_nm === String(member_nm || '').trim() && LIVE(x.status_cd)
  );
  if (m) await mail('FIND_ID', email, '[LOAHUB] 아이디 안내', memberIdMail(m.login_id));
  return { sent: true, test_login_id: m ? m.login_id : null }; // 있든 없든 같은 안내 (계정 존재 노출 방지)
}
export async function resetPassword({ login_id, email }) {
  const eb = await bidx('tb_member', 'email', email);
  const m = (await rows('tb_member')).find(
    x => x.login_id === String(login_id || '').trim() && x.email_bidx === eb && LIVE(x.status_cd)
  );
  let temp = null;
  // 관리자가 이메일을 바꾸고 바로 임시 비밀번호를 받아 계정을 가로채지 못하게 한다 (FR-46). 안내는 똑같이 한다
  if (m && !(await emailJustChanged(m.member_id))) {
    // 임시 비밀번호를 받으면 잠금도 풀린다 (5번 틀려 잠긴 계정)
    temp = tempPassword();
    const h = await hashTemp(temp);
    await mutate(
      'tb_member',
      r => {
        const x = r.find(y => y.member_id === m.member_id);
        x.pwd_hash = h;
        x.fail_cnt = 0;
        if (x.status_cd === 'LOCKED') x.status_cd = 'ACTIVE';
      },
      'reset pwd'
    );
    await mail('RESET_PWD', email, '[LOAHUB] 임시 비밀번호 안내', memberTempMail(temp), temp);
    await audit('UPDATE', '임시 비밀번호 발급' + (m.status_cd === 'LOCKED' ? ' · 잠금 해제' : ''), 'OK', {
      type: 'MEMBER',
      login_id: m.login_id
    });
  }
  return { sent: true, test_temp: temp };
}
export async function getMyInfo() {
  const s = requireMember();
  const m = await memberWithCompany(s.id);
  const { pwd_hash, email_bidx, fail_cnt, biz_file_login_id, ...rest } = m;
  // 사업자등록증 번호는 본인이 올린 것일 때만, 등록한 날짜는 늘 돌려준다 (FR-10)
  const file = m.biz_file_id && (await rows('tb_file')).find(f => f.file_id === m.biz_file_id);
  return {
    ...rest,
    biz_file_id: biz_file_login_id === m.login_id ? m.biz_file_id : null,
    biz_file_reg_dt: file ? file.reg_dt : null
  };
}
const PERSON_KEYS = ['member_nm', 'phone_no', 'position_nm', 'email'];
// 내 정보 수정 (FR-88): 담당자 정보는 본인 것, 회사 정보는 고친 항목만 회사(사업자등록번호)에 반영
export async function updateMyInfo(input) {
  const s = requireMember();
  if (['member_nm', 'phone_no', 'email', 'biz_no'].some(k => k in input && !String(input[k] ?? '').trim()))
    throw new BizError('필수 항목을 모두 입력해 주세요.');
  const cur = await memberWithCompany(s.id);
  await requirePasswordForNewEmail(cur, input);
  const changed = await saveMyCompany(cur, input);
  const person = pick(input, PERSON_KEYS);
  if (Object.keys(person).length) {
    await mutate(
      'tb_member',
      r =>
        Object.assign(
          r.find(y => y.member_id === s.id),
          person
        ),
      'update member'
    );
    await audit('UPDATE', '내 정보');
  }
  const m = await memberWithCompany(s.id);
  setSession({ ...s, name: m.member_nm, company: m.company_nm });
  return { ok: true, changed };
}
// 이메일로 임시 비밀번호가 가므로, 로그인된 채 둔 PC에서 남이 이메일을 바꿔 계정을 가져가지 못하게 한다
async function requirePasswordForNewEmail(cur, { email, current }) {
  if (email === undefined || String(email).trim() === cur.email) return;
  if (!current) throw new BizError('이메일을 바꾸려면 현재 비밀번호를 입력해 주세요.');
  await requireCurrentPassword(requireMember(), current, cur.pwd_hash);
}
async function saveMyCompany(cur, input) {
  const bizNo = String(input.biz_no ?? cur.biz_no).trim(),
    moved = bizNo !== cur.biz_no;
  let fields = pick(input, COMPANY_KEYS);
  const target = moved ? await moveTarget(bizNo, input.biz_file) : null;
  // 처음 나온 번호면 화면에 보이던 회사 정보에 고친 항목을 더해 새 회사를 만든다
  if (moved && !target) fields = { ...companyFields(cur), ...fields };
  if (!moved && !input.biz_file && !Object.keys(fields).length) return [];
  const file = input.biz_file ? await storeFile(input.biz_file, 'doc') : null;
  const editor = {
    type: 'MEMBER',
    login_id: cur.login_id,
    name: cur.member_nm,
    company_nm: moved ? fields.company_nm || target.company_nm : cur.company_nm
  };
  const changed = await saveCompany({ biz_no: bizNo, fields, file, editor });
  if (moved) await moveMember(cur, bizNo, editor);
  return moved ? ['사업자등록번호', ...changed] : changed;
}
// 옮길 회사 확인: 이미 등록된 회사면 그 회사, 처음 나온 번호면 null(새 사업자등록증 필요)
async function moveTarget(bizNo, bizFile) {
  await checkBizNo({ biz_no: bizNo });
  const target = await findCompany(bizNo);
  if (!bizFile && !(target && target.biz_file_id))
    throw new BizError('사업자등록번호를 바꾸려면 새 사업자등록증을 함께 올려 주세요.');
  return target;
}
// 회원을 다른 회사로 옮김: 예전 회사 정보와 그 회사의 다른 회원은 그대로 (FR-46, FR-88)
export async function moveMember(member, bizNo, editor) {
  await mutate(
    'tb_member',
    r => {
      r.find(x => x.member_id === member.member_id).biz_no = bizNo;
    },
    'member company'
  );
  const diff = [{ label: '사업자등록번호', before: member.biz_no, after: bizNo }];
  await auditEdit('UPDATE', '회원 소속 회사 변경 ' + member.login_id, diff, editor);
}
export async function changePassword({ current, password }) {
  const s = requireForPassword('MEMBER');
  const m = (await rows('tb_member')).find(x => x.member_id === s.id);
  if (!s.pw_change) await requireCurrentPassword(s, current, m.pwd_hash);
  if (Object.values(pwRules(password, m.login_id)).some(v => !v))
    throw new BizError('비밀번호 규칙에 맞게 입력해 주세요.');
  await requireNotTemp(s, password, m.pwd_hash);
  const h = await hashPwd(password);
  await mutate(
    'tb_member',
    r => {
      r.find(x => x.member_id === s.id).pwd_hash = h;
    },
    'change pwd'
  );
  finishPasswordChange(s);
  await audit('UPDATE', '비밀번호 변경');
  return { ok: true };
}
export async function withdraw({ current } = {}) {
  const s = requireMember();
  // 되돌릴 수 없으므로 비밀번호를 다시 확인한다 (FR-13, 12-25)
  if (!String(current || '').trim()) throw new BizError('탈퇴하려면 현재 비밀번호를 입력해 주세요.');
  const cur = (await rows('tb_member')).find(x => x.member_id === s.id);
  await requireCurrentPassword(requireMember(), current, cur.pwd_hash);
  // 탈퇴 (FR-13, 12-19 결정): 연락처(이름·이메일·휴대폰·직책)는 바로 지우고, 구매 기록(신청서·발급 문서·견적·날인본)과 아이디·회사 정보는 남긴다
  // (개인정보처리방침 4장: 계약 기록은 전자상거래법에 따라 보존). 다시 되살릴 수 없다
  let email = '';
  await mutate(
    'tb_member',
    r => {
      const x = r.find(y => y.member_id === s.id);
      email = x.email;
      Object.assign(x, {
        status_cd: 'WITHDRAWN',
        withdraw_dt: now(),
        member_nm: WITHDRAWN_NM,
        email: '',
        phone_no: '',
        position_nm: '',
        fail_cnt: 0
      });
    },
    'withdraw'
  );
  if (email) {
    // 그 이메일로 보낸 인증코드·메일 기록의 받는 주소도 지운다
    const eb = await bidx('tb_auth_code', 'target_email', email);
    await mutate(
      'tb_auth_code',
      r => {
        for (let i = r.length - 1; i >= 0; i--) if (r[i].target_email_bidx === eb) r.splice(i, 1);
      },
      'withdraw auth codes'
    );
    await mutate(
      'tb_mail_log',
      r => {
        r.forEach(m => {
          if (
            String(m.to_addr || '')
              .split(/,\s*/)
              .some(a => a.toLowerCase() === email.toLowerCase())
          )
            m.to_addr = WITHDRAWN_NM;
        });
      },
      'withdraw mail log'
    );
  }
  // 회사 정보를 고친 기록에 남은 이름도 지운다(아이디·소속회사·전후 내용은 남김)
  await mutate(
    'tb_audit_log',
    r => {
      r.filter(l => l.actor_type_cd === 'MEMBER' && l.actor_id === s.login_id && l.actor_nm).forEach(
        l => (l.actor_nm = WITHDRAWN_NM)
      );
    },
    'withdraw audit name'
  );
  await audit('DELETE', '회원 탈퇴 (연락처 삭제)');
  setSession(null);
  return { ok: true };
}
