// 브라우저 저장 (개발·자동 테스트용). 처음에는 data 폴더의 초기값을 쓰고, 저장하면 localStorage 에 둔다
const seeds = import.meta.glob('@seed/*.json', { eager: true, import: 'default' });
const SEED = {};
Object.keys(seeds).forEach(p => {
  const n = p.split('/').pop().replace('.json', '');
  SEED[n] = seeds[p];
});
const KEY = n => 'loadb:' + n;
const mem = {};
function read(n) {
  try {
    const v = localStorage.getItem(KEY(n));
    if (v) return JSON.parse(v);
  } catch (e) {
    if (mem[n]) return mem[n];
  }
  const s = SEED[n];
  if (!s) throw new Error('테이블이 없습니다: ' + n);
  return JSON.parse(JSON.stringify(s));
}
export const localStore = {
  kind: 'local',
  writable: true,
  async load(n) {
    const t = read(n);
    return { rows: t.rows, next_id: t.next_id, sha: 'local' };
  },
  async commit(n, table, message) {
    const v = JSON.stringify({ table: n, next_id: table.next_id, rows: table.rows });
    try {
      localStorage.setItem(KEY(n), v);
    } catch (e) {
      mem[n] = JSON.parse(v);
    }
    return { sha: 'local' };
  },
  async putFile(path, b64) {
    try {
      localStorage.setItem('loadf:' + path, b64);
    } catch (e) {
      mem['f:' + path] = b64;
    }
  },
  fileUrl(path) {
    const b = (() => {
      try {
        return localStorage.getItem('loadf:' + path);
      } catch (e) {
        return mem['f:' + path];
      }
    })();
    return b ? 'data:application/octet-stream;base64,' + b : import.meta.env.BASE_URL + 'seed/' + path;
  },
  reset() {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('loadb:') || k.startsWith('loadf:'))
        .forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    Object.keys(mem).forEach(k => delete mem[k]);
  }
};
