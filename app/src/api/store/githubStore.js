// 데이터 저장소(공개 GitHub)를 파일 DB 로 쓴다. 읽기: 토큰이 있으면 API(최신), 없으면 raw(읽기 전용). 쓰기: Contents API 커밋
import { DATA_REPO, getToken } from '@/config';
import { encodeB64, decodeB64 } from './b64';
import { localStore } from './localStore';
const R = DATA_REPO;
const p = n => (R.dir ? R.dir + '/' : '') + n;
const api = path => `https://api.github.com/repos/${R.owner}/${R.repo}/contents/${encodeURI(path)}`;
const raw = path => `https://raw.githubusercontent.com/${R.owner}/${R.repo}/${R.branch}/${encodeURI(path)}`;
function headers() { return { Authorization: 'Bearer ' + getToken(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }; }
export class ConflictError extends Error {}
export const githubStore = {
  kind: 'github', get writable() { return !!getToken(); },
  async load(n) {
    const path = p(n + '.json');
    if (!getToken()) { const r = await fetch(raw(path) + '?t=' + Date.now(), { cache: 'no-store' }).catch(() => null); if (!r || r.status === 404) return localStore.load(n); /* 데이터 저장소 준비 전: 앱에 포함된 초기값으로 읽기 */ if (!r.ok) throw new Error('읽기 실패: ' + n + ' (' + r.status + ')'); const t = await r.json(); return { rows: t.rows, next_id: t.next_id, sha: null }; }
    const r = await fetch(api(path) + '?ref=' + R.branch, { headers: headers(), cache: 'no-store' });
    if (r.status === 401) throw new Error('토큰이 올바르지 않습니다. [데이터 연결]에서 다시 넣어 주세요.');
    if (!r.ok) throw new Error('읽기 실패: ' + n + ' (' + r.status + ')');
    const j = await r.json();
    let text = j.content ? decodeB64(j.content) : await (await fetch(j.download_url + '?t=' + Date.now(), { cache: 'no-store' })).text(); // 1MB 넘는 파일
    const t = JSON.parse(text); return { rows: t.rows, next_id: t.next_id, sha: j.sha };
  },
  async commit(n, table, message) {
    if (!getToken()) throw new Error('읽기 전용입니다. 저장하려면 [데이터 연결]에서 테스트용 토큰을 넣어 주세요.');
    const body = { message, branch: R.branch, sha: table.sha || undefined, content: encodeB64(JSON.stringify({ table: n, next_id: table.next_id, rows: table.rows }, null, 1) + '\n') };
    const r = await fetch(api(p(n + '.json')), { method: 'PUT', headers: headers(), body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) throw new ConflictError('다른 사람이 먼저 저장했습니다');
    if (!r.ok) throw new Error('저장 실패: ' + n + ' (' + r.status + ')');
    return { sha: (await r.json()).content.sha };
  },
  async putFile(path, b64, message) {
    if (!getToken()) throw new Error('읽기 전용입니다.');
    const r = await fetch(api(p(path)), { method: 'PUT', headers: headers(), body: JSON.stringify({ message: message || 'file ' + path, branch: R.branch, content: b64 }) });
    if (!r.ok) throw new Error('파일 저장 실패 (' + r.status + ')');
  },
  fileUrl(path) { return raw(p(path)); },
  reset() {}
};
