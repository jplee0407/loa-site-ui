// 견적서를 A4 쪽에 맞게 나누기 (화면에 그린 뒤 실제 높이를 재서 나눈다). PDF 저장과 단위가 같은 mm 기준
// 순서: ① 금액 표를 줄 단위로 → ② [비고] 상자를 줄 단위로 → ③ 회사 정보(바닥글)를 마지막 쪽 맨 아래로
const PAGE_BODY_MM = 297 - 28; // 위아래 여백 14mm씩을 뺀 높이
const TOP_GAP_MM = 10; // 다음 쪽 위 여백
const MAX_CUTS = 80; // 끝없이 도는 것을 막는 한도

const children = (el, sel) => [...el.querySelectorAll(sel)];

/** 문서 안에서의 위치를 재는 자 */
function rulerOf(doc) {
  const mm = doc.offsetWidth / 210,
    pageH = PAGE_BODY_MM * mm;
  const docTop = () => doc.getBoundingClientRect().top;
  const top = el => el.getBoundingClientRect().top - docTop();
  const bottom = el => el.getBoundingClientRect().bottom - docTop();
  const pageOf = y => Math.floor(y / pageH);
  return {
    mm,
    top,
    bottom,
    pageOf,
    pageEnd: page => (page + 1) * pageH,
    crosses: el => pageOf(top(el)) !== pageOf(bottom(el) - 1) // 쪽 경계에 걸림
  };
}
/** el 앞에 빈칸을 넣고 높이를 돌려받을 수 있게 한다 */
function insertGap(el) {
  const gap = document.createElement('div');
  gap.className = 'qsplit';
  el.parentNode.insertBefore(gap, el);
  return gap;
}
const setHeight = (gap, px) => (gap.style.height = Math.max(0, px) + 'px');
/** 상자 아래쪽을 y 까지 늘린다 */
const stretchTo = (box, r, y) => (box.style.minHeight = box.getBoundingClientRect().height + y - r.bottom(box) + 'px');

function firstRowToMove(table, r) {
  const rows = children(table, ':scope > tbody > tr');
  const cut = rows.findIndex((row, i) => i > 0 && r.crosses(row));
  if (cut > 0) return cut;
  return table.tFoot && rows.length > 1 && r.crosses(table.tFoot) ? rows.length - 1 : -1; // 합계 줄만 넘어가면 마지막 줄도 함께
}
/** 표를 cut 번째 줄에서 나누고 다음 쪽 표에 머리글을 다시 붙인다 */
function splitTable(table, cut, r) {
  const next = table.cloneNode(false),
    body = document.createElement('tbody');
  children(table, ':scope > colgroup, :scope > thead').forEach(n => next.appendChild(n.cloneNode(true)));
  next.appendChild(body);
  body.append(...children(table, ':scope > tbody > tr').slice(cut));
  if (table.tFoot) next.appendChild(table.tFoot);
  table.after(next);
  const gap = insertGap(next),
    end = r.bottom(table);
  setHeight(gap, r.pageEnd(r.pageOf(end)) - end + TOP_GAP_MM * r.mm);
  return next;
}
function paginateTable(table, r) {
  for (let n = 0; n < MAX_CUTS; n++) {
    const cut = firstRowToMove(table, r);
    if (cut < 0) return;
    table = splitTable(table, cut, r);
  }
}

const fillPage = (box, page, r) => {
  const y = r.pageEnd(page) - 3 * r.mm;
  if (y > r.bottom(box)) stretchTo(box, r, y);
};
/** [비고] 상자가 쪽 끝을 넘으면 다음 쪽에 "[비고] (계속)" 상자로 이어 쓴다. 소제목은 다음 줄과 같이 넘긴다 */
function splitNotes(box, cut, page, r) {
  const lines = children(box, ':scope > p'),
    next = box.cloneNode(false),
    title = document.createElement('h4');
  next.style.minHeight = '';
  title.textContent = '[비고] (계속)';
  next.append(title, ...lines.slice(cut));
  box.after(next);
  const gap = insertGap(next);
  fillPage(box, page, r);
  setHeight(gap, r.pageEnd(page) - r.bottom(box) + TOP_GAP_MM * r.mm);
  return next;
}
function paginateNotes(box, r) {
  for (let n = 0; box && n < MAX_CUTS; n++) {
    const lines = children(box, ':scope > p'),
      page = r.pageOf(r.top(box));
    let cut = lines.findIndex(p => {
      const linePage = r.pageOf(r.top(p));
      return linePage !== page || r.bottom(p) > r.pageEnd(linePage) - 4 * r.mm;
    });
    if (cut < 0) return;
    if (cut > 0 && lines[cut - 1].classList.contains('nt')) cut--;
    if (cut > 0) box = splitNotes(box, cut, page, r);
    else setHeight(insertGap(box), r.pageEnd(page) - r.top(box) + TOP_GAP_MM * r.mm); // 한 줄도 못 넣으면 상자째 다음 쪽으로
  }
}

/** 글은 쪽 안에 다 들어갔는데 문서 맨 아래 여백만 쪽 끝을 넘으면 PDF에 빈 쪽이 붙는다. 여백을 쪽 안에 남은 만큼으로 줄인다 */
function trimBottomPadding(doc, foot, r) {
  if (!doc.classList.contains('pdfmode')) return;
  const left = r.pageEnd(r.pageOf(r.top(foot))) - 1 - r.bottom(foot);
  if (left < parseFloat(getComputedStyle(doc).paddingBottom)) doc.style.paddingBottom = Math.max(0, left) + 'px';
}
/** 바닥글이 쪽 끝을 넘으면 다음 쪽으로 넘기고, 마지막 [비고] 상자를 늘려 바닥글을 쪽 맨 아래에 붙인다 */
function placeFooter(doc, r) {
  const foot = doc.querySelector('.qfootw'),
    lastBox = children(doc, '.qnotes').pop();
  if (!foot) return;
  if (r.bottom(foot) > r.pageEnd(r.pageOf(r.top(foot))) - 1) {
    const page = r.pageOf(r.top(foot));
    if (lastBox) fillPage(lastBox, r.pageOf(r.top(lastBox)), r);
    const gap = insertGap(foot);
    setHeight(gap, r.pageEnd(page) - r.bottom(gap) + TOP_GAP_MM * r.mm);
  }
  const page = r.pageOf(r.top(foot)),
    room = r.pageEnd(page) - 3 * r.mm - r.bottom(foot);
  if (room <= 0) return trimBottomPadding(doc, foot, r);
  if (lastBox && r.pageOf(r.top(lastBox)) === page) stretchTo(lastBox, r, r.bottom(lastBox) + room);
  else foot.style.marginTop = parseFloat(getComputedStyle(foot).marginTop) + room + 'px';
}

export function paginateQuote(doc) {
  const r = rulerOf(doc);
  children(doc, 'table.qtab').forEach(t => paginateTable(t, r));
  paginateNotes(doc.querySelector('.qnotes'), r);
  placeFooter(doc, r);
}
