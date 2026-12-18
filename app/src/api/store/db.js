// 파일 DB: 테이블 = 파일. 서비스 계층은 이 모듈만 쓴다 (운영에서는 서비스 계층이 Spring Boot 로 옮겨감)
import { dataMode } from '@/config';
import { localStore } from './localStore';
import { githubStore, ConflictError } from './githubStore';
export function store() { return dataMode() === 'local' ? localStore : githubStore; }
export function writable() { return store().writable; }
const cache = new Map(); // 짧은 캐시: 한 화면에서 같은 테이블을 여러 번 읽을 때
const TTL = 3000;
export async function table(n) {
  const c = cache.get(n); if (c && Date.now() - c.at < TTL) return c.p;
  const pr = store().load(n).then(t => t, e => { cache.delete(n); throw e; });
  cache.set(n, { at: Date.now(), p: pr }); return pr;
}
export async function rows(n) { return (await table(n)).rows; }
export function invalidate(n) { if (n) cache.delete(n); else cache.clear(); }
export function now() { const d = new Date(), z = x => ('0' + x).slice(-2); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; }
// 쓰기: 최신을 읽고 → 바꾸고 → 커밋. 충돌하면 다시 읽어 재시도 (같은 테이블 동시 저장 대비)
export async function mutate(n, fn, message) {
  for (let i = 0; i < 4; i++) {
    invalidate(n);
    const t = await store().load(n);
    const work = { rows: JSON.parse(JSON.stringify(t.rows)), next_id: t.next_id, sha: t.sha };
    const nextId = () => work.next_id++;
    const result = await fn(work.rows, nextId);
    try { await store().commit(n, work, message || ('update ' + n)); invalidate(n); return result; }
    catch (e) { if (!(e instanceof ConflictError) || i === 3) throw e; await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); }
  }
}
export async function putFile(path, b64, message) { return store().putFile(path, b64, message); }
export function fileUrl(path) { return store().fileUrl(path); }
export function resetLocal() { localStore.reset(); invalidate(); }
