// 데이터 저장소(공개 GitHub)를 파일 DB 로 쓴다. 읽기: 토큰이 있으면 API(최신), 없으면 raw(읽기 전용). 쓰기: Contents API 커밋
import { DATA_REPO, getToken } from '@/config';
import { encodeB64, decodeB64 } from './b64';
import { localStore } from './localStore';
const R = DATA_REPO;
const storeErr = m => Object.assign(new Error(m), { code: 'STORE' }); // 테스트 저장소 안내(화면에 그대로 보여 줌)
const p = n => (R.dir ? R.dir + '/' : '') + n;
const api = path => `https://api.github.com/repos/${R.owner}/${R.repo}/contents/${encodeURI(path)}`;
const raw = path => `https://raw.githubusercontent.com/${R.owner}/${R.repo}/${R.branch}/${encodeURI(path)}`;
function headers() {
  return {
    Authorization: 'Bearer ' + getToken(),
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}
export class ConflictError extends Error {}
// GitHub 은 저장 직후 몇 초간 이전 내용을 돌려줄 수 있다(읽기 지연). 이 브라우저가 방금 저장한 내용을 기억해 두고,
// 읽은 결과가 '내가 덮어쓴 옛 버전'이면 방금 저장한 내용을 쓴다. 다른 사람이 그 뒤에 저장한 새 버전이면 그쪽을 쓴다.
const RK = 'loa.recent'; // 새로고침해도 2분간 유지
const recent = new Map(
  (() => {
    try {
      return JSON.parse(sessionStorage.getItem(RK) || '[]')
        .filter(([, v]) => Date.now() - v.at < 120000)
        .map(([n, v]) => [n, { ...v, old: new Set(v.old) }]);
    } catch (e) {
      return [];
    }
  })()
);
function keep() {
  try {
    sessionStorage.setItem(
      RK,
      JSON.stringify(
        [...recent].filter(([, v]) => Date.now() - v.at < 120000).map(([n, v]) => [n, { ...v, old: [...v.old] }])
      )
    );
  } catch (e) {
    /* 용량 초과 등: 메모리에만 */
  }
}
export const githubStore = {
  kind: 'github',
  get writable() {
    return !!getToken();
  },
  async load(n) {
    const path = p(n + '.json');
    if (!getToken()) {
      const r = await fetch(raw(path) + '?t=' + Date.now(), { cache: 'no-store' }).catch(() => null);
      if (!r || r.status === 404) return localStore.load(n);
      /* 데이터 저장소 준비 전: 앱에 포함된 초기값으로 읽기 */ if (!r.ok)
        throw new Error('읽기 실패: ' + n + ' (' + r.status + ')');
      const t = await r.json();
      return { rows: t.rows, next_id: t.next_id, sha: null };
    }
    const r = await fetch(api(path) + '?ref=' + R.branch, { headers: headers(), cache: 'no-store' });
    if (r.status === 404) {
      const t = await localStore.load(n);
      return { rows: t.rows, next_id: t.next_id, sha: null };
    } // 새 테이블이 데이터 저장소에 아직 없음: 앱에 포함된 초기값(처음 저장할 때 파일이 생김)
    if (r.status === 401)
      throw storeErr('[테스트] 데이터 저장소 토큰이 올바르지 않습니다. [데이터 연결]에서 다시 입력해 주세요.');
    if (!r.ok) throw new Error('읽기 실패: ' + n + ' (' + r.status + ')');
    const j = await r.json();
    let text = j.content
      ? decodeB64(j.content)
      : await (await fetch(j.download_url + '?t=' + Date.now(), { cache: 'no-store' })).text(); // 1MB 넘는 파일
    const k = recent.get(n);
    if (k && j.sha !== k.sha && k.old.has(j.sha))
      return { rows: JSON.parse(JSON.stringify(k.rows)), next_id: k.next_id, sha: k.sha };
    const t = JSON.parse(text);
    return { rows: t.rows, next_id: t.next_id, sha: j.sha };
  },
  async commit(n, table, message) {
    if (!getToken())
      throw storeErr('[테스트] 읽기 전용 상태입니다. 저장하려면 [데이터 연결]에서 테스트용 토큰을 입력해 주세요.');
    const body = {
      message,
      branch: R.branch,
      sha: table.sha || undefined,
      content: encodeB64(JSON.stringify({ table: n, next_id: table.next_id, rows: table.rows }, null, 1) + '\n')
    };
    const r = await fetch(api(p(n + '.json')), { method: 'PUT', headers: headers(), body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) throw new ConflictError('다른 사람이 먼저 저장했습니다');
    if (!r.ok) throw new Error('저장 실패: ' + n + ' (' + r.status + ')');
    const sha = (await r.json()).content.sha;
    const prev = recent.get(n);
    const old = new Set(prev ? prev.old : []);
    if (table.sha) old.add(table.sha);
    if (prev) old.add(prev.sha);
    old.delete(sha);
    recent.set(n, { sha, rows: JSON.parse(JSON.stringify(table.rows)), next_id: table.next_id, old, at: Date.now() });
    keep();
    return { sha };
  },
  async putFile(path, b64, message) {
    if (!getToken())
      throw storeErr('[테스트] 읽기 전용 상태입니다. 저장하려면 [데이터 연결]에서 테스트용 토큰을 입력해 주세요.');
    const r = await fetch(api(p(path)), {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ message: message || 'file ' + path, branch: R.branch, content: b64 })
    });
    if (!r.ok) throw new Error('파일 저장 실패 (' + r.status + ')');
  },
  fileUrl(path) {
    return raw(p(path));
  },
  reset() {}
};
