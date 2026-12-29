// 기존화학물질 목록을 새 엑셀로 바꿀 때의 검사와 비교 (FR-90). 서버의 SubstanceRow, SubstanceListService와 같은 규칙
import { normCas, parseCas } from './search';
import { keKey, substanceBook, substanceErrors } from './substance';

const MAX_KE = 30,
  MAX_NAME = 1000,
  MAX_CAS = 30;
const text = v => String(v ?? '').trim();

/** 엑셀 한 줄 → 저장할 모양. CAS는 표준 모양으로 바꾸고, 모양이 다른 번호는 원본 그대로 둔다 */
export function toSubstance(row) {
  const cas = text(row.cas_no);
  return {
    ke_no: keKey(row.ke_no),
    seq_no: row.seq_no ?? row.row_no,
    name_en: text(row.name_en),
    cas_no: !cas || cas === '-' ? null : normCas(cas) || cas
  };
}

/** 고쳐야 올릴 수 있는 것: ['3행: …'] */
export function listProblems(rows) {
  const seen = new Set(),
    problems = [];
  for (const row of rows) {
    const problem = rowProblem(row, seen);
    if (problem) problems.push(`${row.row_no}행: ${problem}`);
  }
  return problems;
}
function rowProblem(row, seen) {
  const ke = keKey(row.ke_no);
  if (!ke) return 'KE 번호가 비어 있습니다.';
  if (ke.length > MAX_KE) return `KE 번호는 ${MAX_KE}자까지입니다.`;
  if (seen.has(ke)) return `KE 번호(${ke})가 두 번 있습니다.`;
  seen.add(ke);
  if (!text(row.name_en)) return '화학물질명이 비어 있습니다.';
  if (text(row.name_en).length > MAX_NAME) return `화학물질명은 ${MAX_NAME}자까지입니다.`;
  return text(row.cas_no).length > MAX_CAS ? 'CAS 번호를 확인해 주세요.' : '';
}

/** 지금 목록과 새 목록을 KE 번호로 견준 수. 연번만 바뀐 것은 세지 않는다 */
export function listDiff(before, after) {
  const old = new Map(before.map(r => [r.ke_no, r])),
    diff = { added: 0, removed: 0, changed: 0 };
  for (const row of after) {
    const same = old.get(row.ke_no);
    old.delete(row.ke_no);
    if (!same) diff.added++;
    else if (same.name_en !== row.name_en || same.cas_no !== row.cas_no) diff.changed++;
  }
  return { ...diff, removed: old.size };
}

export const countNoCas = list => list.filter(r => !r.cas_no).length;
/** 모양이나 확인 숫자가 맞지 않는 CAS 수. 원본에도 있어 막지 않고 알리기만 한다 */
export const countOddCas = list => list.filter(r => r.cas_no && !parseCas(r.cas_no).ok).length;

/** 새 목록과 CAS·KE 번호가 어긋나는 상품 */
export function productProblems(products, list) {
  const book = substanceBook(true, list);
  return products.flatMap(p =>
    substanceErrors(p, book).map(e => ({
      product_id: p.product_id,
      name_ko: p.name_ko,
      cas_no: p.cas_no,
      ke_no: p.ke_no,
      text: e.text
    }))
  );
}
