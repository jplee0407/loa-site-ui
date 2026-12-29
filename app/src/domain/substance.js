// 기존화학물질 목록과 상품의 CAS·KE 번호·영문명을 견준다 (FR-90). 목록이 비어 있으면 견주지 않는다
// 서버의 SubstanceBook과 같은 규칙이며 시험 값은 rules/substance.json
import { parseCas } from './search';

const SHOWN_NAME = 200;
const text = v => String(v ?? '').trim();
export const keKey = v => text(v).toUpperCase();
const nameKey = v => v.replace(/\s/g, '').toLowerCase(); // 대문자와 띄어쓰기는 견주지 않는다

/** 견줄 준비. rows: [{ ke_no, name_en, cas_no(없으면 null) }], 목록 전체가 아니라 그 상품의 줄만 있어도 된다 */
export const substanceBook = (inUse, rows) => ({
  inUse,
  byCas: groupByCas(rows),
  byKe: new Map(rows.map(r => [keKey(r.ke_no), r]))
});

function groupByCas(rows) {
  const groups = new Map();
  for (const row of rows) if (row.cas_no) groups.set(row.cas_no, [...(groups.get(row.cas_no) || []), row]);
  return groups;
}

const mismatch = detail => [
  { check: 'KE_MISMATCH', cell: 'ke_no', text: 'KE 번호가 기존화학물질 목록과 다릅니다. ' + detail }
];

/** CAS와 KE 번호가 서로 다른 물질의 것이면 그 이유 [{ check, cell, text }]. KE 번호를 비웠으면 견주지 않는다 */
export function substanceErrors(row, book) {
  const cas = parseCas(row.cas_no);
  if (!book.inUse || !cas.ok || !text(row.ke_no)) return [];
  const sameCas = book.byCas.get(cas.std) || [],
    sameKe = book.byKe.get(keKey(row.ke_no));
  if (sameCas.length && !sameCas.includes(sameKe)) {
    const listed = sameCas
      .map(r => r.ke_no)
      .sort()
      .join(', ');
    return mismatch(`목록에서 ${cas.std}의 KE 번호는 ${listed}입니다.`);
  }
  if (!sameCas.length && sameKe && sameKe.cas_no)
    return mismatch(`목록에서 ${sameKe.ke_no}은(는) CAS ${sameKe.cas_no}의 번호입니다.`);
  return [];
}

/** 목록에 없거나 영문명이 다르면 알린다 [{ check, cell, reason, change }]. CAS와 KE가 어긋난 줄은 오류로만 알린다 */
export function substanceWarnings(row, book) {
  const cas = parseCas(row.cas_no);
  if (!book.inUse || !cas.ok || substanceErrors(row, book).length) return [];
  const sameKe = book.byKe.get(keKey(row.ke_no)),
    found = sameKe ? [sameKe] : book.byCas.get(cas.std) || [];
  if (!found.length)
    return [{ check: 'NOT_LISTED', cell: 'cas_no', reason: '기존화학물질 목록에 없음', change: cas.std }];
  if (!text(row.name_en) || found.some(r => hasName(r, row.name_en))) return [];
  const listed = found[0].name_en;
  return [
    {
      check: 'EN_DIFF',
      cell: 'name_en',
      reason: '영문명이 기존화학물질 목록과 다름',
      change: `${text(row.name_en)} (목록: ${listed.length > SHOWN_NAME ? listed.slice(0, SHOWN_NAME) + '…' : listed})`
    }
  ];
}

// 목록의 이름은 'Methanol; Methyl alcohol'처럼 여러 개일 수 있다. 하나와 같으면 맞다
const hasName = (listed, typed) =>
  [listed.name_en, ...listed.name_en.split(';')].map(nameKey).includes(nameKey(text(typed)));

/** 화면이 빈칸을 채울 값. 그 CAS의 물질이 목록에 하나뿐일 때만 있다: { ke_no, name_en } 또는 null */
export function fillFrom(casNo, book) {
  const found = book.byCas.get(parseCas(casNo).std) || [];
  if (found.length !== 1) return null;
  return { ke_no: found[0].ke_no, name_en: found[0].name_en.split(';')[0].trim() };
}
