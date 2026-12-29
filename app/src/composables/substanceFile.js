// 기존화학물질 목록 엑셀 읽기와 업로드 양식 (FR-90). 칸은 이름으로 찾으므로 받은 원본 목록도 그대로 올릴 수 있다
import { readSheets } from './xlsx';
import { box, fill, FONT, NAVY, save, TINT } from './reportSheet';

const COLUMNS = [
  { key: 'seq_no', label: '연번', width: 10 },
  { key: 'ke_no', label: 'KE 번호', width: 16, must: true },
  { key: 'name_en', label: '화학물질명', width: 60, must: true },
  { key: 'cas_no', label: 'CAS NO(일반)', width: 18, must: true },
  { key: 'cas_digits', label: 'CAS NO(NO)', width: 18 }
];
const FORM_ROWS = 2000; // 글자 서식을 미리 넣어 두는 줄 수. 넘어도 올릴 수 있다
const clean = v => String(v ?? '').trim();
const headKey = v => clean(v).replace(/\s/g, '').toUpperCase();
const guide = message => Object.assign(new Error(message), { code: 'SUBSTANCE_FILE' });

/** 엑셀 → [{ row_no(엑셀 줄 번호), seq_no, ke_no, name_en, cas_no }] */
export async function readSubstanceFile(file) {
  let sheets;
  try {
    sheets = await readSheets(file);
  } catch {
    throw guide('엑셀 파일을 읽지 못했습니다. xlsx 파일인지 확인해 주세요.');
  }
  const heads = sheets.map(s => s.rows.findIndex(r => r.some(v => headKey(v) === 'KE번호'))),
    at = heads.findIndex(h => h >= 0);
  if (at < 0) throw guide("머리글('KE 번호')을 찾을 수 없습니다. [업로드 양식 다운로드]의 칸 이름을 확인해 주세요.");
  const rows = sheets[at].rows,
    head = rows[heads[at]].map(headKey),
    spot = Object.fromEntries(COLUMNS.map(c => [c.key, head.indexOf(headKey(c.label))]));
  const missing = COLUMNS.filter(c => c.must && spot[c.key] < 0).map(c => c.label);
  if (missing.length) throw guide(`엑셀에 '${missing.join("', '")}' 칸이 없습니다.`);
  const list = rows
    .map((cells, i) => toRow(cells, i + 1, spot))
    .slice(heads[at] + 1)
    .filter(r => r.ke_no || r.name_en || r.cas_no);
  if (!list.length) throw guide('목록에 물질이 없습니다. 머리글 아래에 물질을 입력해 주세요.');
  return list;
}
function toRow(cells, row_no, spot) {
  const at = key => (spot[key] < 0 ? '' : clean(cells[spot[key]]));
  const seq = Number(at('seq_no'));
  return {
    row_no,
    seq_no: Number.isInteger(seq) && seq > 0 ? seq : null,
    ke_no: at('ke_no'),
    name_en: at('name_en'),
    cas_no: at('cas_no') || at('cas_digits')
  };
}

/** 빈 양식. CAS 번호가 날짜로 바뀌지 않게 칸을 글자 서식으로 둔다 */
export async function downloadSubstanceForm() {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook(),
    ws = wb.addWorksheet('기존화학물질', { views: [{ state: 'frozen', ySplit: 1 }] });
  COLUMNS.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width;
    const cell = ws.getCell(1, i + 1);
    cell.value = c.label;
    cell.font = { name: FONT, size: 10, bold: true, color: { argb: NAVY } };
    cell.fill = fill(TINT);
    cell.border = box;
    for (let r = 2; r <= FORM_ROWS + 1; r++) ws.getCell(r, i + 1).numFmt = '@';
  });
  await save(wb, '기존화학물질_업로드양식.xlsx');
}
