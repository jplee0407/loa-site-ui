// 관심물질 (FR-92): 검색창 위에 두고 눌러서 검색어로 넣는 CAS 번호
export const FAVORITE_MAX = 5;
export const FAVORITE_FULL = `관심물질은 ${FAVORITE_MAX}개까지 등록할 수 있습니다. 하나를 삭제한 뒤 등록해 주세요.`;

/** 검색창의 글에 CAS 번호를 세미콜론으로 이어 붙인다. 이미 있으면 그대로
 * @param {string} text @param {string} cas @param {number} max 한 번에 찾을 수 있는 수 @returns {{text: string, full: boolean}} */
export function appendTerm(text, cas, max) {
  const terms = text
    .split(';')
    .map(t => t.trim())
    .filter(Boolean);
  if (terms.includes(cas)) return { text, full: false };
  if (terms.length >= max) return { text, full: true };
  return { text: [...terms, cas].join(';'), full: false };
}
