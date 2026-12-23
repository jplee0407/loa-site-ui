// 회원가입·찾기·내 정보·탈퇴 (FR-09~13, FR-54, FR-60)
import { bizNoCheck, BIZNO_MSG } from '@/domain/bizno';
import { SIZE_NM } from '@/domain/format';
import { rows, mutate, now, bidx } from '../store/db';
import {
  BizError,
  session,
  setSession,
  requireMember,
  hashPwd,
  checkPwd,
  authCode,
  tempPassword,
  audit,
  mail
} from './common';
import { storeFile } from './files';
const CODE_MIN = 5;
const exp = mins => {
  const d = new Date(Date.now() + mins * 60000),
    z = x => ('0' + x).slice(-2);
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
};
// 비밀번호 규칙 (FR-54, KISA 권고): 영문·숫자·특수문자 3종류 모두, 8~20자, 공백 없음, 아이디 포함 금지
export const PW_SPECIAL = /[!-\/:-@\[-`{-~]/; // 키보드 특수문자 (ASCII 구두점)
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
  await mail(
    'AUTH_CODE',
    email,
    '[LOAHUB] 이메일 인증코드 안내',
    'LOAHUB 회원가입 이메일 인증코드를 안내해 드립니다.\n\n인증코드: ' +
      code +
      '\n\n인증코드는 5분간 유효합니다. 본인이 요청하지 않았다면 이 메일을 무시해 주세요.',
    code
  );
  return { sent: true, count: sentToday + 1, test_code: code };
}
export async function sendSignupCode({ email }) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new BizError('이메일 주소를 정확히 입력해 주세요.');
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
// 같은 회사 가입 확인 (FR-10): 사업자등록번호로 이미 가입한 회사인지 확인하고 회사 정보만 돌려준다(회원 개인 정보는 주지 않음)
const COMPANY_KEYS = [
  'company_nm',
  'ceo_nm',
  'company_size_cd',
  'zip_cd',
  'addr1',
  'addr2',
  'company_tel_no',
  'homepage_url'
];
async function companyMember(biz_no) {
  return (
    (await rows('tb_member'))
      .filter(m => m.biz_no === biz_no && m.status_cd === 'ACTIVE')
      .sort((a, b) => b.member_id - a.member_id)[0] || null
  );
}
// 가입 확인: 모양 → 이미 가입한 회사면 그대로 통과(예전 자료) → 새 회사면 확인 숫자까지 (FR-09, 12-22)
export async function checkBizNo({ biz_no }) {
  biz_no = String(biz_no || '').trim();
  if (bizNoCheck(biz_no) === 'format') throw new BizError(BIZNO_MSG.format);
  const m = await companyMember(biz_no);
  if (!m) {
    if (bizNoCheck(biz_no) !== 'ok') throw new BizError(BIZNO_MSG.digit);
    return { exists: false };
  }
  const company = {};
  COMPANY_KEYS.forEach(k => {
    company[k] = m[k] || '';
  });
  const f = m.biz_file_id ? (await rows('tb_file')).find(x => x.file_id === m.biz_file_id) : null;
  return { exists: true, company, biz_file: f ? { file_nm: f.file_nm, reg_dt: f.reg_dt } : null };
}
// 회사 정보는 사업자등록번호 단위로 하나: 같은 사업자등록번호의 정상 회원 모두에게 회사 정보(·새 사업자등록증)를 반영 (FR-10, FR-46)
const CO_LABEL = {
  company_nm: '업체명',
  ceo_nm: '대표자',
  company_size_cd: '기업 구분',
  zip_cd: '우편번호',
  addr1: '주소1',
  addr2: '주소2',
  company_tel_no: '회사 대표전화',
  homepage_url: '회사 홈페이지'
};
export async function syncCompany(biz_no, src, file_id, by) {
  const changed = new Set();
  let n = 0;
  await mutate(
    'tb_member',
    r => {
      r.filter(m => m.biz_no === biz_no && m.status_cd === 'ACTIVE').forEach(m => {
        n++;
        COMPANY_KEYS.forEach(k => {
          const v = String(src[k] ?? '').trim();
          if (v !== String(m[k] ?? '')) {
            changed.add(CO_LABEL[k]);
            m[k] = v;
          }
        });
        if (file_id && m.biz_file_id !== file_id) {
          m.biz_file_id = file_id;
          changed.add('사업자등록증');
        }
      });
    },
    'company sync ' + biz_no
  );
  if (changed.size)
    await audit(
      'UPDATE',
      '회사 정보 ' + biz_no + ' (' + n + '명 반영): ' + [...changed].join(', ') + (by ? ' · ' + by : ''),
      'OK',
      by && by.startsWith('signup') ? { type: 'MEMBER', login_id: by.slice(7) } : undefined
    );
  return { count: n, changed: [...changed] };
}
export async function signup(input) {
  const req = [
    'biz_no',
    'company_nm',
    'ceo_nm',
    'company_size_cd',
    'zip_cd',
    'addr1',
    'login_id',
    'password',
    'member_nm',
    'phone_no',
    'email',
    'code'
  ];
  if (req.some(k => !String(input[k] || '').trim())) throw new BizError('필수 항목(*)을 모두 입력해 주세요.');
  if (!input.agree_terms || !input.agree_privacy) throw new BizError('필수 약관에 모두 동의해 주세요.');
  if (bizNoCheck(input.biz_no) === 'format') throw new BizError(BIZNO_MSG.format);
  const cm = await companyMember(input.biz_no);
  if (!cm && bizNoCheck(input.biz_no) !== 'ok') throw new BizError(BIZNO_MSG.digit); // 이미 가입한 회사: 기존 회사 정보·사업자등록증을 그대로 쓰거나(확인), 가입자가 직접 고침(company_edit → 같은 회사 회원 모두 반영)
  const coEdit = !!(cm && input.company_edit);
  if (cm && !coEdit) {
    COMPANY_KEYS.forEach(k => {
      input[k] = cm[k] || '';
    });
    input.biz_file = null;
  } else if (!cm && !input.biz_file) throw new BizError('사업자등록증을 첨부해 주세요.');
  const r = pwRules(input.password, input.login_id);
  if (Object.values(r).some(v => !v)) throw new BizError('비밀번호 규칙에 맞게 입력해 주세요.');
  if (!(await checkLoginId({ login_id: input.login_id })).available) throw new BizError('이미 사용 중인 아이디입니다.');
  const v = await verifyCode({ email: input.email, code: input.code });
  let biz = null;
  if (input.biz_file) biz = await storeFile(input.biz_file, 'doc');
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
        company_nm: input.company_nm,
        homepage_url: (input.homepage_url || '').trim(),
        company_tel_no: (input.company_tel_no || '').trim(),
        biz_no: input.biz_no,
        ceo_nm: input.ceo_nm,
        company_size_cd: input.company_size_cd,
        zip_cd: input.zip_cd,
        addr1: input.addr1,
        addr2: input.addr2 || '',
        biz_file_id: biz ? biz.file_id : cm ? cm.biz_file_id : null,
        status_cd: 'ACTIVE',
        fail_cnt: 0,
        reg_dt: now(),
        last_login_dt: null,
        withdraw_dt: null
      });
    },
    'signup ' + input.login_id
  );
  if (coEdit) await syncCompany(input.biz_no, input, biz ? biz.file_id : null, 'signup ' + input.login_id);
  await mutate(
    'tb_auth_code',
    c => {
      const x = c.find(y => y.code_id === v.code_id);
      if (x) x.used_yn = 'Y';
    },
    'auth code used'
  );
  await audit('CREATE', '회원가입 ' + input.login_id, 'OK', { type: 'MEMBER', login_id: input.login_id });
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
  if (m)
    await mail(
      'FIND_ID',
      email,
      '[LOAHUB] 아이디 안내',
      '요청하신 LOAHUB 아이디를 안내해 드립니다.\n\n아이디: ' + m.login_id + ''
    );
  return { sent: true, test_login_id: m ? m.login_id : null }; // 있든 없든 같은 안내 (계정 존재 노출 방지)
}
export async function resetPassword({ login_id, email }) {
  const eb = await bidx('tb_member', 'email', email);
  const m = (await rows('tb_member')).find(
    x => x.login_id === String(login_id || '').trim() && x.email_bidx === eb && LIVE(x.status_cd)
  );
  let temp = null;
  if (m) {
    // 임시 비밀번호를 받으면 잠금도 풀린다 (5번 틀려 잠긴 계정)
    temp = tempPassword();
    const h = await hashPwd(temp);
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
    await mail(
      'RESET_PWD',
      email,
      '[LOAHUB] 임시 비밀번호 안내',
      '요청하신 임시 비밀번호를 안내해 드립니다.\n\n임시 비밀번호: ' +
        temp +
        '\n\n보안을 위해 로그인 후 [내 정보]에서 비밀번호를 변경해 주세요. 계정이 잠겨 있었다면 잠금도 함께 해제되었습니다.',
      temp
    );
    await audit('UPDATE', '임시 비밀번호 발급' + (m.status_cd === 'LOCKED' ? ' · 잠금 해제' : ''), 'OK', {
      type: 'MEMBER',
      login_id: m.login_id
    });
  }
  return { sent: true, test_temp: temp };
}
export async function getMyInfo() {
  const s = requireMember();
  const m = (await rows('tb_member')).find(x => x.member_id === s.id);
  const { pwd_hash, email_bidx, fail_cnt, ...rest } = m;
  return rest;
}
export async function updateMyInfo(input) {
  const s = requireMember();
  const allow = [
    'member_nm',
    'phone_no',
    'position_nm',
    'email',
    'biz_no',
    'company_nm',
    'homepage_url',
    'company_tel_no',
    'ceo_nm',
    'company_size_cd',
    'zip_cd',
    'addr1',
    'addr2'
  ];
  const req = [
    'member_nm',
    'phone_no',
    'email',
    'biz_no',
    'company_nm',
    'ceo_nm',
    'company_size_cd',
    'zip_cd',
    'addr1'
  ];
  if (req.some(k => k in input && !String(input[k] ?? '').trim()))
    throw new BizError('필수 항목을 모두 입력해 주세요.');
  const cur = (await rows('tb_member')).find(x => x.member_id === s.id);
  if ('company_size_cd' in input && !SIZE_NM[input.company_size_cd]) throw new BizError('기업 구분을 선택해 주세요.');
  // 사업자등록번호를 바꾸면 가입 때와 같은 확인 + 새 사업자등록증 필요 (FR-88)
  const newBiz = 'biz_no' in input && String(input.biz_no).trim() !== cur.biz_no;
  if (newBiz) {
    input = { ...input, biz_no: String(input.biz_no).trim() };
    await checkBizNo({ biz_no: input.biz_no });
    if (!input.biz_file) throw new BizError('사업자등록번호를 바꾸려면 새 사업자등록증을 함께 올려 주세요.');
  }
  const f = input.biz_file ? await storeFile(input.biz_file, 'doc') : null;
  const changed = []; // 회사 정보는 본인 것만 바뀐다. 같은 회사의 다른 회원은 그대로 (FR-88, 12-23)
  await mutate(
    'tb_member',
    r => {
      const x = r.find(y => y.member_id === s.id);
      allow.forEach(k => {
        if (!(k in input)) return;
        const label = k === 'biz_no' ? '사업자등록번호' : CO_LABEL[k];
        if (label && String(input[k] ?? '') !== String(x[k] ?? '')) changed.push(label);
        x[k] = input[k];
      });
      if (f) {
        x.biz_file_id = f.file_id;
        changed.push('사업자등록증');
      }
    },
    'update member'
  );
  const m = (await rows('tb_member')).find(x => x.member_id === s.id);
  setSession({ ...s, name: m.member_nm, company: m.company_nm });
  await audit('UPDATE', '내 정보' + (changed.length ? ' · 회사 정보(본인만): ' + changed.join(', ') : ''));
  return { ok: true };
}
export async function changePassword({ current, password }) {
  const s = requireMember();
  const m = (await rows('tb_member')).find(x => x.member_id === s.id);
  if (!(await checkPwd(current, m.pwd_hash))) throw new BizError('현재 비밀번호가 일치하지 않습니다.');
  if (Object.values(pwRules(password, m.login_id)).some(v => !v))
    throw new BizError('비밀번호 규칙에 맞게 입력해 주세요.');
  const h = await hashPwd(password);
  await mutate(
    'tb_member',
    r => {
      r.find(x => x.member_id === s.id).pwd_hash = h;
    },
    'change pwd'
  );
  await audit('UPDATE', '비밀번호 변경');
  return { ok: true };
}
export async function withdraw() {
  const s = requireMember();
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
  await audit('DELETE', '회원 탈퇴 (연락처 삭제)');
  setSession(null);
  return { ok: true };
}
