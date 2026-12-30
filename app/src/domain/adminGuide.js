// 관리자 매뉴얼의 규칙 (FR-93): 새로 바뀐 장, 찾기

/** @typedef {[string, string, string]} Effect 관리자가 바꾼 것, 구매자 화면에서 보이는 곳, 바뀌는 때 */
/** 매뉴얼 한 장. change 는 이번 판에서 바뀐 내용(처음 쓴 장은 없음). effects 가 비면 noEffect 에 이유를 적는다
 * @typedef {{id: string, group: string, title: string, path: string, ver: number, date: string, change?: string, body: string, effects?: Effect[], noEffect?: string}} Chapter */

export const NEW_DAYS = 30;

/** 바뀐 지 30일이 안 됐는지. 나중에 들어온 관리자에게 오래된 변경까지 NEW 로 보이지 않게 한다
 * @param {Chapter} chapter @param {string} today 'YYYY-MM-DD' @returns {boolean} */
export function isRecent(chapter, today) {
  const days = (Date.parse(today) - Date.parse(chapter.date)) / 86400000;
  return !!chapter.change && days < NEW_DAYS;
}
/** @param {Chapter} chapter @param {Record<string, number>} reads 장마다 읽은 판 @param {string} today @returns {boolean} */
export const isUnread = (chapter, reads, today) => isRecent(chapter, today) && (reads[chapter.id] || 0) < chapter.ver;

/** 장의 모든 글자 @param {Chapter} chapter @returns {string} */
const textOf = chapter =>
  [chapter.title, chapter.body.replace(/\*\*/g, ''), ...(chapter.effects || []).map(row => row.join(' '))].join('\n');
/** 찾은 장과, 찾은 글자가 든 첫 줄. 띄어쓰기로 나눈 낱말이 모두 있어야 한다
 * @param {Chapter[]} chapters @param {string} typed @returns {{chapter: Chapter, line: string}[]} */
export function findChapters(chapters, typed) {
  const words = typed.trim().toLowerCase().split(/\s+/);
  return chapters.flatMap(chapter => {
    const text = textOf(chapter);
    if (!words.every(word => text.toLowerCase().includes(word))) return [];
    const line = text.split('\n').find(one => one.toLowerCase().includes(words[0])) || '';
    return [{ chapter, line: line.replace(/^(# |! |- |\d+\. |\|)\s*/, '').replace(/\s*\|\s*/g, ' · ') }];
  });
}
