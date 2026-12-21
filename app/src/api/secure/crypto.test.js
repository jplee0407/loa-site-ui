// @vitest-environment node
// 형식 호환 검사: 브라우저용 구현(Web Crypto)과 서버 표준 구현(node:crypto — Java JCE 와 같은 규격)이 서로의 값을 읽는지 확인
import { describe, it, expect } from 'vitest';
import nc from 'node:crypto';
import {
  encrypt,
  decrypt,
  blindIndex,
  hashPassword,
  verifyPassword,
  needsRehash,
  randomDigits,
  unb64
} from './crypto.js';
import { encryptRows, decryptRows } from './fieldCrypto.js';

const KEYS = {
  cur: 'v1',
  enc: { v1: Buffer.alloc(32, 1).toString('base64') },
  bidx: Buffer.alloc(32, 2).toString('base64')
}; // 검증용 고정 키 (docs/dev/security.md 예시 값)

describe('칸 암호화 enc:v1 (AES-256-GCM)', () => {
  it('암호화 → 복호화', async () => {
    const c = await encrypt('홍길동', KEYS);
    expect(c.startsWith('enc:v1:')).toBe(true);
    expect(await decrypt(c, KEYS)).toBe('홍길동');
  });
  it('같은 값도 매번 다른 암호문 (IV 무작위)', async () => {
    expect(await encrypt('a', KEYS)).not.toBe(await encrypt('a', KEYS));
  });
  it('고정 IV 예시 값 (문서와 같아야 함)', async () => {
    const c = await encrypt('hong@example.com', KEYS, new Uint8Array(12));
    expect(c).toBe('enc:v1:AAAAAAAAAAAAAAAA11r2uzVee97+Cf4gX0euLA5jXfsXsX1vFRHR+6zzrhM=');
  });
  it('서버 구현(node:crypto)이 만든 암호문을 읽음', async () => {
    const iv = nc.randomBytes(12),
      ci = nc.createCipheriv('aes-256-gcm', Buffer.from(KEYS.enc.v1, 'base64'), iv);
    const ct = Buffer.concat([ci.update('010-1234-5678', 'utf8'), ci.final(), ci.getAuthTag()]);
    expect(await decrypt('enc:v1:' + Buffer.concat([iv, ct]).toString('base64'), KEYS)).toBe('010-1234-5678');
  });
  it('이 구현이 만든 암호문을 서버 구현이 읽음', async () => {
    const a = Buffer.from(unb64((await encrypt('7500000', KEYS)).split(':')[2]));
    const d = nc.createDecipheriv('aes-256-gcm', Buffer.from(KEYS.enc.v1, 'base64'), a.subarray(0, 12));
    d.setAuthTag(a.subarray(a.length - 16));
    expect(Buffer.concat([d.update(a.subarray(12, a.length - 16)), d.final()]).toString('utf8')).toBe('7500000');
  });
  it('위조된 암호문은 거부', async () => {
    const c = await encrypt('x', KEYS);
    const bad = c.slice(0, -4) + (c.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA');
    await expect(decrypt(bad, KEYS)).rejects.toThrow();
  });
  it('평문(예전 값)은 그대로', async () => {
    expect(await decrypt('plain', KEYS)).toBe('plain');
  });
});
describe('검색용 지문 (HMAC-SHA256)', () => {
  it('이메일은 대소문자·공백 무시, 서버 구현과 같음', async () => {
    const h = await blindIndex('email', '  Hong@Example.com ', KEYS);
    expect(h).toBe(nc.createHmac('sha256', Buffer.from(KEYS.bidx, 'base64')).update('hong@example.com').digest('hex'));
  });
});
describe('비밀번호 pbkdf2_sha256', () => {
  it('형식·검증·서버 구현과 같음', async () => {
    const salt = new Uint8Array(16).fill(3);
    const h = await hashPassword('test1234!', { salt, iter: 1000 });
    const [alg, it, s, d] = h.split('$');
    expect(alg).toBe('pbkdf2_sha256');
    expect(it).toBe('1000');
    expect(d).toBe(nc.pbkdf2Sync('test1234!', Buffer.from(s, 'base64'), 1000, 32, 'sha256').toString('base64'));
    expect(await verifyPassword('test1234!', h)).toBe(true);
    expect(await verifyPassword('test1234?', h)).toBe(false);
    expect(needsRehash(h)).toBe(true); // 반복 횟수가 기준(600000)보다 적으면 다음 로그인 때 다시 만듦
  });
  it('예전 형식(sha256$솔트$해시)도 확인 가능', async () => {
    const legacy = 'sha256$m1$' + nc.createHash('sha256').update('m1test1234!').digest('hex');
    expect(await verifyPassword('test1234!', legacy)).toBe(true);
    expect(needsRehash(legacy)).toBe(true);
  });
});
describe('칸 단위 변환 (crypto-columns.json)', () => {
  const MAP = {
    columns: { t: { nm: 's', amt: 'n' } },
    blind_index: { t: { email: { to: 'email_bidx', kind: 'email' } } }
  };
  it('숫자·빈 값·지문, 안 바뀐 칸은 같은 암호문 유지', async () => {
    const enc = await encryptRows(MAP, KEYS, 't', [
      { id: 1, nm: '김', amt: 1500.5, email: 'A@b.co' },
      { id: 2, nm: '', amt: null, email: '' }
    ]);
    expect(enc[0].amt.startsWith('enc:v1:')).toBe(true);
    expect(enc[1].amt).toBe(null);
    expect(enc[1].nm).toBe('');
    expect(enc[0].email_bidx).toHaveLength(64);
    const memo = new WeakMap();
    const dec = await decryptRows(MAP, KEYS, 't', JSON.parse(JSON.stringify(enc)), memo);
    expect(dec[0]).toMatchObject({ nm: '김', amt: 1500.5 });
    dec[0].amt = 2000;
    const again = await encryptRows(MAP, KEYS, 't', dec, memo);
    expect(again[0].nm).toBe(enc[0].nm);
    expect(again[0].amt).not.toBe(enc[0].amt);
  });
});
describe('보안 난수', () => {
  it('6자리 숫자', () => {
    expect(randomDigits(6)).toMatch(/^\d{6}$/);
  });
});
