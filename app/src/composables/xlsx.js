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
export async function readXlsx(file) {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
}
