// 견적서 [비고]의 한 줄 (FR-85). 글자는 입력한 그대로 두고, 줄 앞의 기호와 글의 자리만 나눈다
import { esc } from './docText';
import { alignsNotes } from './docShared';

/** 줄 앞에 적은 기호와 번호: ※ * - • ① 1. 1) (1) 가. 숫자나 글의 일부(1.5배, -5%)는 기호로 보지 않는다 */
const MARK =
  /^(?:[※*•·○●◦▶■□①-⑳]|[-–](?=\s)|\d{1,2}[.)](?!\d)|\(\d{1,2}\)|[가나다라마바사아자차카타파하][.)](?=\s))\s*/;

/** @param {string} line @returns {{mark: string, text: string}} 둘을 이으면 입력한 줄과 같다 */
export function splitMark(line) {
  const mark = MARK.exec(line)?.[0] || '';
  return { mark, text: line.slice(mark.length) };
}
/** @param {any} ctx @param {string} line @param {string} [extraClass] */
export function noteLine(ctx, line, extraClass = '') {
  const open = '<p class="nl' + (extraClass && ' ' + extraClass) + '">';
  if (!alignsNotes(ctx)) return open + esc(line) + '</p>';
  const { mark, text } = splitMark(line);
  return open + (mark && '<span class="mk">' + esc(mark) + '</span>') + esc(text) + '</p>';
}
/** 비고의 묶음(공통, 물질별, 환경공단)을 잇는다. 소제목 없이 시작하는 묶음은 앞 묶음과 띄운다
 * @param {any} ctx @param {string[]} groups */
export const joinGroups = (ctx, groups) =>
  groups
    .filter(Boolean)
    .map((html, i) => (i && alignsNotes(ctx) ? html.replace(/^<p class="nl"/, '<p class="nl gs"') : html))
    .join('');
