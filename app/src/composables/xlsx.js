// 엑셀(xlsx) 내려받기·읽기 (SheetJS). 운영에서는 서버(Apache POI 등)로 옮길 수 있음
// 수식 주입(CSV/Excel Injection) 방지: = + - @ 탭 으로 시작하는 글자 칸은 앞에 ' 를 붙여 수식으로 실행되지 않게 한다
export const safeCell = v => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);
export async function downloadXlsx(name, head, rows, sheet = 'Sheet1') {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows].map(r => r.map(safeCell)));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, name);
}
/** 모든 시트를 읽는다: [{ name, rows }]. rows[0]이 엑셀 1번 줄 */
export async function readSheets(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return wb.SheetNames.map(name => ({
    name,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', range: 0 })
  }));
}
/** 예전 형식(xls, csv)을 xlsx 내용으로 바꾼다 */
export async function toXlsxBytes(file) {
  const bytes = await file.arrayBuffer();
  if (/\.xlsx$/i.test(file.name)) return bytes;
  const XLSX = await import('xlsx');
  return XLSX.write(XLSX.read(bytes, { type: 'array' }), { type: 'array', bookType: 'xlsx' });
}
