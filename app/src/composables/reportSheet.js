// 보고서 형식 엑셀 (2026-12-20): 제목 띠·작성 정보·요약·표(머리글 고정·자동 필터·인쇄 설정)를 갖춘 xlsx를 만든다 (ExcelJS, 글꼴·테두리·숫자 서식)
// 운영 이관: 같은 모양을 서버(Apache POI / exceljs)로 옮겨도 되고, 화면에서 그대로 만들어도 된다(자료는 서비스가 준다)
import { safeCell } from './xlsx';
export const NAVY = 'FF1E3A8A',
  TINT = 'FFEFF4FF',
  LINE = 'FFCBD5E1',
  SUB = 'FFF1F5F9',
  MUTED = 'FF64748B',
  FONT = '맑은 고딕';
const thin = { style: 'thin', color: { argb: LINE } };
export const box = { top: thin, left: thin, bottom: thin, right: thin };
export const fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
export const KRW = '#,##0';

export async function book() {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LOAHUB';
  wb.created = new Date();
  return wb;
}
export function sheet(wb, name, width) {
  const ws = wb.addWorksheet(name, {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
    }
  });
  ws.headerFooter.oddFooter = '&L&8LOAHUB · ㈜티오이십일&R&8&P / &N 쪽';
  ws.properties.defaultRowHeight = 18;
  ws.__w = width;
  return ws;
}
// 제목 띠 + 작성 정보 줄(들). 반환: 다음에 쓸 행 번호
export function title(ws, text, metas) {
  ws.mergeCells(1, 1, 1, ws.__w);
  const t = ws.getCell(1, 1);
  t.value = text;
  t.font = { name: FONT, size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  t.fill = fill(NAVY);
  t.alignment = { vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 34;
  metas.forEach((m, i) => {
    ws.mergeCells(2 + i, 1, 2 + i, ws.__w);
    const c = ws.getCell(2 + i, 1);
    c.value = m;
    c.font = { name: FONT, size: 9.5, color: { argb: MUTED } };
    c.alignment = { indent: 1 };
  });
  return 2 + metas.length + 1;
}
// 요약 상자: [[이름, 값, 서식]] 을 한 줄에 2칸씩
// 이름이 좁은 칸에서 잘리지 않게 칸을 합친다. spots = 왼쪽·오른쪽 상자의 [이름 첫 칸, 이름 끝 칸, 값 첫 칸, 값 끝 칸]
const SUMMARY_SPOTS = [
  [1, 2, 3, 3],
  [4, 4, 5, 6]
];
export function summary(ws, r0, items, spots = SUMMARY_SPOTS) {
  ws.getCell(r0, 1).value = '요약';
  ws.getCell(r0, 1).font = { name: FONT, size: 11, bold: true, color: { argb: NAVY } };
  items.forEach(([k, v, fmt], i) => {
    const r = r0 + 1 + Math.floor(i / 2);
    const [nameFrom, nameTo, valueFrom, valueTo] = spots[i % 2];
    if (nameTo > nameFrom) ws.mergeCells(r, nameFrom, r, nameTo);
    const kc = ws.getCell(r, nameFrom);
    kc.value = k;
    kc.font = { name: FONT, size: 10, color: { argb: MUTED } };
    kc.fill = fill(SUB);
    kc.border = box;
    if (valueTo > valueFrom) ws.mergeCells(r, valueFrom, r, valueTo);
    const vc = ws.getCell(r, valueFrom);
    vc.value = v;
    vc.font = { name: FONT, size: 11, bold: true };
    vc.border = box;
    vc.alignment = { horizontal: 'right' };
    if (fmt) vc.numFmt = fmt;
  });
  return r0 + 2 + Math.ceil(items.length / 2);
}
export function header(ws, r, cols) {
  const row = ws.getRow(r);
  cols.forEach((c, i) => {
    const x = row.getCell(i + 1);
    x.value = c.label;
    x.font = { name: FONT, size: 10, bold: true, color: { argb: NAVY } };
    x.fill = fill(TINT);
    x.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } };
    x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    ws.getColumn(i + 1).width = c.width || 12;
  });
  row.height = 24;
  ws.views = [{ state: 'frozen', ySplit: r, showGridLines: false }];
  ws.autoFilter = { from: { row: r, column: 1 }, to: { row: r, column: cols.length } };
  ws.pageSetup.printTitlesRow = r + ':' + r;
}
export function cellOut(x, v, c, extra = {}) {
  x.value = v == null || v === '' ? (c.blank ?? null) : v === '-' ? '-' : safeCell(v); // '-'(해당 없음)는 수식이 아니므로 그대로
  x.font = { name: FONT, size: 10, ...(extra.font || {}) };
  x.border = box;
  if (c.fmt && typeof v === 'number') x.numFmt = c.fmt;
  x.alignment = {
    vertical: 'middle',
    horizontal: c.align || (typeof v === 'number' ? 'right' : 'left'),
    wrapText: !!c.wrap
  };
  if (extra.fill) x.fill = fill(extra.fill);
}
export async function save(wb, name) {
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export const stamp = () => {
  const d = new Date(),
    z = x => ('0' + x).slice(-2);
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`;
};
/** 줄 하나에 값들을 차례로 넣는다. cols = 칸마다의 서식 */
export const rowOut = (row, values, cols, extra) =>
  values.forEach((v, i) => cellOut(row.getCell(i + 1), v, cols[i] || {}, extra));
