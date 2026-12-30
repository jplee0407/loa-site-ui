// 검색 규칙 (FR-01)·CAS 번호 규칙 (FR-01, FR-40) — 운영 서버(Spring/Node)도 같은 규칙으로 옮긴다
// 검색어: 세미콜론(;)으로 구분, CAS 번호·물질명 섞어 최대 5개
// CAS 번호: 숫자·하이픈(-)·띄어쓰기로만 된 검색어. 하이픈 없이 써도 표준 모양(7440-02-0)으로 바꿔 비교한다
//   표준 모양 = 앞부분(2~7자리)-가운데(2자리)-확인 숫자(1자리)
//   확인 숫자 = 확인 숫자를 뺀 숫자를 뒤에서부터 1,2,3…을 곱해 더한 합을 10으로 나눈 나머지 (CAS 공식 규칙)
// 물질명: 국문·영문 이름에 들어 있으면 찾음 (대소문자 무시). 똑같은 것 → 그 글자로 시작 → 들어 있는 것 순서 (FR-02)
// 결과: 검색어 순서대로. 같은 물질은 한 번만. 맞는 물질이 없는 검색어는 { term, not_found: true } 줄,
//   확인 숫자가 틀린 CAS 번호는 { term, not_found: true, cas_invalid: true } 줄
export const MAX_TERMS = 5;
export const splitTerms = q =>
  String(q || '')
    .split(';')
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, MAX_TERMS);
// CAS 번호로 볼 검색어인지 (숫자가 하나 이상 있고 숫자·하이픈·띄어쓰기만)
export const looksCas = t => /^[\d\s-]+$/.test(String(t || '').trim()) && /\d/.test(t);
// 표준 모양으로 바꾸기. 자릿수(5~10)가 안 맞으면 null
export function normCas(t) {
  const d = String(t || '')
    .replace(/[\s-]/g, '')
    .replace(/^0+/, '');
  if (!/^\d{5,10}$/.test(d)) return null;
  return d.slice(0, -3) + '-' + d.slice(-3, -1) + '-' + d.slice(-1);
}
// 확인 숫자가 맞는지 (표준 모양을 넣는다)
export function casCheckOk(std) {
  const m = /^(\d{2,7})-(\d{2})-(\d)$/.exec(String(std || ''));
  if (!m) return false;
  const body = (m[1] + m[2]).split('').reverse();
  const sum = body.reduce((s, x, i) => s + Number(x) * (i + 1), 0);
  return sum % 10 === Number(m[3]);
}
// CAS 번호 검사: { std: 표준 모양 또는 null, ok: 맞는 번호인지 }
export function parseCas(t) {
  const std = normCas(t);
  return { std, ok: !!std && casCheckOk(std) };
}
export const isCas = looksCas; // 화면에서 '결과 없음' 줄을 CAS 칸에 둘지 정할 때
export const CAS_ERR = 'CAS 번호를 확인해 주세요. (예: 7440-02-0)';
const NOT_FOUND = 3;
/** 찾은 순서: 0 똑같음, 1 그 글자로 시작, 2 들어 있음, 3 없음. 여러 칸이면 가장 앞선 것 @param {any[]} texts @param {string} word */
function foundRank(texts, word) {
  const rank = text => (text === word ? 0 : text.startsWith(word) ? 1 : text.includes(word) ? 2 : NOT_FOUND);
  return Math.min(NOT_FOUND, ...texts.map(t => rank(String(t ?? '').toLowerCase())));
}
/** 글자가 들어 있는 줄만 찾은 순서대로. 순위가 같으면 원래 순서 그대로 @param {any[]} rows @param {string} q @param {(row: any) => any[]} textsOf */
export function byFound(rows, q, textsOf) {
  const word = String(q || '')
    .trim()
    .toLowerCase();
  if (!word) return rows;
  return rows
    .map(row => ({ row, rank: foundRank(textsOf(row), word) }))
    .filter(x => x.rank < NOT_FOUND)
    .sort((a, b) => a.rank - b.rank)
    .map(x => x.row);
}
export function matchSearch(products, q) {
  const out = [],
    seen = new Set();
  for (const term of splitTerms(q)) {
    let hit;
    if (looksCas(term)) {
      const c = parseCas(term);
      if (!c.ok) {
        out.push({ term, not_found: true, cas_invalid: true });
        continue;
      }
      hit = products.filter(p => normCas(p.cas_no) === c.std);
      if (!hit.length) {
        out.push({ term: c.std, not_found: true });
        continue;
      }
    } else {
      hit = byFound(products, term, p => [p.name_ko, p.name_en]);
      if (!hit.length) {
        out.push({ term, not_found: true });
        continue;
      }
    }
    for (const p of hit)
      if (!seen.has(p.product_id)) {
        seen.add(p.product_id);
        out.push({ ...p, term });
      }
  }
  return out;
}

const SORT_COLUMNS = ['cas_no', 'name_ko', 'ke_no', 'max_band'];
/** 결과가 없는 검색어는 늘 맨 뒤에 둔다. 모르는 칸이면 검색어 순서 그대로 */
function sortRows(rows, column, dir) {
  if (!SORT_COLUMNS.includes(column)) return rows;
  const sign = dir === 'asc' ? 1 : -1,
    value = row => row[column] ?? '';
  const found = rows
    .filter(row => !row.not_found)
    .sort((a, b) => (value(a) > value(b) ? sign : value(a) < value(b) ? -sign : 0));
  return [...found, ...rows.filter(row => row.not_found)];
}
/**
 * 검색 결과에서 한 페이지만 (FR-02). 서버의 SearchOrder와 같은 규칙이다
 * @param {any[]} rows matchSearch의 결과 전체
 * @param {{page?: number, size?: number, sort?: string, dir?: string}} query
 */
export function searchPage(rows, { page = 1, size = 20, sort = '', dir = '' }) {
  const start = (page - 1) * size;
  return {
    rows: sortRows(rows, sort, dir).slice(start, start + size),
    total: rows.length,
    missing: rows.filter(row => row.not_found).length,
    page,
    size
  };
}
