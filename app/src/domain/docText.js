// 견적서·신청서에 글자를 넣을 때 함께 쓰는 도구: 특수문자 막기, 숫자 쉼표, 긴 이름 자르기, {{칸}} 채우기
const HTML_CHARS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => HTML_CHARS[c]);
export const num = n => Number(n).toLocaleString('ko-KR');

let measureCtx = null; // 글자 폭을 재는 캔버스 (한 번만 만듦)
/** 글자 폭(px). 화면이 없는 곳(단위 테스트)에서는 글자 종류로 어림한다 */
export function textWidth(text, px, bold) {
  try {
    measureCtx ||= document.createElement('canvas').getContext('2d');
    const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
    measureCtx.font = (bold ? '700 ' : '400 ') + px + 'px ' + family;
    return measureCtx.measureText(text).width * 1.04;
  } catch (e) {
    const ratio = c => (/[\u1100-\uD7A3]/.test(c) ? 1 : /[A-Z0-9]/.test(c) ? 0.64 : 0.54);
    return [...text].reduce((sum, c) => sum + ratio(c), 0) * px;
  }
}
/** 이름이 정해진 폭(maxPx)보다 길면 잘라서 "…"를 붙인다. 태그 없이 글자만 바꾸므로 미리보기와 PDF가 같다 */
export function fitW(text, maxPx, px, bold) {
  const full = String(text || '');
  if (textWidth(full, px, bold) <= maxPx) return full;
  const cutAt = n => full.slice(0, n).replace(/[\s,([-]+$/, '') + '…';
  let lo = 0,
    hi = full.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (textWidth(cutAt(mid), px, bold) <= maxPx) lo = mid;
    else hi = mid - 1;
  }
  return cutAt(lo);
}
/** 물질명이 - 와 / 뒤에서 둘로 나뉘지 않게. 빈칸은 그대로 둔다(줄바꿈 금지 빈칸은 신청서 글꼴에 없어 PDF에 네모로 찍힌다) */
export const nobr = t => String(t).replace(/([-/])/g, '$1\u2060');
/** 문구 안의 {{칸 이름}} 을 값으로 바꾼다. 값은 태그 없이 넣는다(PDF에서 글자가 겹치지 않게). 모르는 칸은 그대로 */
export const fill = (text, values) =>
  esc(text).replace(/\{\{(\S+?)\}\}/g, (_, k) => (values[k] != null ? esc(values[k]) : '{{' + k + '}}'));
