// 견적서 [비고]의 한 줄 (FR-85). 글자는 입력한 그대로 두고, 줄 앞의 기호와 글의 자리만 나눈다
import { esc } from './docText';
import { alignsNotes, hasRateIcon, PLAIN_RATE_VERSION } from './docShared';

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
/** 동그라미 안의 달러. 글꼴과 상관없이 같은 모양으로 나오게 그림으로 둔다 */
const COIN =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="8" cy="8" r="7.2" fill="#1e3a8a"/><path d="M10.4 5.6C10 4.7 9.1 4.3 8 4.3c-1.4 0-2.4.7-2.4 1.8 0 2.5 5 1.3 5 3.8 0 1.1-1.1 1.8-2.6 1.8-1.3 0-2.3-.5-2.7-1.5M8 2.9v10.2" fill="none" stroke="#fff" stroke-width="1.25" stroke-linecap="round"/></svg>';
/** 적용 환율 줄. 프로그램이 넣는 줄이라 관리자가 입력한 ※와 다르게 표시한다 @param {any} ctx @param {string} text */
export const rateLine = (ctx, text) =>
  hasRateIcon(ctx)
    ? '<p class="nl fxnote' +
      (ctx.v >= PLAIN_RATE_VERSION ? ' plain' : '') +
      '"><span class="mk coin">' +
      COIN +
      '</span>' +
      esc(text) +
      '</p>'
    : noteLine(ctx, '※ ' + text, 'fxnote');
