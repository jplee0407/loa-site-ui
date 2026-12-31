// 일괄 등록의 검증 결과 (FR-42): 화면에 보일 줄 만들기, 올린 엑셀에 색칠해 내려받기, 엑셀에서 "맞음"을 고른 주의 읽기
import { warnText } from '@/domain/productImport';
import { normCas } from '@/domain/search';
import { COLUMNS, OPTIONS, amountHeader, currencyHeader, headerRowOf, readHeader } from './importForm';
import { safeCell, toXlsxBytes } from './xlsx';
import { saveBlob } from './file';

export const REVIEW_SHEET = '검증 결과',
  OK_WORD = '맞음';
const HEAD = ['구분', '엑셀 줄', 'CAS No.', '물질명', '칸', '사유', '주의 확인'];
const RED = 'FFFCA5A5',
  YELLOW = 'FFFDE68A',
  OLD_MARKS = [RED, YELLOW, 'FFFEE2E2']; // 다시 올린 파일에서 지울 색
const squeeze = v =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** 칸 이름: 'max_band' → '최대 톤수', 'price:T1' → '시험자료 금액 10~100톤 (T1)' */
export function cellLabel(cell, items) {
  const column = COLUMNS.find(c => c.key === cell);
  if (column) return column.label;
  const [kind, code] = cell.split(':'),
    item = items.find(x => x.item_cd === code) || { item_cd: code, item_nm: code };
  return squeeze(kind === 'price' ? amountHeader(item) : currencyHeader(item));
}
export const cellValue = (cell, value) => (OPTIONS[cell] && OPTIONS[cell][value]) || value || '(없음)';

/** "맞음"으로 확인하지 않은 주의 */
export const pendingWarns = row => row.warns.filter(w => !row.confirmed.includes(warnText(w)));

/** 검증 결과에 확인한 주의를 붙인다. 주의 내용이 엑셀에 적힌 것과 달라졌으면 확인하지 않은 것으로 본다 */
export function withConfirmed(rows, confirmed) {
  const keys = new Set(confirmed);
  return rows.map(row => ({
    ...row,
    confirmed: row.warns.map(warnText).filter(t => keys.has(confirmKey(row.cas_no, t)))
  }));
}
const confirmKey = (cas, text) => normCas(cas) + '|' + squeeze(text);

/** 올린 엑셀의 '검증 결과' 시트에서 "맞음"을 고른 주의. sheets = readSheets 결과 */
export function readConfirmed(sheets) {
  const sheet = sheets.find(s => s.name === REVIEW_SHEET);
  if (!sheet) return [];
  return sheet.rows.filter(r => r[0] === '주의' && squeeze(r[6]) === OK_WORD).map(r => confirmKey(r[2], r[5]));
}

/** 걸린 칸마다 한 줄. all = "맞음"으로 확인한 주의도 넣는다(엑셀의 '검증 결과' 시트) */
export function issueRows(rows, items, all = false) {
  const base = (row, x) => ({
    row_no: row.row_no,
    cas_no: row.cas_no,
    name_ko: row.name_ko,
    check: x.check,
    cell: x.cell,
    label: cellLabel(x.cell, items)
  });
  const errors = rows.flatMap(row => row.errors.map(e => ({ ...base(row, e), kind: '오류', text: e.text })));
  const warns = rows.flatMap(row =>
    (all ? row.warns : pendingWarns(row)).map(w => ({
      ...base(row, w),
      kind: '주의',
      text: warnText(w),
      ok: row.confirmed.includes(warnText(w))
    }))
  );
  return [...errors, ...warns];
}

export const NEW = '신규',
  CHANGED = '변경',
  SAME = '변경 없음';
/** 오류가 없는 줄의 구분: 신규, 변경(기존 상품의 값이 하나라도 달라짐), 변경 없음(기존 내용과 같음) */
export const groupOf = row => (row.kind === NEW ? NEW : row.changes.length ? CHANGED : SAME);

/** 신규·변경·변경 없음 상품의 변경 전과 후. 변경은 바뀐 칸마다 한 줄, 나머지는 한 줄 */
export function changeRows(rows, items) {
  return rows.flatMap(row => {
    const base = { cas_no: row.cas_no, name_ko: row.name_ko };
    if (row.kind === NEW) return [{ ...base, label: '신규 등록', before: '-', after: summary(row) }];
    if (!row.changes.length) return [{ ...base, label: SAME, before: '-', after: '-' }];
    return row.changes.map(c => ({
      ...base,
      label: cellLabel(c.cell, items),
      before: cellValue(c.cell, c.before),
      after: cellValue(c.cell, c.after)
    }));
  });
}
function summary(row) {
  const prices = Object.values(row.prices || {}).filter(([amount]) => amount).length;
  return [
    row.ke_no || 'KE 번호 없음',
    OPTIONS.max_band[row.max_band],
    OPTIONS.sale_yn[row.sale_yn],
    OPTIONS.kcia_yn[row.kcia_yn],
    `금액 ${prices}개 항목`
  ].join(' · ');
}

/** 올린 엑셀 전체에 걸린 칸만 색칠하고 맨 앞에 '검증 결과' 시트를 붙여 내려받는다 */
export async function downloadReviewed({ file, sheetName, rows, items }) {
  const { Workbook } = await import('exceljs').then(m => m.default || m);
  const wb = new Workbook();
  await wb.xlsx.load(await toXlsxBytes(file));
  const ws = wb.getWorksheet(sheetName),
    issues = issueRows(rows, items, true),
    columns = columnsOf(ws);
  clearMarks(ws, columns.headRow + 1);
  // 한 칸에 오류와 주의가 함께 있으면 오류 색이 남도록 주의부터 칠한다
  for (const x of issues.filter(x => !x.ok).sort((a, b) => (a.kind < b.kind ? 1 : -1))) {
    const at = columns.of[x.cell];
    if (at) paint(ws.getCell(x.row_no, at), x.kind === '오류' ? RED : YELLOW);
  }
  addReviewSheet(wb, ws, issues, columns.of);
  for (const sheet of wb.worksheets) {
    joinDropdowns(sheet);
    delete sheet.properties.outlineProperties; // exceljs가 이 속성을 표준과 다른 순서로 적어 엑셀이 파일을 열지 못한다. 줄 묶기는 이 속성이 없어도 된다
  }
  const bytes = await wb.xlsx.writeBuffer();
  saveBlob(new Blob([bytes]), file.name.replace(/(_검증결과)?\.\w+$/, '') + '_검증결과.xlsx');
}

const HEAD_WITHIN = 100; // 머리글을 찾아볼 줄 수
function columnsOf(ws) {
  const text = cell => cell.text || '';
  const rows = [];
  for (let no = 1; no <= Math.min(ws.rowCount, HEAD_WITHIN); no++) {
    const cells = [];
    ws.getRow(no).eachCell(cell => cells.push(text(cell)));
    rows.push(cells);
  }
  const headRow = headerRowOf(rows) + 1;
  const of = {};
  ws.getRow(headRow).eachCell((cell, at) => {
    const h = readHeader(text(cell));
    if (h) of[h.key || (h.price ? 'price:' + h.price : 'currency:' + h.currency)] = at;
  });
  return { headRow, of };
}
// 엑셀에서는 여러 칸이 모양 하나를 함께 쓰므로, 복사한 뒤에 색을 바꿔야 다른 칸까지 칠해지지 않는다
const paint = (cell, argb) => {
  cell.style = { ...cell.style, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb } } };
};
function clearMarks(ws, from) {
  // 값을 지운 줄에도 예전 색이 남아 있으므로 빈 줄까지 본다
  ws.eachRow({ includeEmpty: true }, (row, no) => {
    if (no < from) return;
    row.eachCell({ includeEmpty: true }, cell => {
      const color = cell.fill && cell.fill.fgColor && cell.fill.fgColor.argb;
      if (OLD_MARKS.includes(color)) cell.style = { ...cell.style, fill: { type: 'pattern', pattern: 'none' } };
    });
  });
}

/** 칸마다 하나씩인 드롭다운을 같은 열끼리 한 범위로 묶는다. 그대로 두면 exceljs가 한 칸에 두 범위를 겹쳐 적는다(X18:X4017과 X100:X4017) */
export function joinDropdowns(sheet) {
  const cells = Object.entries(sheet.dataValidations.model)
    .map(([address, rule]) => {
      const [, column, row] = /^([A-Z]+)(\d+)$/.exec(address) || [];
      return { address, column, row: +row, rule, key: column + JSON.stringify(rule) };
    })
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.row - b.row));
  const model = {};
  let run = null;
  const close = () => run && (model[`${run.column}${run.from}:${run.column}${run.to}`] = run.rule);
  for (const { address, column, row, rule, key } of cells) {
    if (!column) model[address] = rule;
    else if (run && run.key === key && row === run.to + 1) run.to = row;
    else {
      close();
      run = { key, column, from: row, to: row, rule };
    }
  }
  close();
  sheet.dataValidations.model = model;
}

function addReviewSheet(wb, ws, issues, columnOf) {
  const old = wb.getWorksheet(REVIEW_SHEET);
  if (old) wb.removeWorksheet(old.id);
  const sheet = wb.addWorksheet(REVIEW_SHEET, { views: [{ state: 'frozen', ySplit: 2, showGridLines: false }] });
  sheet.orderNo = -1; // 맨 앞
  wb.views = [{ ...(wb.views || [])[0], activeTab: 0, firstSheet: 0 }];
  sheet.addRow([
    `색칠된 칸을 고친 뒤 이 파일을 그대로 다시 올려 주세요. 값이 맞는 주의는 '주의 확인'에서 [${OK_WORD}]을 골라 주세요. 줄 번호를 누르면 그 칸으로 이동합니다.`
  ]);
  sheet.mergeCells(1, 1, 1, HEAD.length);
  sheet.addRow(HEAD);
  for (const x of issues) {
    const target = ws.getCell(x.row_no, columnOf[x.cell] || 1).address,
      link = { text: String(x.row_no), hyperlink: `#'${ws.name.replace(/'/g, "''")}'!${target}` };
    sheet.addRow([x.kind, link, x.cas_no, x.name_ko, x.label, x.text, x.ok ? OK_WORD : ''].map(safeCell));
  }
  styleReviewSheet(sheet, issues);
}
function styleReviewSheet(sheet, issues) {
  const line = { style: 'thin', color: { argb: 'FFCBD5E1' } },
    border = { top: line, left: line, bottom: line, right: line },
    solid = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } }),
    font = more => ({ name: '맑은 고딕', size: 10, ...more });
  [8, 9, 14, 28, 26, 70, 13].forEach((width, i) => {
    sheet.getColumn(i + 1).width = width;
  });
  sheet.getRow(1).height = 34;
  Object.assign(sheet.getCell(1, 1), { font: font({ bold: true }), alignment: { vertical: 'middle', wrapText: true } });
  sheet
    .getRow(2)
    .eachCell(cell =>
      Object.assign(cell, { font: font({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: solid('FF1E3A8A'), border })
    );
  issues.forEach((x, i) => {
    const no = i + 3;
    for (let c = 1; c <= HEAD.length; c++)
      Object.assign(sheet.getCell(no, c), {
        font: font(),
        border,
        alignment: { vertical: 'middle', wrapText: c === 6 }
      });
    sheet.getCell(no, 1).fill = solid(x.kind === '오류' ? RED : YELLOW);
    sheet.getCell(no, 2).font = font({ underline: true, color: { argb: 'FF1D4ED8' } });
    if (x.kind === '오류') sheet.getCell(no, 7).fill = solid('FFE2E8F0');
    else sheet.getCell(no, 7).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${OK_WORD}"`] };
  });
}
