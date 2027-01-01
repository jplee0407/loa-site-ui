// 서비스 공통 (테스트 단계 파일 DB 구현 = 운영 Spring Boot 서비스의 기준 구현)
import { rows, mutate, now } from '../store/db';
import { loginArea } from '../area';
import { accessCheck } from '@/domain/permission';
import { localDt } from '@/domain/format';
import { hashPassword, verifyPassword, needsRehash, randomInt, randomDigits } from '../secure/crypto.js';
export class BizError extends Error {
  constructor(msg, code) {
    super(msg);
    this.code = code || 'BIZ';
  }
}
const SKEYS = { MEMBER: 'loa.session', ADMIN: 'loa.session.admin' }; // 관리자와 회원 로그인을 따로 둔다 (NFR-12)
// 자동 로그아웃: 마지막 사용 후 30분 (회원·관리자 공통). 운영: Spring server.servlet.session.timeout=30m / Node express-session rolling + maxAge 30분
export const IDLE_MS = 30 * 60 * 1000;
function readS() {
  try {
    return JSON.parse(sessionStorage.getItem(SKEYS[loginArea()]) || 'null');
  } catch (e) {
    return null;
  }
}
function writeS(s) {
  const key = SKEYS[s ? s.type : loginArea()];
  try {
    if (s) sessionStorage.setItem(key, JSON.stringify(s));
    else sessionStorage.removeItem(key);
  } catch (e) {}
}
export function sessionExpired() {
  const s = readS();
  return !!(s && Date.now() - (s.last || 0) > IDLE_MS);
}
// 서비스를 부를 때마다 만료를 확인하고, 살아 있으면 마지막 사용 시각을 늦춘다
export function session() {
  const s = readS();
  if (!s) return null;
  if (Date.now() - (s.last || 0) > IDLE_MS) {
    writeS(null);
    return null;
  }
  s.last = Date.now();
  writeS(s);
  return s;
}
export function setSession(s) {
  writeS(s ? { ...s, last: Date.now() } : null);
}
// 권한 판정은 domain/permission.js (시험 값 rules/permission.json)
function need(n) {
  const s = requireForPassword(n);
  if (s.pw_change) throw new BizError('새 비밀번호를 먼저 정해 주세요.', 'PW_CHANGE');
  return s;
}
/** 비밀번호를 바꿀 때만 쓴다: 임시 비밀번호로 로그인한 사람도 허용 (FR-12, FR-58) */
export function requireForPassword(n) {
  const s = session(),
    d = accessCheck(s, n);
  if (d) throw new BizError(d.msg, d.code);
  return s;
}
export function requireMember() {
  return need('MEMBER');
}
export function requireAdmin(lead) {
  return need(lead ? 'LEAD' : 'ADMIN');
}
export function requireSystem() {
  return need('SYSTEM');
}
// 비밀번호: PBKDF2-HMAC-SHA256 단방향 (docs/dev/security.md). 예전 형식은 로그인 성공 때 새 형식으로 바꾼다(needsRehash)
export const hashPwd = pwd => hashPassword(pwd);
export const checkPwd = (pwd, stored) => verifyPassword(pwd, String(stored || '').split(TEMP_MARK)[0]);
// 임시 비밀번호는 24시간만 유효 (FR-12). 서버는 temp_pwd_until 칸에 두지만, 테스트 사이트는 표를 바꾸지 않으려고 비밀번호 해시 뒤에 붙여 둔다
const TEMP_MARK = '|until=',
  TEMP_LIFE_MS = 24 * 60 * 60 * 1000;
export const hashTemp = async pwd => (await hashPwd(pwd)) + TEMP_MARK + localDt(new Date(Date.now() + TEMP_LIFE_MS));
/** 비밀번호가 맞은 뒤에 부른다. 임시 비밀번호면 true, 유효시간이 지났으면 오류 */
export function isTempPwd(stored) {
  const until = String(stored || '').split(TEMP_MARK)[1];
  if (until && until < now())
    throw new BizError('임시 비밀번호의 유효시간(24시간)이 지났습니다. [아이디·비밀번호 찾기]에서 다시 받아 주세요.');
  return !!until;
}
export async function requireNotTemp(s, password, stored) {
  if (s.pw_change && (await checkPwd(password, stored)))
    throw new BizError('임시 비밀번호와 다른 비밀번호를 입력해 주세요.');
}
const MAX_WRONG = 5,
  wrong = {};
/** 현재 비밀번호를 다시 확인한다. 자리를 비운 PC에서 남이 알아내지 못하게 5번 틀리면 로그아웃한다 */
export async function requireCurrentPassword(s, typed, stored, msg = '현재 비밀번호가 일치하지 않습니다.') {
  const who = s.type + s.id;
  if (await checkPwd(typed || '', stored)) return void delete wrong[who];
  wrong[who] = (wrong[who] || 0) + 1;
  if (wrong[who] < MAX_WRONG) throw new BizError(msg);
  delete wrong[who];
  setSession(null);
  throw new BizError('현재 비밀번호를 5번 잘못 입력해 로그아웃되었습니다. 다시 로그인해 주세요.', 'SIGNED_OUT');
}
/** 꺾쇠·괄호·쉼표가 든 주소는 메일 서버가 다른 주소로 읽을 수 있어 받지 않는다 */
export const isEmail = v =>
  String(v || '').length <= 254 &&
  /^[A-Za-z0-9._%+'-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(String(v || '').trim());
const MAIL_HOLD_MS = 24 * 60 * 60 * 1000;
/** 관리자가 회원의 이메일을 바꾼 지 24시간이 안 됐는지. 감사로그(saveMember 가 남긴 '회원 N: …이메일…')로 확인 (FR-46) */
export async function emailJustChanged(memberId) {
  const pre = '회원 ' + memberId + ': ';
  return (await rows('tb_audit_log')).some(
    l =>
      l.actor_type_cd === 'ADMIN' &&
      l.action_cd === 'UPDATE' &&
      String(l.target).startsWith(pre) &&
      l.target.slice(pre.length).split(', ').includes('이메일') &&
      Date.now() - new Date(l.reg_dt).getTime() < MAIL_HOLD_MS
  );
}
/** 새 비밀번호를 정했으니 다시 로그인하지 않고 이어서 쓰게 한다 */
export function finishPasswordChange({ pw_change, ...s }) {
  if (pw_change) setSession(s);
}
export { needsRehash };
// 보안용 난수 (Math.random 금지)
export const authCode = () => randomDigits(6);
export function tempPassword() {
  // 비밀번호 규칙(영문·숫자·특수문자, 8~20자)을 만족하는 임시 비밀번호 12자
  const L = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ',
    D = '23456789',
    P = '!@#$%^*';
  const pick = s => s[randomInt(s.length)];
  const a = [pick(L), pick(L), pick(D), pick(P)];
  while (a.length < 12) a.push(pick(L + D));
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.join('');
}
// extra: 회사 정보처럼 고친 사람의 소속·이름과 전후 내용을 함께 남길 때 (FR-55)
export async function audit(action, target, result = 'OK', actor, extra = {}) {
  const s = actor || session() || { type: 'GUEST', login_id: '' };
  return mutate(
    'tb_audit_log',
    (rows, nextId) => {
      rows.push({
        log_id: nextId(),
        actor_type_cd: s.type,
        actor_id: s.login_id || '',
        action_cd: action,
        target,
        ip_addr: 'test',
        result_cd: result,
        reg_dt: now(),
        actor_company_nm: null,
        actor_nm: null,
        detail: null,
        ...extra
      });
    },
    `audit ${action}`
  );
}
// 메일 기록: 인증코드·임시 비밀번호는 기록에 남기지 않는다(본문에서 가림). 실제 메일에만 들어간다. secret = 가릴 값
// 시스템 메일(인증코드·계정 안내): 요청자 = 'LOAHUB 시스템'. 그 밖(문의·업로드·취소·담당자 지정)은 메일을 일으킨 로그인 사용자 (FR-50, 12-20)
export const SYSTEM_MAIL = [
  'AUTH_CODE',
  'ACCOUNT_LOCK',
  'FIND_ID',
  'RESET_PWD',
  'TEMP_PWD',
  'FX_FAIL',
  'BACKUP_FAIL',
  'MAIL_FAIL'
];
// 메일 본문에 넣는 바로 가기 주소 (2026-12-21). 운영: 서비스 주소(VITE_SITE_URL, 예: https://loahub.net) 기준, 테스트: 지금 연 사이트 주소 기준
// 운영 서버(Spring/Node)는 설정값 loa.site-url 로 같은 주소를 만든다
export function siteLink(path) {
  const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
  const base = String(env.BASE_URL || '/').replace(/\/$/, '');
  const origin =
    String(env.VITE_SITE_URL || '').replace(/\/+$/, '') || (typeof location !== 'undefined' ? location.origin : '');
  return origin + base + path;
}
// 발신 정보 (NFR-13, 2026-12-21): 글자만(text/plain UTF-8, 이미지·HTML 없음). 운영: 발신 = 환경변수 LOA_MAIL_FROM, 회신(Reply-To) = 판매자 대표 메일.
// 스팸 방지는 운영 도메인 SPF·DKIM·DMARC 설정 (docs/dev-plan.md 10-1)
export const MAIL_FROM = 'LOAHUB <no-reply@to21.co.kr>';
export const mailFooter = contact =>
  '\n\n──\nLOAHUB 참조권 구매사이트 · ㈜티오이십일\n본 메일은 발신 전용입니다.' + (contact ? ' 문의: ' + contact : '');
export async function mail(kind, to, subject, body, secret) {
  const seller = (await rows('tb_seller'))[0] || {};
  body = String(body) + mailFooter(seller.email); // 모든 메일 공통 꼬리말
  const logBody = secret ? String(body).split(String(secret)).join('******') : body;
  const s = SYSTEM_MAIL.includes(kind) && kind !== 'TEMP_PWD' ? null : session(); // 임시비번발행은 시스템 메일이지만 발행한 관리자를 남긴다
  const req_type_cd = s ? s.type : 'SYSTEM',
    req_id = s ? s.id : null;
  let id;
  await mutate(
    'tb_mail_log',
    (rows, nextId) => {
      id = nextId();
      rows.push({
        mail_id: id,
        mail_kind_cd: kind,
        req_type_cd,
        req_id,
        to_addr: to,
        subject,
        body: logBody,
        reg_dt: now()
      });
    },
    `mail ${kind}`
  );
  return id; // 기록 번호 (문의처럼 메일과 연결해 둘 때, 12-21)
}
export const yn = b => (b ? 'Y' : 'N');
