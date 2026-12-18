// 회원가입·찾기·내 정보·탈퇴 (FR-09~13, FR-54, FR-60)
import { rows, mutate, now } from '../store/db';
import { BizError, session, setSession, requireMember, hashPwd, checkPwd, audit, mail } from './common';
import { saveFile } from './files';
const CODE_MIN = 5;
const exp = mins => { const d = new Date(Date.now() + mins * 60000), z = x => ('0' + x).slice(-2); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
export function pwRules(pw, id) { return { len: pw.length >= 8 && pw.length <= 20, alpha: /[A-Za-z]/.test(pw), digit: /\d/.test(pw), space: !/\s/.test(pw), noid: !!pw && (!id || !pw.toLowerCase().includes(String(id).toLowerCase())) }; }
export async function checkLoginId({ login_id }) {
  if (!/^[A-Za-z0-9]{4,20}$/.test(login_id || '')) throw new BizError('아이디는 영문·숫자 4~20자로 입력해 주세요.');
  const used = (await rows('tb_member')).some(m => m.login_id.toLowerCase() === login_id.toLowerCase());
  return { available: !used };
}
async function issueCode(purpose, email) {
  const today = now().slice(0, 10);
  const sentToday = (await rows('tb_auth_code')).filter(c => c.purpose_cd === purpose && c.target_email === email && c.reg_dt.slice(0, 10) === today).length;
  if (sentToday >= 5) throw new BizError('오늘은 이 이메일로 인증코드를 5번 받았습니다. 내일 다시 시도해 주세요.');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await mutate('tb_auth_code', (r, nextId) => { r.push({ code_id: nextId(), purpose_cd: purpose, target_email: email, auth_code: code, expire_dt: exp(CODE_MIN), used_yn: 'N', reg_dt: now() }); }, 'auth code ' + purpose);
  await mail('AUTH_CODE', email, '[LOA] 인증코드', '인증코드: ' + code + ' (5분간 유효)');
  return { sent: true, count: sentToday + 1, test_code: code };
}
export async function sendSignupCode({ email }) { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new BizError('이메일 주소를 정확히 입력해 주세요.'); return issueCode('SIGNUP', email); }
export async function verifyCode({ purpose = 'SIGNUP', email, code }) {
  const c = (await rows('tb_auth_code')).filter(x => x.purpose_cd === purpose && x.target_email === email && x.used_yn === 'N').pop();
  if (!c) throw new BizError('인증코드를 먼저 받아 주세요.');
  if (c.expire_dt < now()) throw new BizError('인증코드가 만료되었습니다. [다시 받기]를 눌러 주세요.');
  if (c.auth_code !== String(code).trim()) throw new BizError('인증코드가 맞지 않습니다.');
  return { ok: true, code_id: c.code_id };
}
export async function signup(input) {
  const req = ['biz_no', 'company_nm', 'ceo_nm', 'company_size_cd', 'zip_cd', 'addr1', 'login_id', 'password', 'member_nm', 'phone_no', 'email', 'code'];
  if (req.some(k => !String(input[k] || '').trim())) throw new BizError('필수 항목(*)을 모두 입력해 주세요.');
  if (!input.agree_terms || !input.agree_privacy) throw new BizError('약관에 모두 동의해 주세요.');
  if (!/^\d{3}-\d{2}-\d{5}$/.test(input.biz_no)) throw new BizError('사업자등록번호는 000-00-00000 형식입니다.');
  const r = pwRules(input.password, input.login_id); if (Object.values(r).some(v => !v)) throw new BizError('비밀번호 규칙을 모두 지켜 주세요.');
  if (!(await checkLoginId({ login_id: input.login_id })).available) throw new BizError('이미 사용 중인 아이디입니다.');
  const v = await verifyCode({ email: input.email, code: input.code });
  let biz = null; if (input.biz_file) biz = await saveFile(input.biz_file);
  const pwd = await hashPwd(input.password); let id;
  await mutate('tb_member', (m, nextId) => { id = nextId(); m.push({ member_id: id, login_id: input.login_id, pwd_hash: pwd, member_nm: input.member_nm, email: input.email, phone_no: input.phone_no, company_nm: input.company_nm, biz_no: input.biz_no, ceo_nm: input.ceo_nm, company_size_cd: input.company_size_cd, zip_cd: input.zip_cd, addr1: input.addr1, addr2: input.addr2 || '', biz_file_id: biz ? biz.file_id : null, status_cd: 'ACTIVE', reg_dt: now(), last_login_dt: null, withdraw_dt: null }); }, 'signup ' + input.login_id);
  await mutate('tb_auth_code', c => { const x = c.find(y => y.code_id === v.code_id); if (x) x.used_yn = 'Y'; }, 'auth code used');
  await audit('CREATE', '회원가입 ' + input.login_id, 'OK', { type: 'MEMBER', login_id: input.login_id }); return { member_id: id };
}
// 아이디 찾기·비밀번호 재설정 (FR-12): 메일 발송 기록. 비밀번호는 임시 비밀번호로 바꾸고 메일로 안내
export async function findId({ member_nm, email }) {
  const m = (await rows('tb_member')).find(x => x.member_nm === member_nm && x.email === email && x.status_cd === 'ACTIVE');
  if (m) await mail('FIND_ID', email, '[LOA] 아이디 안내', '아이디: ' + m.login_id);
  return { sent: true, test_login_id: m ? m.login_id : null }; // 있든 없든 같은 안내 (계정 존재 노출 방지)
}
export async function resetPassword({ login_id, email }) {
  const m = (await rows('tb_member')).find(x => x.login_id === login_id && x.email === email && x.status_cd === 'ACTIVE');
  let temp = null;
  if (m) { temp = 'Tmp' + Math.random().toString(36).slice(2, 8) + '1'; const h = await hashPwd(temp); await mutate('tb_member', r => { r.find(x => x.member_id === m.member_id).pwd_hash = h; }, 'reset pwd'); await mail('RESET_PWD', email, '[LOA] 임시 비밀번호 안내', '임시 비밀번호: ' + temp + ' (로그인 후 내 정보에서 바꿔 주세요)'); }
  return { sent: true, test_temp: temp };
}
export async function getMyInfo() { const s = requireMember(); const m = (await rows('tb_member')).find(x => x.member_id === s.id); const { pwd_hash, ...rest } = m; return rest; }
export async function updateMyInfo(input) {
  const s = requireMember(); const allow = ['member_nm', 'phone_no', 'email', 'company_nm', 'ceo_nm', 'company_size_cd', 'zip_cd', 'addr1', 'addr2'];
  if (['member_nm', 'phone_no', 'email', 'company_nm', 'ceo_nm'].some(k => k in input && !String(input[k]).trim())) throw new BizError('필수 항목을 비울 수 없습니다.');
  await mutate('tb_member', r => { const x = r.find(y => y.member_id === s.id); allow.forEach(k => { if (k in input) x[k] = input[k]; }); }, 'update member');
  const m = (await rows('tb_member')).find(x => x.member_id === s.id); setSession({ ...s, name: m.member_nm, company: m.company_nm });
  await audit('UPDATE', '내 정보'); return { ok: true };
}
export async function changePassword({ current, password }) {
  const s = requireMember(); const m = (await rows('tb_member')).find(x => x.member_id === s.id);
  if (!(await checkPwd(current, m.pwd_hash))) throw new BizError('현재 비밀번호가 맞지 않습니다.');
  if (Object.values(pwRules(password, m.login_id)).some(v => !v)) throw new BizError('비밀번호 규칙을 모두 지켜 주세요.');
  const h = await hashPwd(password); await mutate('tb_member', r => { r.find(x => x.member_id === s.id).pwd_hash = h; }, 'change pwd'); await audit('UPDATE', '비밀번호 변경'); return { ok: true };
}
export async function withdraw() {
  const s = requireMember();
  await mutate('tb_member', r => { const x = r.find(y => y.member_id === s.id); x.status_cd = 'WITHDRAWN'; x.withdraw_dt = now(); }, 'withdraw');
  await audit('DELETE', '회원 탈퇴'); setSession(null); return { ok: true };
}
