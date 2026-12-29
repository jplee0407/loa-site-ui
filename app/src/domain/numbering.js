// 문서 번호 매기기 규칙 (FR-17 견적번호, FR-25 신청서 문서번호) — 운영 서버(Spring/Node)도 같은 규칙. 시험 값: rules/numbering.json
// 운영에서는 같은 날 동시에 발급할 때 번호가 겹치지 않게 DB 잠금(SELECT … FOR UPDATE) 또는 날짜별 순번 표 안에서 계산한다

/** 'YYYY-MM-DDTHH:mm:ss' 또는 'YYYY-MM-DD' → 'YYYYMMDD'
 * @param {string} dt
 * @returns {string} */
export const ymd8 = dt => String(dt).slice(0, 10).replace(/-/g, '');

/** 견적번호: Q-발급일(YYYYMMDD)-그날 순번(3자리). 그날 이미 발급된 견적 수 + 1
 * @param {string[]} existing 지금까지 발급된 모든 견적번호
 * @param {string} today 'YYYY-MM-DD…' (서버 시각, 한국 시간)
 * @returns {string} 예: Q-20261221-004 */
export function nextQuoteNo(existing, today) {
  return nextNo('Q', existing, today);
}

/** 수기 견적번호 (FR-91): M-발급일-그날 순번(3자리). 회원의 견적번호와 따로 센다
 * @param {string[]} existing 지금까지 수기로 발급한 모든 견적번호
 * @param {string} today 'YYYY-MM-DD…'
 * @returns {string} 예: M-20261229-001 */
export function nextManualNo(existing, today) {
  return nextNo('M', existing, today);
}

/** @param {string} head @param {string[]} existing @param {string} today @returns {string} */
function nextNo(head, existing, today) {
  const p = head + '-' + ymd8(today);
  return p + '-' + String(existing.filter(n => n.startsWith(p)).length + 1).padStart(3, '0');
}

/** 신청서 문서번호: A-처음 발급일-그날 순번(3자리)-v버전.
 * 같은 신청 건은 앞부분을 유지하고 버전만 +1, 처음이면 그날 서로 다른 신청 건 수 + 1
 * @param {string[]} existing 지금까지 발급된 모든 문서번호
 * @param {{doc_no: string, version_no: number} | null} prev 이 신청 건의 마지막 문서 (없으면 null)
 * @param {string} today 'YYYY-MM-DD…'
 * @returns {{doc_no: string, version_no: number}} */
export function nextAppDocNo(existing, prev, today) {
  if (prev) {
    const v = prev.version_no + 1;
    return { doc_no: prev.doc_no.replace(/-v\d+$/, '') + '-v' + v, version_no: v };
  }
  const p = 'A-' + ymd8(today) + '-';
  const n = new Set(existing.filter(d => d.startsWith(p)).map(d => d.replace(/-v\d+$/, ''))).size + 1;
  return { doc_no: p + String(n).padStart(3, '0') + '-v1', version_no: 1 };
}
