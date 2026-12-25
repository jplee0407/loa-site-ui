// 화면 출력(Ctrl+P, 오른쪽 클릭 > 인쇄): 보이는 화면을 A4 폭에 맞게 줄여 잘리지 않게 한다 (NFR-14)
// 구매자 화면은 세로, 표가 넓은 관리자 화면은 가로. 견적서·신청서 창이 열려 있으면 문서 전용 출력 모양(full.css)을 그대로 쓴다
const PX_PER_MM = 96 / 25.4;
const MARGIN_MM = 10;
const MIN_WIDTH = 1000; // 휴대폰에서 출력해도 PC 배치로 나오게
const PAPER = { portrait: 210, landscape: 297 };

/** 표가 옆으로 넘쳐 가려진 폭 @param {Element} sheet */
function hiddenWidth(sheet) {
  const boxes = [...sheet.querySelectorAll('.grid-wrap, .ag-grid-viewport')];
  return Math.max(0, ...boxes.map(box => box.scrollWidth - box.clientWidth));
}

function start() {
  if (document.querySelector('.modal.a4m')) return;
  const admin = document.querySelector('.a-main');
  const sheet = admin || document.querySelector('main') || document.body;
  const content = admin || sheet.querySelector('.wrap') || sheet;
  const paper = admin ? 'landscape' : 'portrait';
  const width = Math.max(MIN_WIDTH, Math.ceil(content.getBoundingClientRect().width + hiddenWidth(sheet)));
  const zoom = Math.min(1, ((PAPER[paper] - MARGIN_MM * 2) * PX_PER_MM) / width);
  const page = document.createElement('style');
  page.id = 'print-page';
  page.textContent = `@page { size: A4 ${paper}; margin: ${MARGIN_MM}mm; }`;
  finish();
  document.head.append(page);
  const root = document.documentElement;
  root.style.setProperty('--print-w', width + 'px');
  root.style.setProperty('--print-zoom', String(zoom));
  root.classList.add('print-fit');
}
function finish() {
  document.getElementById('print-page')?.remove();
  document.documentElement.classList.remove('print-fit');
}

export function usePrintFit() {
  window.addEventListener('beforeprint', start);
  window.addEventListener('afterprint', finish);
}
