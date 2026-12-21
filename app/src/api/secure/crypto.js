// 보안 기본 기능 (NFR-07, NFR-12). 브라우저·Node.js(18+) 공용 — Web Crypto(globalThis.crypto.subtle)만 쓴다.
// 저장 형식은 라이브러리에 묶이지 않는 표준 방식이라 운영(Spring Boot / Node.js)에서 같은 값을 그대로 읽고 쓴다.
// 형식·Java/Node 예시·검증용 예시 값: docs/dev/security.md
//
//  ① 칸 암호화  enc:v1:<base64( IV 12바이트 ‖ 암호문 ‖ GCM 태그 16바이트 )>   AES-256-GCM, 추가 인증 데이터(AAD) 없음
//     - v1 = 키 버전. 키를 바꿀 때는 v2 키를 추가하고, 읽을 때 앞의 버전으로 키를 고른다 (예전 값도 계속 읽힘)
//  ② 검색용 지문(블라인드 인덱스)  소문자 16진수( HMAC-SHA256( 지문 키, 정규화한 값 ) )  — 암호문은 매번 달라 검색이 안 되므로 따로 둔다
//  ③ 비밀번호  pbkdf2_sha256$<반복 횟수>$<base64 솔트 16바이트>$<base64 해시 32바이트>   PBKDF2-HMAC-SHA256 (단방향)
const C = () => globalThis.crypto;
const te = new TextEncoder(),
  td = new TextDecoder();
export const ENC_PREFIX = 'enc:';
export const PBKDF2_ITER = 600000; // OWASP 2023 권고값 (PBKDF2-HMAC-SHA256)

export function b64(bytes) {
  let s = '';
  const a = new Uint8Array(bytes);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
}
export function unb64(str) {
  const s = atob(str);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
export function hex(bytes) {
  return Array.from(new Uint8Array(bytes))
    .map(x => x.toString(16).padStart(2, '0'))
    .join('');
}
export function randomBytes(n) {
  return C().getRandomValues(new Uint8Array(n));
}
// 보안용 난수 (Math.random 금지): 0 ≤ 값 < max
export function randomInt(max) {
  const lim = Math.floor(0x100000000 / max) * max;
  let v;
  do {
    v = C().getRandomValues(new Uint32Array(1))[0];
  } while (v >= lim);
  return v % max;
}
export function randomDigits(n) {
  let s = '';
  for (let i = 0; i < n; i++) s += randomInt(10);
  return s;
}

const keyCache = new Map();
async function aesKey(b64key) {
  if (!keyCache.has('a' + b64key))
    keyCache.set('a' + b64key, C().subtle.importKey('raw', unb64(b64key), 'AES-GCM', false, ['encrypt', 'decrypt']));
  return keyCache.get('a' + b64key);
}
async function hmacKey(b64key) {
  if (!keyCache.has('h' + b64key))
    keyCache.set(
      'h' + b64key,
      C().subtle.importKey('raw', unb64(b64key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    );
  return keyCache.get('h' + b64key);
}

export const isEnc = v => typeof v === 'string' && v.startsWith(ENC_PREFIX);
// keys = { enc: { v1: '<base64 32바이트>', ... }, cur: 'v1', bidx: '<base64 32바이트>' }
export async function encrypt(plain, keys, iv) {
  const ver = keys.cur;
  iv = iv || randomBytes(12);
  const ct = new Uint8Array(
    await C().subtle.encrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      await aesKey(keys.enc[ver]),
      te.encode(String(plain))
    )
  );
  const out = new Uint8Array(12 + ct.length);
  out.set(iv, 0);
  out.set(ct, 12);
  return ENC_PREFIX + ver + ':' + b64(out);
}
export async function decrypt(val, keys) {
  if (!isEnc(val)) return val; // 아직 암호화하지 않은 예전 값은 그대로 (점진 전환)
  const [, ver, body] = val.split(':');
  const k = keys.enc[ver];
  if (!k) throw new Error('암호화 키 버전이 없습니다: ' + ver);
  const a = unb64(body);
  return td.decode(
    await C().subtle.decrypt(
      { name: 'AES-GCM', iv: a.subarray(0, 12), tagLength: 128 },
      await aesKey(k),
      a.subarray(12)
    )
  );
}
// 지문 만들기 전 정규화: 이메일은 앞뒤 공백 제거 + 소문자, 그 밖은 앞뒤 공백 제거
export function normalize(kind, v) {
  const s = String(v == null ? '' : v).trim();
  return kind === 'email' ? s.toLowerCase() : s;
}
export async function blindIndex(kind, v, keys) {
  return hex(await C().subtle.sign('HMAC', await hmacKey(keys.bidx), te.encode(normalize(kind, v))));
}

// ---- 비밀번호 (단방향)
async function pbkdf2(pwd, salt, iter) {
  const k = await C().subtle.importKey('raw', te.encode(pwd), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(
    await C().subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256)
  );
}
export async function hashPassword(pwd, opt = {}) {
  const salt = opt.salt || randomBytes(16),
    iter = opt.iter || PBKDF2_ITER;
  return `pbkdf2_sha256$${iter}$${b64(salt)}$${b64(await pbkdf2(pwd, salt, iter))}`;
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
} // 시간 차이로 정답을 추측하지 못하게
async function sha256hex(text) {
  return hex(await C().subtle.digest('SHA-256', te.encode(text)));
}
export async function verifyPassword(pwd, stored) {
  const p = String(stored || '').split('$');
  if (p[0] === 'pbkdf2_sha256' && p.length === 4) return same(b64(await pbkdf2(String(pwd), unb64(p[2]), +p[1])), p[3]);
  if (p[0] === 'sha256' && p.length === 3) return same(await sha256hex(p[1] + pwd), p[2]); // 12-19 이전 테스트 형식: 맞으면 로그인 때 새 형식으로 바꿔 저장
  return false;
}
export const needsRehash = stored => !String(stored || '').startsWith('pbkdf2_sha256$' + PBKDF2_ITER + '$');
