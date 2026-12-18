// 서비스 공통 (테스트 단계 파일 DB 구현 = 운영 Spring Boot 서비스의 기준 구현)
import { mutate, now } from '../store/db';
export class BizError extends Error { constructor(msg, code) { super(msg); this.code = code || 'BIZ'; } }
const SKEY = 'loa.session';
export function session() { try { return JSON.parse(sessionStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } }
export function setSession(s) { try { if (s) sessionStorage.setItem(SKEY, JSON.stringify(s)); else sessionStorage.removeItem(SKEY); } catch (e) {} }
export function requireMember() { const s = session(); if (!s || s.type !== 'MEMBER') throw new BizError('로그인이 필요합니다.', 'AUTH'); return s; }
export function requireAdmin(lead) { const s = session(); if (!s || s.type !== 'ADMIN') throw new BizError('관리자 로그인이 필요합니다.', 'AUTH'); if (lead && s.role !== 'LEAD') throw new BizError('본부장/팀장만 할 수 있습니다.', 'FORBIDDEN'); return s; }
export async function sha256(text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }
export async function hashPwd(pwd, salt) { salt = salt || Math.random().toString(36).slice(2, 10); return 'sha256$' + salt + '$' + await sha256(salt + pwd); }
export async function checkPwd(pwd, stored) { const [, salt, h] = String(stored).split('$'); return (await sha256(salt + pwd)) === h; }
export async function audit(action, target, result = 'OK', actor) {
  const s = actor || session() || { type: 'GUEST', login_id: '' };
  return mutate('tb_audit_log', (rows, nextId) => { rows.push({ log_id: nextId(), actor_type_cd: s.type, actor_id: s.login_id || '', action_cd: action, target, ip_addr: 'test', result_cd: result, reg_dt: now() }); }, `audit ${action}`);
}
export async function mail(kind, to, subject, body) {
  return mutate('tb_mail_log', (rows, nextId) => { rows.push({ mail_id: nextId(), mail_kind_cd: kind, to_addr: to, subject, body, reg_dt: now() }); }, `mail ${kind}`);
}
export const yn = b => (b ? 'Y' : 'N');
