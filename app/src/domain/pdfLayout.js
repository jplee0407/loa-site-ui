// PDF 만들기 보조 (12-24): 아이폰 사파리에서도 PC와 같은 모양이 나오게 한다. savePdf(domain/docs.js)가 씀
const IOS_CANVAS_AREA = 16000000; // 아이폰은 이보다 큰 그림(점 수)을 못 만든다
const BREAK_ALWAYS = ['always', 'page', 'left', 'right'];
const BREAK_AVOID = ['avoid', 'avoid-page'];

/** @param {ParentNode} root @param {string} sel @returns {HTMLElement[]} */
const findAll = (root, sel) => /** @type {HTMLElement[]} */ ([...root.querySelectorAll(sel)]);

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** 사파리 엔진(아이폰은 크롬 앱도 같은 엔진)인지. PC 크롬·엣지는 아님 */
const isSafari = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);

/** 쪽 경계에 걸리는 요소를 다음 쪽으로 넘긴다. 화면이 아니라 문서 맨 위를 기준으로 재므로, 화면이 밀리거나 확대돼 있어도 빈 쪽이 생기지 않는다
 * @param {HTMLElement} root 문서 상자 @param {number} pageH 한 쪽 높이(px) @param {string[]} avoid 나누지 않을 요소 */
export function breakPages(root, pageH, avoid) {
  const avoidSel = avoid.join(',');
  const top = y => y - root.getBoundingClientRect().top;
  root.querySelectorAll('*').forEach(el => {
    const style = getComputedStyle(el),
      box = el.getBoundingClientRect(),
      start = top(box.top),
      end = top(box.bottom);
    const crosses = Math.floor(start / pageH) !== Math.floor(end / pageH) && box.height <= pageH;
    const keepWhole = el.matches(avoidSel) || BREAK_AVOID.includes(style.breakInside);
    if (!(el.matches('.pbreak') || BREAK_ALWAYS.includes(style.breakBefore) || (keepWhole && crosses))) return;
    const pad = document.createElement('div');
    pad.className = 'pdf-pad';
    pad.style.height = pageH - (start % pageH) + 'px';
    el.before(pad);
  });
}

/** 신청서: 쪽마다 정확한 높이의 상자에 나눠 담는다. 줄 높이의 작은 오차가 쌓여 뒤쪽 제목이 두 쪽에 걸쳐 잘리는 것을 막는다
 * @param {HTMLElement} doc breakPages 를 거친 신청서 @param {number} pageH 나눌 때 쓴 쪽 높이 @param {number} cutH PDF가 실제로 자르는 높이 */
export function boxPages(doc, pageH, cutH) {
  const docTop = doc.getBoundingClientRect().top;
  const placed = [...doc.children]
    .filter(el => !el.classList.contains('pdf-pad'))
    .map(el => ({ el, page: Math.floor((el.getBoundingClientRect().top - docTop + 0.5) / pageH) }));
  const boxes = [];
  placed.forEach(({ el, page }) => {
    while (boxes.length <= page) boxes.push(document.createElement('div'));
    boxes[page].append(el);
  });
  boxes.forEach((box, i) => {
    box.style.cssText = `display: flow-root; height: ${i < boxes.length - 1 ? cutH : cutH - 1}px`; // 마지막 1px: 빈 쪽 방지
  });
  doc.querySelectorAll(':scope > .pdf-pad').forEach(pad => pad.remove());
  doc.append(...boxes);
}

/** 글이 한 줄에 들어가 있는 칸인지 */
function isOneLine(el) {
  if (!el.textContent.trim() || getComputedStyle(el).display.startsWith('inline')) return false;
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()].filter(r => r.width > 0);
  if (!rects.length) return false;
  const middles = rects.map(r => (r.top + r.bottom) / 2);
  return Math.max(...middles) - Math.min(...middles) < Math.min(...rects.map(r => r.height)) / 2;
}
/** 사본으로 옮길 때 사파리가 잃어버리는 것(표 칸 너비, 한 줄 글)을 표시해 둔다 @param {HTMLElement} root */
export function markLayout(root) {
  if (!isSafari()) return; // 다른 브라우저는 그대로 잘 옮긴다
  findAll(root, 'col').forEach(col => (col.dataset.pdfWidth = col.style.width));
  findAll(root, '*').forEach(el => isOneLine(el) && (el.dataset.pdfLine = '1'));
}
/** 표시해 둔 것을 사본에 되살린다 @param {Document} doc */
export function restoreLayout(doc) {
  findAll(doc, 'col[data-pdf-width]').forEach(col => (col.style.width = col.dataset.pdfWidth));
  findAll(doc, '[data-pdf-line]').forEach(line =>
    [line, ...findAll(line, '*')].forEach(el => {
      el.style.whiteSpace = el.style.whiteSpace.startsWith('pre') ? 'pre' : 'nowrap';
    })
  );
}
/** PDF 부품(html2pdf)이 그림을 자르는 한 쪽 높이(px) @param {HTMLElement} root @param {number} ratio 높이÷너비 @param {number} scale */
export const cutHeight = (root, ratio, scale) =>
  Math.floor(Math.floor(Math.ceil(root.getBoundingClientRect().width) * scale) * ratio) / scale;

/** 그림 배율: 보통 2배. 아이폰에서 긴 문서는 한도 안으로 낮춘다 @param {HTMLElement} root */
export function canvasScale(root) {
  if (!isIos()) return 2;
  return Math.min(2, Math.sqrt(IOS_CANVAS_AREA / (root.offsetWidth * root.offsetHeight)));
}
