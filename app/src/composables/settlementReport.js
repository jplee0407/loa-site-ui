// 구매요청 정산 보고서 (FR-37): 금액·환율은 접수한 신청서의 기준 견적서 값
import { NAVY, SUB, KRW, book, sheet, title, summary, header, cellOut, rowOut, save, stamp } from './reportSheet';
const DETAIL_COLS = [
  { label: 'No', width: 7, align: 'center' },
  { label: '문서번호', width: 20 },
  { label: '구매업체', width: 18 },
  { label: '물질', width: 22, wrap: true },
  { label: 'CAS', width: 12, align: 'center' },
  { label: '등록 톤수', width: 11, align: 'center' },
  { label: '업로드일', width: 11, align: 'center' },
  { label: '상태', width: 9, align: 'center' },
  { label: '실무 담당자', width: 10, align: 'center' },
  { label: '항목', width: 30, wrap: true },
  { label: '원래 금액', width: 13, fmt: KRW },
  { label: '통화', width: 6, align: 'center' },
  { label: '원화 금액', width: 14, fmt: KRW },
  { label: '견적서 환율 (고시일)', width: 20, wrap: true }
];
const TOTAL_COLS = [
  { label: '문서번호', width: 20 },
  { label: '구매업체', width: 18 },
  { label: '물질', width: 24, wrap: true },
  { label: 'CAS', width: 12, align: 'center' },
  { label: '등록 톤수', width: 11, align: 'center' },
  { label: '업로드일', width: 11, align: 'center' },
  { label: '상태', width: 9, align: 'center' },
  { label: '실무 담당자', width: 10, align: 'center' },
  { label: '원화 합계', width: 15, fmt: KRW },
  { label: 'α', width: 5, align: 'center' },
  { label: '견적서 환율 (고시일)', width: 20 }
];
const GRAY = { color: { argb: 'FF94A3B8' } }; // 취소 건
const WHITE_BOLD = { bold: true, color: { argb: 'FFFFFFFF' } };
const isCancel = a => a.status === '취소';
const sumKrw = apps => apps.reduce((s, a) => s + a.total_krw, 0);
const fxText = a => (a.fx ? a.fx + (a.fx_date ? ' (' + a.fx_date + ')' : '') : '');

/** 신청서 한 건: 항목마다 한 줄, 끝에 소계. 다음에 쓸 행 번호를 돌려준다 */
function applicationRows(ws, r, a, no) {
  const gray = isCancel(a) ? GRAY : {};
  a.lines.forEach((l, j) => {
    const first = j === 0;
    const info = [no, a.doc_no, a.company, a.product_nm, a.cas_no, a.band, a.upload_dt, a.status, a.owner_nm];
    const amounts = [l.name, l.value, l.value == null ? '' : l.cur, l.alpha ? 'α' : l.krw];
    const values = [...info.map(v => (first ? v : '')), ...amounts, first ? fxText(a) : ''];
    rowOut(ws.getRow(r++), values, DETAIL_COLS, { font: gray });
  });
  const row = ws.getRow(r++),
    look = { font: { bold: true, ...gray }, fill: SUB };
  ws.mergeCells(row.number, 1, row.number, 12);
  cellOut(row.getCell(1), '소계  ' + a.doc_no + (a.alpha ? '  (+ α 별도)' : ''), { align: 'right' }, look);
  cellOut(row.getCell(13), a.total_krw, DETAIL_COLS[12], look);
  cellOut(row.getCell(14), '', DETAIL_COLS[13], { fill: SUB });
  return r;
}
/** 첫째 시트: 신청서마다 항목별 금액 */
function detailSheet(wb, d) {
  const ok = d.apps.filter(a => !isCancel(a)),
    cancel = d.apps.filter(isCancel);
  const ws = sheet(wb, '정산 보고서', DETAIL_COLS.length);
  let r = title(ws, '구매요청 정산 보고서', [
    '조회 기간(업로드일): ' + d.from + ' ~ ' + d.to + ' · 취소 건 ' + (d.include_cancel ? '포함' : '제외'),
    '금액과 환율은 접수된 구매신청서의 기준 견적서에 적힌 값입니다(내려받는 날의 환율로 다시 계산하지 않음). 부가세와 정부수입인지는 넣지 않아 실제 청구 금액과 다릅니다.',
    '작성: ' + d.made_by + ' · ' + d.made_dt + ' · LOAHUB'
  ]);
  r = summary(ws, r, [
    ['접수 건수', ok.length + '건'],
    ['원화 합계(접수)', sumKrw(ok), KRW],
    ['취소 건수', cancel.length + '건'],
    ['원화 합계(취소)', sumKrw(cancel), KRW],
    ['α 포함 건', d.apps.filter(a => a.alpha).length + '건'],
    ['외화 항목 건', d.apps.filter(a => a.fx).length + '건']
  ]);
  r++;
  header(ws, r, DETAIL_COLS);
  r++;
  d.apps.forEach((a, i) => {
    r = applicationRows(ws, r, a, i + 1);
  });
  const tr = ws.getRow(r),
    look = { font: WHITE_BOLD, fill: NAVY };
  ws.mergeCells(r, 1, r, 12);
  const totalNm = '합계 (접수 ' + ok.length + '건' + (cancel.length ? ', 취소 제외' : '') + ')';
  cellOut(tr.getCell(1), totalNm, { align: 'right' }, look);
  cellOut(tr.getCell(13), sumKrw(ok), DETAIL_COLS[12], look);
  cellOut(tr.getCell(14), '', DETAIL_COLS[13], { fill: NAVY });
  tr.height = 22;
}
/** 둘째 시트: 건별 합계 (피벗·필터용) */
function totalSheet(wb, d) {
  const ws = sheet(wb, '건별 합계', TOTAL_COLS.length);
  let r = title(ws, '구매요청 건별 합계', [
    '조회 기간(업로드일): ' + d.from + ' ~ ' + d.to + ' · 작성: ' + d.made_by + ' · ' + d.made_dt
  ]);
  header(ws, r, TOTAL_COLS);
  r++;
  d.apps.forEach(a => {
    const info = [a.doc_no, a.company, a.product_nm, a.cas_no, a.band, a.upload_dt, a.status, a.owner_nm];
    const values = [...info, a.total_krw, a.alpha ? 'α' : '', fxText(a)];
    rowOut(ws.getRow(r++), values, TOTAL_COLS, isCancel(a) ? { font: GRAY } : {});
  });
}
export async function downloadSettlement(d) {
  const wb = await book();
  detailSheet(wb, d);
  totalSheet(wb, d);
  await save(wb, '정산보고서_' + d.from.replace(/-/g, '') + '-' + (d.to || stamp()).replace(/-/g, '') + '.xlsx');
}
