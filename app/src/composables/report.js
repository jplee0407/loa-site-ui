// 보고서 형식 엑셀 (2026-12-20): 제목 띠·작성 정보·요약·표(머리글 고정·자동 필터·인쇄 설정)를 갖춘 xlsx를 만든다 (ExcelJS, 글꼴·테두리·숫자 서식)
// 운영 이관: 같은 모양을 서버(Apache POI / exceljs)로 옮겨도 되고, 화면에서 그대로 만들어도 된다(자료는 서비스가 준다)
import { safeCell } from './xlsx';
const NAVY = 'FF1E3A8A', TINT = 'FFEFF4FF', LINE = 'FFCBD5E1', SUB = 'FFF1F5F9', MUTED = 'FF64748B', FONT = '맑은 고딕';
const thin = { style: 'thin', color: { argb: LINE } }, box = { top: thin, left: thin, bottom: thin, right: thin };
const fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const KRW = '#,##0', NUM = '#,##0.##';

async function book() { const { default: ExcelJS } = await import('exceljs'); const wb = new ExcelJS.Workbook(); wb.creator = 'LOAHUB'; wb.created = new Date(); return wb; }
function sheet(wb, name, width) {
  const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
  ws.headerFooter.oddFooter = '&L&8LOAHUB · ㈜티오이십일&R&8&P / &N 쪽'; ws.properties.defaultRowHeight = 18; ws.__w = width; return ws;
}
// 제목 띠 + 작성 정보 줄(들). 반환: 다음에 쓸 행 번호
function title(ws, text, metas) {
  ws.mergeCells(1, 1, 1, ws.__w); const t = ws.getCell(1, 1); t.value = text; t.font = { name: FONT, size: 16, bold: true, color: { argb: 'FFFFFFFF' } }; t.fill = fill(NAVY); t.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(1).height = 34;
  metas.forEach((m, i) => { ws.mergeCells(2 + i, 1, 2 + i, ws.__w); const c = ws.getCell(2 + i, 1); c.value = m; c.font = { name: FONT, size: 9.5, color: { argb: MUTED } }; c.alignment = { indent: 1 }; });
  return 2 + metas.length + 1;
}
// 요약 상자: [[이름, 값, 서식]] 을 한 줄에 2칸씩
function summary(ws, r0, items) {
  ws.getCell(r0, 1).value = '요약'; ws.getCell(r0, 1).font = { name: FONT, size: 11, bold: true, color: { argb: NAVY } };
  items.forEach(([k, v, fmt], i) => { const r = r0 + 1 + Math.floor(i / 2), c = 1 + (i % 2) * 3;
    const kc = ws.getCell(r, c); kc.value = k; kc.font = { name: FONT, size: 10, color: { argb: MUTED } }; kc.fill = fill(SUB); kc.border = box;
    ws.mergeCells(r, c + 1, r, c + 2); const vc = ws.getCell(r, c + 1); vc.value = v; vc.font = { name: FONT, size: 11, bold: true }; vc.border = box; vc.alignment = { horizontal: 'right' }; if (fmt) vc.numFmt = fmt; });
  return r0 + 2 + Math.ceil(items.length / 2);
}
function header(ws, r, cols) {
  const row = ws.getRow(r); cols.forEach((c, i) => { const x = row.getCell(i + 1); x.value = c.label; x.font = { name: FONT, size: 10, bold: true, color: { argb: NAVY } }; x.fill = fill(TINT); x.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } }; x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; ws.getColumn(i + 1).width = c.width || 12; });
  row.height = 24; ws.views = [{ state: 'frozen', ySplit: r, showGridLines: false }]; ws.autoFilter = { from: { row: r, column: 1 }, to: { row: r, column: cols.length } };
  ws.pageSetup.printTitlesRow = r + ':' + r;
}
function cellOut(x, v, c, extra = {}) {
  x.value = v == null || v === '' ? (c.blank ?? null) : v === '-' ? '-' : safeCell(v); // '-'(해당 없음)는 수식이 아니므로 그대로 x.font = { name: FONT, size: 10, ...(extra.font || {}) }; x.border = box;
  if (c.fmt && typeof v === 'number') x.numFmt = c.fmt; x.alignment = { vertical: 'middle', horizontal: c.align || (typeof v === 'number' ? 'right' : 'left'), wrapText: !!c.wrap }; if (extra.fill) x.fill = fill(extra.fill);
}
async function save(wb, name) { const buf = await wb.xlsx.writeBuffer(); const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
const stamp = () => { const d = new Date(), z = x => ('0' + x).slice(-2); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`; };

// ---- 구매요청 정산 보고서 (FR-37): 금액·환율은 날인본으로 올라온 신청서 그대로
export async function downloadSettlement(d) {
  const wb = await book(); const ok = d.apps.filter(a => a.status !== '취소'), cancel = d.apps.filter(a => a.status === '취소');
  const sum = l => l.reduce((s, a) => s + a.total_krw, 0);
  const cols = [{ label: 'No', width: 5, align: 'center' }, { label: '문서번호', width: 20 }, { label: '구매업체', width: 18 }, { label: '물질', width: 22, wrap: true }, { label: 'CAS', width: 12, align: 'center' }, { label: '등록 톤수', width: 11, align: 'center' }, { label: '업로드일', width: 11, align: 'center' }, { label: '상태', width: 9, align: 'center' }, { label: '실무 담당자', width: 10, align: 'center' },
    { label: '항목', width: 30, wrap: true }, { label: '원래 금액', width: 13, fmt: NUM }, { label: '통화', width: 6, align: 'center' }, { label: '원화 금액', width: 14, fmt: KRW }, { label: '신청서 환율 (고시일)', width: 20, wrap: true }];
  const ws = sheet(wb, '정산 보고서', cols.length);
  let r = title(ws, '구매요청 정산 보고서', ['조회 기간(업로드일): ' + (d.from || '처음') + ' ~ ' + (d.to || '오늘') + ' · 취소 건 ' + (d.include_cancel ? '포함' : '제외'), '금액·환율은 날인본으로 접수된 참조권 구매신청서(업로드할 때의 문서번호)에 적힌 값 그대로입니다. 부가세 별도, α(노출 시나리오 등 별도 협의)는 합계에서 뺍니다.', '작성: ' + d.made_by + ' · ' + d.made_dt + ' · LOAHUB']);
  r = summary(ws, r, [['접수 건수', ok.length + '건'], ['원화 합계(접수)', sum(ok), KRW], ['취소 건수', cancel.length + '건'], ['원화 합계(취소)', sum(cancel), KRW], ['α 포함 건', d.apps.filter(a => a.alpha).length + '건'], ['외화 항목 건', d.apps.filter(a => a.fx).length + '건']]);
  r++; header(ws, r, cols); r++;
  d.apps.forEach((a, i) => {
    const gray = a.status === '취소' ? { color: { argb: 'FF94A3B8' } } : {};
    a.lines.forEach((l, j) => { const row = ws.getRow(r++); const info = j === 0 ? [i + 1, a.doc_no, a.company, a.product_nm, a.cas_no, a.band, a.upload_dt, a.status, a.owner_nm] : ['', '', '', '', '', '', '', '', ''];
      [...info, l.name, l.value, l.value == null ? '' : l.cur, l.alpha ? 'α' : l.krw, j === 0 && a.fx ? a.fx + (a.fx_date ? ' (' + a.fx_date + ')' : '') : ''].forEach((v, k) => cellOut(row.getCell(k + 1), v, cols[k], { font: gray })); });
    const row = ws.getRow(r++); ws.mergeCells(row.number, 1, row.number, 12); cellOut(row.getCell(1), '소계  ' + a.doc_no + (a.alpha ? '  (+ α 별도)' : ''), { align: 'right' }, { font: { bold: true, ...gray }, fill: SUB });
    cellOut(row.getCell(13), a.total_krw, cols[12], { font: { bold: true, ...gray }, fill: SUB }); cellOut(row.getCell(14), '', cols[13], { fill: SUB });
  });
  const tr = ws.getRow(r); ws.mergeCells(r, 1, r, 12); cellOut(tr.getCell(1), '합계 (접수 ' + ok.length + '건' + (cancel.length ? ', 취소 제외' : '') + ')', { align: 'right' }, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: NAVY });
  cellOut(tr.getCell(13), sum(ok), cols[12], { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: NAVY }); cellOut(tr.getCell(14), '', cols[13], { fill: NAVY }); tr.height = 22;
  // 두 번째 시트: 건별 합계 (피벗·필터용)
  const c2 = [{ label: '문서번호', width: 20 }, { label: '구매업체', width: 18 }, { label: '물질', width: 24, wrap: true }, { label: 'CAS', width: 12, align: 'center' }, { label: '등록 톤수', width: 11, align: 'center' }, { label: '업로드일', width: 11, align: 'center' }, { label: '상태', width: 9, align: 'center' }, { label: '실무 담당자', width: 10, align: 'center' }, { label: '원화 합계', width: 15, fmt: KRW }, { label: 'α', width: 5, align: 'center' }, { label: '신청서 환율 (고시일)', width: 20 }];
  const w2 = sheet(wb, '건별 합계', c2.length); let r2 = title(w2, '구매요청 건별 합계', ['조회 기간(업로드일): ' + (d.from || '처음') + ' ~ ' + (d.to || '오늘') + ' · 작성: ' + d.made_by + ' · ' + d.made_dt]); header(w2, r2, c2); r2++;
  d.apps.forEach(a => { const row = w2.getRow(r2++); [a.doc_no, a.company, a.product_nm, a.cas_no, a.band, a.upload_dt, a.status, a.owner_nm, a.total_krw, a.alpha ? 'α' : '', a.fx ? a.fx + (a.fx_date ? ' (' + a.fx_date + ')' : '') : ''].forEach((v, k) => cellOut(row.getCell(k + 1), v, c2[k], a.status === '취소' ? { font: { color: { argb: 'FF94A3B8' } } } : {})); });
  await save(wb, '정산보고서_' + (d.from || '처음').replace(/-/g, '') + '-' + (d.to || stamp()).replace(/-/g, '') + '.xlsx');
}

// ---- 일반 목록 보고서 (상품 목록 등): cols = [{ label, width, fmt, align, v: row => 값 }]
export async function downloadListReport({ file, title: tt, metas = [], cols, rows, sheetName = '목록' }) {
  const wb = await book(); const ws = sheet(wb, sheetName, cols.length + 1); const all = [{ label: 'No', width: 5, align: 'center' }, ...cols];
  let r = title(ws, tt, metas); header(ws, r, all); r++;
  rows.forEach((x, i) => { const row = ws.getRow(r++); all.forEach((c, k) => cellOut(row.getCell(k + 1), k === 0 ? i + 1 : c.v(x), c, i % 2 ? { fill: 'FFFAFBFD' } : {})); });
  await save(wb, (file || tt) + '_' + stamp() + '.xlsx');
}

// ---- 상품 목록 보고서 (FR-79, 2026-12-21): 1시트 = 물질마다 한 줄 + [별지 2] 항목별 가격, 2시트 = 물질 × 항목 한 줄씩(필터·피벗용)
// d = { rows: listProductsAdmin 결과(화면에서 걸러진 줄), items: getPriceItems(), cond, made }
const BAND_NM = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
const CUR_FMT = { KRW: '#,##0', EUR: '"€ "#,##0', USD: '"$ "#,##0' }, CUR_NM = { KRW: '원', EUR: '유로', USD: '달러' };
const GRP_NM = { 1: '참조권 구매비용', 2: '컨설팅 비용' };
export async function downloadProductReport(d) {
  const wb = await book(); const items = d.items.slice().sort((a, b) => a.sort_ord - b.sort_ord);
  const sold = (p, it) => p.sale_yn === 'Y' && !(it.band_no != null && it.band_no > p.max_band); // 판매하지 않는 톤수 구간은 '-'
  const price = (p, it) => (sold(p, it) && p.prices && p.prices[it.item_cd] && p.prices[it.item_cd].amt != null ? p.prices[it.item_cd] : null);
  const ymd = v => (v ? String(v).slice(0, 10) : '');
  const base = [{ label: 'No', width: 5, align: 'center', v: (p, i) => i + 1 }, { label: '담당자', width: 9, align: 'center', v: p => p.owner_nm }, { label: '견적 담당자', width: 10, align: 'center', v: p => p.quote_nm }, { label: 'CAS No.', width: 13, align: 'center', v: p => p.cas_no }, { label: '물질명', width: 22, wrap: true, v: p => p.name_ko },
    { label: '영문명', width: 22, wrap: true, v: p => p.name_en }, { label: 'KE 번호', width: 12, align: 'center', v: p => p.ke_no }, { label: '판매 구분', width: 8, align: 'center', v: p => (p.sale_yn === 'Y' ? '판매' : '비판매') }, { label: '화산협 구분', width: 9, align: 'center', v: p => (p.sale_yn === 'Y' ? (p.kcia_yn === 'Y' ? '화산협' : '비화산협') : '-') },
    { label: '최대 톤수', width: 11, align: 'center', v: p => BAND_NM[p.max_band] || '' }, { label: '상태', width: 8, align: 'center', v: p => (p.status_cd === 'ON_SALE' ? '판매중' : '판매중지') }, { label: '신청서 문구', width: 14, wrap: true, v: p => (p.sale_yn !== 'Y' ? '-' : p.app_diff.length ? '개별 (' + p.app_diff.join('·') + ')' : '공통') },
    { label: '최초 등록일', width: 11, align: 'center', v: p => ymd(p.reg_dt) }, { label: '최종 수정일', width: 11, align: 'center', v: p => ymd(p.upd_dt) }];
  const pcols = items.map(it => ({ label: it.item_nm + (it.band_no != null ? '\n' + BAND_NM[it.band_no] : ''), width: it.band_no != null ? 12 : 14, it }));
  const W = base.length + pcols.length; const ws = sheet(wb, '상품 목록', W);
  let r = title(ws, '상품 목록 (항목별 가격 포함)', ['조건: ' + d.cond + ' · ' + d.rows.length + '건 (화면에 보이는 목록 그대로)', '가격: 참조권 구매신청서 [별지 2] 항목별 등록 금액 · 항목마다 등록한 통화 · 부가세 별도 · "-" = 판매하지 않는 톤수 구간 또는 금액 없음', '작성: ' + d.made + ' · LOAHUB']);
  const n = f => d.rows.filter(f).length;
  r = summary(ws, r, [['상품 수', d.rows.length + '개'], ['판매중 / 판매중지', n(p => p.status_cd === 'ON_SALE') + ' / ' + n(p => p.status_cd !== 'ON_SALE')], ['판매 / 비판매', n(p => p.sale_yn === 'Y') + ' / ' + n(p => p.sale_yn !== 'Y')], ['화산협 / 비화산협(판매)', n(p => p.sale_yn === 'Y' && p.kcia_yn === 'Y') + ' / ' + n(p => p.sale_yn === 'Y' && p.kcia_yn !== 'Y')], ['외화 항목이 있는 상품', n(p => p.sale_yn === 'Y' && (p.currencies || []).some(c => c !== 'KRW')) + '개'], ['신청서 문구 개별', n(p => p.sale_yn === 'Y' && p.app_diff.length) + '개']]);
  r++;
  // 머리글 2줄: 위 = 묶음(기본 정보 / 참조권 구매비용 / 컨설팅 비용), 아래 = 칸 이름
  const grpCell = (c1, c2, text, argb) => { ws.mergeCells(r, c1, r, c2); const x = ws.getCell(r, c1); x.value = text; x.font = { name: FONT, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } }; x.fill = fill(argb); x.alignment = { horizontal: 'center', vertical: 'middle' }; for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = box; };
  grpCell(1, base.length, '기본 정보', NAVY); let c0 = base.length + 1;
  [1, 2].forEach(g => { const k = pcols.filter(p => p.it.item_grp === g).length; if (k) { grpCell(c0, c0 + k - 1, GRP_NM[g] + ' (부가세 별도)', g === 1 ? 'FF1D4ED8' : 'FF0F766E'); c0 += k; } });
  ws.getRow(r).height = 22; r++;
  const hr = ws.getRow(r); [...base, ...pcols].forEach((c, i) => { const x = hr.getCell(i + 1); x.value = c.label; x.font = { name: FONT, size: 9.5, bold: true, color: { argb: NAVY } }; x.fill = fill(c.it ? (c.it.item_grp === 1 ? 'FFE0EAFF' : 'FFDDF3EF') : TINT); x.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } }; x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; ws.getColumn(i + 1).width = c.width; });
  hr.height = 34; ws.views = [{ state: 'frozen', ySplit: r, xSplit: 5, showGridLines: false }]; ws.autoFilter = { from: { row: r, column: 1 }, to: { row: r, column: W } }; ws.pageSetup.printTitlesRow = (r - 1) + ':' + r; r++;
  d.rows.forEach((p, i) => { const row = ws.getRow(r++); const z = i % 2 ? 'FFFAFBFD' : null, gray = p.status_cd !== 'ON_SALE' ? { color: { argb: 'FF94A3B8' } } : {};
    base.forEach((c, k) => cellOut(row.getCell(k + 1), c.v(p, i), c, { font: gray, fill: z }));
    pcols.forEach((c, k) => { const x = row.getCell(base.length + k + 1), pr = price(p, c.it);
      if (pr) { cellOut(x, pr.amt, { align: 'right' }, { font: gray, fill: z }); x.numFmt = CUR_FMT[pr.cur] || KRW; }
      else cellOut(x, '-', { align: 'center' }, { font: { color: { argb: 'FFCBD5E1' } }, fill: z }); });
    row.height = 20; });
  // 둘째 시트: 물질 × 항목 (판매 물질만)
  const c2 = [{ label: 'CAS No.', width: 13, align: 'center' }, { label: '물질명', width: 24, wrap: true }, { label: '화산협 구분', width: 10, align: 'center' }, { label: '상태', width: 9, align: 'center' }, { label: '담당자', width: 9, align: 'center' }, { label: '견적 담당자', width: 10, align: 'center' }, { label: '비용 구분', width: 14, align: 'center' }, { label: '항목', width: 34, wrap: true }, { label: '톤수 구간', width: 18, align: 'center' }, { label: '통화', width: 7, align: 'center' }, { label: '금액', width: 14 }, { label: '판매', width: 8, align: 'center' }];
  const w2 = sheet(wb, '항목별 가격', c2.length); let r2 = title(w2, '상품 항목별 가격', ['판매 물질만 · 물질 × [별지 2] 항목 한 줄씩(필터·피벗용) · 부가세 별도', '작성: ' + d.made + ' · LOAHUB']); header(w2, r2, c2); r2++;
  d.rows.filter(p => p.sale_yn === 'Y').forEach((p, i) => items.forEach(it => { const row = w2.getRow(r2++), pr = price(p, it), on = sold(p, it); const z = i % 2 ? { fill: 'FFFAFBFD' } : {};
    [p.cas_no, p.name_ko, p.kcia_yn === 'Y' ? '화산협' : '비화산협', p.status_cd === 'ON_SALE' ? '판매중' : '판매중지', p.owner_nm, p.quote_nm, GRP_NM[it.item_grp], it.item_nm, it.band_no != null ? BAND_NM[it.band_no] : (it.tonnage_txt || '-'), pr ? CUR_NM[pr.cur] || pr.cur : '-', pr ? pr.amt : '-', on ? '판매' : '판매 안 함'].forEach((v, k) => cellOut(row.getCell(k + 1), v, c2[k], z));
    if (pr) row.getCell(11).numFmt = CUR_FMT[pr.cur] || KRW; }));
  await save(wb, '상품목록_' + stamp() + '.xlsx');
}
