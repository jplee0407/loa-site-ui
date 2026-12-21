// 칸 단위 암호화: 저장할 때 암호화, 읽을 때 복호화 (db/crypto-columns.json 기준)
// 운영 대응: Spring = JPA AttributeConverter(@Convert) + 저장 직전(@PrePersist/@PreUpdate) 지문 계산 / Node.js = 저장소(repository) 계층의 같은 함수
import { encrypt, decrypt, isEnc, blindIndex } from './crypto.js';

const toPlain = (type, s) => (type === 'n' ? (s === '' ? null : Number(s)) : s);
const empty = v => v == null || v === '';

// 읽기: 암호화 칸을 원래 값으로. memo(WeakMap)를 주면 '행 → {칸: [원래 값, 암호문]}'을 적어 두어 안 바뀐 칸은 같은 암호문을 다시 쓴다
export async function decryptRows(map, keys, table, rows, memo) {
  const cols = (map.columns || {})[table];
  if (!cols) return rows;
  const cache = decryptRows.cache || (decryptRows.cache = new Map());
  for (const r of rows) {
    const m = memo ? {} : null;
    for (const [c, type] of Object.entries(cols)) {
      const v = r[c];
      if (!isEnc(v)) continue;
      let p = cache.get(v);
      if (p === undefined) {
        p = await decrypt(v, keys);
        if (cache.size > 20000) cache.clear();
        cache.set(v, p);
      }
      r[c] = toPlain(type, p);
      if (m) m[c] = [r[c], v];
    }
    if (memo) memo.set(r, m);
  }
  return rows;
}
// 쓰기: 원래 값 → 암호문, 검색용 지문 칸 계산. 같은 행의 값이 안 바뀌었으면 예전 암호문을 그대로 둔다 (저장소 변경 최소화)
export async function encryptRows(map, keys, table, rows, memo) {
  const cols = (map.columns || {})[table] || {},
    bix = (map.blind_index || {})[table] || {};
  if (!Object.keys(cols).length && !Object.keys(bix).length) return rows;
  return Promise.all(
    rows.map(async r0 => {
      const r = { ...r0 },
        m = memo && memo.get(r0);
      for (const [c, b] of Object.entries(bix)) {
        if (isEnc(r0[c])) continue;
        /* 이미 암호문이면 예전 지문 유지 */ r[b.to] = empty(r0[c]) ? null : await blindIndex(b.kind, r0[c], keys);
      }
      for (const c of Object.keys(cols)) {
        const v = r0[c];
        if (empty(v) || isEnc(v)) continue;
        r[c] = m && m[c] && m[c][0] === v ? m[c][1] : await encrypt(String(v), keys);
      }
      return r;
    })
  );
}
// 검색용 지문 하나 계산 (예: 이메일로 회원 찾기 = WHERE email_bidx = ?)
export async function bidxFor(map, keys, table, col, value) {
  const b = ((map.blind_index || {})[table] || {})[col];
  if (!b) throw new Error('지문 칸이 없습니다: ' + table + '.' + col);
  return blindIndex(b.kind, value, keys);
}
