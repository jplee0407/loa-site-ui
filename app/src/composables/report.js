// 보고서 형식 엑셀 (2026-12-20): 제목 띠·작성 정보·요약·표(머리글 고정·자동 필터·인쇄 설정)를 갖춘 xlsx를 만든다 (ExcelJS, 글꼴·테두리·숫자 서식)
// 운영 이관: 같은 모양을 서버(Apache POI / exceljs)로 옮겨도 되고, 화면에서 그대로 만들어도 된다(자료는 서비스가 준다)
import { safeCell } from './xlsx';
import { ymd } from '@/domain/format';
import { COLUMNS, OPTIONS, adminLabel, amountHeader, currencyHeader } from './importForm';
const NAVY = 'FF1E3A8A',
  TINT = 'FFEFF4FF',
  LINE = 'FFCBD5E1',
  SUB = 'FFF1F5F9',
  MUTED = 'FF64748B',
  FONT = '맑은 고딕';
const thin = { style: 'thin', color: { argb: LINE } },
  box = { top: thin, left: thin, bottom: thin, right: thin };
const fill = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const KRW = '#,##0';

async function book() {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LOAHUB';
  wb.created = new Date();
  return wb;
}
function sheet(wb, name, width) {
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
function title(ws, text, metas) {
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
function summary(ws, r0, items, spots = SUMMARY_SPOTS) {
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
function header(ws, r, cols) {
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
function cellOut(x, v, c, extra = {}) {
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
async function save(wb, name) {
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
const stamp = () => {
  const d = new Date(),
    z = x => ('0' + x).slice(-2);
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`;
};

// ---- 구매요청 정산 보고서 (FR-37): 금액·환율은 접수한 신청서의 기준 견적서 값
export async function downloadSettlement(d) {
  const wb = await book();
  const ok = d.apps.filter(a => a.status !== '취소'),
    cancel = d.apps.filter(a => a.status === '취소');
  const sum = l => l.reduce((s, a) => s + a.total_krw, 0);
  const cols = [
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
  const ws = sheet(wb, '정산 보고서', cols.length);
  let r = title(ws, '구매요청 정산 보고서', [
    '조회 기간(업로드일): ' + d.from + ' ~ ' + d.to + ' · 취소 건 ' + (d.include_cancel ? '포함' : '제외'),
    '금액과 환율은 접수된 구매신청서의 기준 견적서에 적힌 값입니다(내려받는 날의 환율로 다시 계산하지 않음). 부가세와 정부수입인지는 넣지 않아 실제 청구 금액과 다릅니다.',
    '작성: ' + d.made_by + ' · ' + d.made_dt + ' · LOAHUB'
  ]);
  r = summary(ws, r, [
    ['접수 건수', ok.length + '건'],
    ['원화 합계(접수)', sum(ok), KRW],
    ['취소 건수', cancel.length + '건'],
    ['원화 합계(취소)', sum(cancel), KRW],
    ['α 포함 건', d.apps.filter(a => a.alpha).length + '건'],
    ['외화 항목 건', d.apps.filter(a => a.fx).length + '건']
  ]);
  r++;
  header(ws, r, cols);
  r++;
  d.apps.forEach((a, i) => {
    const gray = a.status === '취소' ? { color: { argb: 'FF94A3B8' } } : {};
    a.lines.forEach((l, j) => {
      const row = ws.getRow(r++);
      const info =
        j === 0
          ? [i + 1, a.doc_no, a.company, a.product_nm, a.cas_no, a.band, a.upload_dt, a.status, a.owner_nm]
          : ['', '', '', '', '', '', '', '', ''];
      [
        ...info,
        l.name,
        l.value,
        l.value == null ? '' : l.cur,
        l.alpha ? 'α' : l.krw,
        j === 0 && a.fx ? a.fx + (a.fx_date ? ' (' + a.fx_date + ')' : '') : ''
      ].forEach((v, k) => cellOut(row.getCell(k + 1), v, cols[k], { font: gray }));
    });
    const row = ws.getRow(r++);
    ws.mergeCells(row.number, 1, row.number, 12);
    cellOut(
      row.getCell(1),
      '소계  ' + a.doc_no + (a.alpha ? '  (+ α 별도)' : ''),
      { align: 'right' },
      { font: { bold: true, ...gray }, fill: SUB }
    );
    cellOut(row.getCell(13), a.total_krw, cols[12], { font: { bold: true, ...gray }, fill: SUB });
    cellOut(row.getCell(14), '', cols[13], { fill: SUB });
  });
  const tr = ws.getRow(r);
  ws.mergeCells(r, 1, r, 12);
  cellOut(
    tr.getCell(1),
    '합계 (접수 ' + ok.length + '건' + (cancel.length ? ', 취소 제외' : '') + ')',
    { align: 'right' },
    { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: NAVY }
  );
  cellOut(tr.getCell(13), sum(ok), cols[12], { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: NAVY });
  cellOut(tr.getCell(14), '', cols[13], { fill: NAVY });
  tr.height = 22;
  // 두 번째 시트: 건별 합계 (피벗·필터용)
  const c2 = [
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
  const w2 = sheet(wb, '건별 합계', c2.length);
  let r2 = title(w2, '구매요청 건별 합계', [
    '조회 기간(업로드일): ' + d.from + ' ~ ' + d.to + ' · 작성: ' + d.made_by + ' · ' + d.made_dt
  ]);
  header(w2, r2, c2);
  r2++;
  d.apps.forEach(a => {
    const row = w2.getRow(r2++);
    [
      a.doc_no,
      a.company,
      a.product_nm,
      a.cas_no,
      a.band,
      a.upload_dt,
      a.status,
      a.owner_nm,
      a.total_krw,
      a.alpha ? 'α' : '',
      a.fx ? a.fx + (a.fx_date ? ' (' + a.fx_date + ')' : '') : ''
    ].forEach((v, k) =>
      cellOut(row.getCell(k + 1), v, c2[k], a.status === '취소' ? { font: { color: { argb: 'FF94A3B8' } } } : {})
    );
  });
  await save(wb, '정산보고서_' + d.from.replace(/-/g, '') + '-' + (d.to || stamp()).replace(/-/g, '') + '.xlsx');
}

// ---- 일반 목록 보고서 (상품 목록 등): cols = [{ label, width, fmt, align, v: row => 값 }]
export async function downloadListReport({ file, title: tt, metas = [], cols, rows, sheetName = '목록' }) {
  const wb = await book();
  const ws = sheet(wb, sheetName, cols.length + 1);
  const all = [{ label: 'No', width: 7, align: 'center' }, ...cols];
  let r = title(ws, tt, metas);
  header(ws, r, all);
  r++;
  rows.forEach((x, i) => {
    const row = ws.getRow(r++);
    all.forEach((c, k) => cellOut(row.getCell(k + 1), k === 0 ? i + 1 : c.v(x), c, i % 2 ? { fill: 'FFFAFBFD' } : {}));
  });
  await save(wb, (file || tt) + '_' + stamp() + '.xlsx');
}

// ---- 상품 목록 보고서 (FR-79, 2026-12-21): 1시트 = 물질마다 한 줄 + [별지 2] 항목별 가격, 2시트 = 물질 × 항목 한 줄씩(필터·피벗용)
// d = { rows: listProductsAdmin 결과(화면에서 걸러진 줄), items: getPriceItems(), cond, made }
const BAND_NM = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
const CUR_FMT = { KRW: '#,##0', EUR: '"€ "#,##0', USD: '"$ "#,##0' },
  CUR_NM = { KRW: '원', EUR: '유로', USD: '달러' };
const GRP_NM = { 1: '참조권 구매비용', 2: '컨설팅 비용' };
export async function downloadProductReport(d) {
  const wb = await book();
  const items = d.items.slice().sort((a, b) => a.item_grp - b.item_grp || a.sort_ord - b.sort_ord);
  const sold = (p, it) => p.sale_yn === 'Y' && !(it.band_no != null && it.band_no > p.max_band); // 판매하지 않는 톤수 구간은 '-'
  const price = (p, it) =>
    sold(p, it) && p.prices && p.prices[it.item_cd] && p.prices[it.item_cd].amt != null ? p.prices[it.item_cd] : null;
  const base = [
    { label: 'No', width: 7, align: 'center', v: (p, i) => i + 1 },
    { label: '담당자', width: 9, align: 'center', v: p => p.owner_nm },
    { label: '견적 담당자', width: 10, align: 'center', v: p => p.quote_nm },
    { label: 'CAS No.', width: 13, align: 'center', v: p => p.cas_no },
    { label: '물질명', width: 22, wrap: true, v: p => p.name_ko },
    { label: '영문명', width: 22, wrap: true, v: p => p.name_en },
    { label: 'KE 번호', width: 12, align: 'center', v: p => p.ke_no },
    { label: '판매 구분', width: 8, align: 'center', v: p => (p.sale_yn === 'Y' ? '판매' : '비판매') },
    {
      label: '화산협 구분',
      width: 9,
      align: 'center',
      v: p => (p.sale_yn === 'Y' ? (p.kcia_yn === 'Y' ? '화산협' : '비화산협') : '-')
    },
    { label: '최대 톤수', width: 11, align: 'center', v: p => BAND_NM[p.max_band] || '' },
    { label: '상태', width: 8, align: 'center', v: p => (p.status_cd === 'ON_SALE' ? '판매중' : '판매중지') },
    {
      label: '신청서 문구',
      width: 14,
      wrap: true,
      v: p => (p.sale_yn !== 'Y' ? '-' : p.app_diff.length ? '개별 (' + p.app_diff.join('·') + ')' : '공통')
    },
    { label: '최초 등록일', width: 11, align: 'center', v: p => ymd(p.reg_dt) },
    { label: '최종 수정일', width: 11, align: 'center', v: p => ymd(p.upd_dt) }
  ];
  const pcols = items.map(it => ({
    label: it.item_nm + (it.band_no != null ? '\n' + BAND_NM[it.band_no] : ''),
    width: it.band_no != null ? 12 : 14,
    it
  }));
  const W = base.length + pcols.length;
  const ws = sheet(wb, '상품 목록', W);
  let r = title(ws, '상품 목록 (항목별 가격 포함)', [
    '조건: ' + d.cond + ' · ' + d.rows.length + '건 (화면에 보이는 목록 그대로)',
    '가격: 항목별 등록 금액 · 항목마다 등록한 통화 · 부가세 별도 · "-" = 판매하지 않는 톤수 구간 또는 금액 없음',
    '작성: ' + d.made + ' · LOAHUB'
  ]);
  const n = f => d.rows.filter(f).length;
  r = summary(
    ws,
    r,
    [
      ['상품 수', d.rows.length + '개'],
      ['판매중 / 판매중지', n(p => p.status_cd === 'ON_SALE') + ' / ' + n(p => p.status_cd !== 'ON_SALE')],
      ['판매 / 비판매', n(p => p.sale_yn === 'Y') + ' / ' + n(p => p.sale_yn !== 'Y')],
      [
        '화산협 / 비화산협(판매)',
        n(p => p.sale_yn === 'Y' && p.kcia_yn === 'Y') + ' / ' + n(p => p.sale_yn === 'Y' && p.kcia_yn !== 'Y')
      ],
      ['외화 항목이 있는 상품', n(p => p.sale_yn === 'Y' && (p.currencies || []).some(c => c !== 'KRW')) + '개'],
      ['신청서 문구 개별', n(p => p.sale_yn === 'Y' && p.app_diff.length) + '개']
    ],
    [
      [1, 3, 4, 4],
      [5, 5, 6, 6]
    ]
  );
  r++;
  // 머리글 2줄: 위 = 묶음(기본 정보 / 참조권 구매비용 / 컨설팅 비용), 아래 = 칸 이름
  const grpCell = (c1, c2, text, argb) => {
    ws.mergeCells(r, c1, r, c2);
    const x = ws.getCell(r, c1);
    x.value = text;
    x.font = { name: FONT, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    x.fill = fill(argb);
    x.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = box;
  };
  grpCell(1, base.length, '기본 정보', NAVY);
  let c0 = base.length + 1;
  [1, 2].forEach(g => {
    const k = pcols.filter(p => p.it.item_grp === g).length;
    if (k) {
      grpCell(c0, c0 + k - 1, GRP_NM[g] + ' (부가세 별도)', g === 1 ? 'FF1D4ED8' : 'FF0F766E');
      c0 += k;
    }
  });
  ws.getRow(r).height = 22;
  r++;
  const hr = ws.getRow(r);
  [...base, ...pcols].forEach((c, i) => {
    const x = hr.getCell(i + 1);
    x.value = c.label;
    x.font = { name: FONT, size: 9.5, bold: true, color: { argb: NAVY } };
    x.fill = fill(c.it ? (c.it.item_grp === 1 ? 'FFE0EAFF' : 'FFDDF3EF') : TINT);
    x.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } };
    x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    ws.getColumn(i + 1).width = c.width;
  });
  hr.height = 34;
  ws.views = [{ state: 'frozen', ySplit: r, xSplit: 5, showGridLines: false }];
  ws.autoFilter = { from: { row: r, column: 1 }, to: { row: r, column: W } };
  ws.pageSetup.printTitlesRow = r - 1 + ':' + r;
  r++;
  d.rows.forEach((p, i) => {
    const row = ws.getRow(r++);
    const z = i % 2 ? 'FFFAFBFD' : null,
      gray = p.status_cd !== 'ON_SALE' ? { color: { argb: 'FF94A3B8' } } : {};
    base.forEach((c, k) => cellOut(row.getCell(k + 1), c.v(p, i), c, { font: gray, fill: z }));
    pcols.forEach((c, k) => {
      const x = row.getCell(base.length + k + 1),
        pr = price(p, c.it);
      if (pr) {
        cellOut(x, pr.amt, { align: 'right' }, { font: gray, fill: z });
        x.numFmt = CUR_FMT[pr.cur] || KRW;
      } else cellOut(x, '-', { align: 'center' }, { font: { color: { argb: 'FFCBD5E1' } }, fill: z });
    });
    row.height = 20;
  });
  // 둘째 시트: 물질 × 항목 (판매 물질만)
  const c2 = [
    { label: 'CAS No.', width: 13, align: 'center' },
    { label: '물질명', width: 24, wrap: true },
    { label: '화산협 구분', width: 10, align: 'center' },
    { label: '상태', width: 9, align: 'center' },
    { label: '담당자', width: 9, align: 'center' },
    { label: '견적 담당자', width: 10, align: 'center' },
    { label: '비용 구분', width: 14, align: 'center' },
    { label: '항목', width: 34, wrap: true },
    { label: '톤수 구간', width: 18, align: 'center' },
    { label: '통화', width: 7, align: 'center' },
    { label: '금액', width: 14 },
    { label: '판매', width: 8, align: 'center' }
  ];
  const w2 = sheet(wb, '항목별 가격', c2.length);
  let r2 = title(w2, '상품 항목별 가격', [
    '판매 물질만 · 물질 × 항목 한 줄씩(필터·피벗용) · 부가세 별도',
    '작성: ' + d.made + ' · LOAHUB'
  ]);
  header(w2, r2, c2);
  r2++;
  d.rows
    .filter(p => p.sale_yn === 'Y')
    .forEach((p, i) =>
      items.forEach(it => {
        const row = w2.getRow(r2++),
          pr = price(p, it),
          on = sold(p, it);
        const z = i % 2 ? { fill: 'FFFAFBFD' } : {};
        [
          p.cas_no,
          p.name_ko,
          p.kcia_yn === 'Y' ? '화산협' : '비화산협',
          p.status_cd === 'ON_SALE' ? '판매중' : '판매중지',
          p.owner_nm,
          p.quote_nm,
          GRP_NM[it.item_grp],
          it.item_nm,
          it.band_no != null ? BAND_NM[it.band_no] : it.tonnage_txt || '-',
          pr ? CUR_NM[pr.cur] || pr.cur : '-',
          pr ? pr.amt : '-',
          on ? '판매' : '판매 안 함'
        ].forEach((v, k) => cellOut(row.getCell(k + 1), v, c2[k], z));
        if (pr) row.getCell(11).numFmt = CUR_FMT[pr.cur] || KRW;
      })
    );
  await save(wb, '상품목록_' + stamp() + '.xlsx');
}

// ---- 상품 일괄 등록 양식 (FR-40, SCR-A-04-2, 2026-12-21): 위쪽 작성 가이드·머리글·예시 줄은 시트 보호로 고칠 수 없고, 입력 칸(머리글 아래 5,000줄)만 고칠 수 있다
// 읽을 때는 A열이 'CAS No.'인 줄을 머리글로 찾고, 칸은 머리글 이름으로 찾는다(예전 양식도 읽힘). 'CAS No.' 칸이 '예)'로 시작하는 줄은 건너뛴다
// 시트 보호 비밀번호는 실수로 고치는 것을 막는 용도일 뿐 보안 비밀이 아니다(공개 코드)
export const IMPORT_SHEET = '상품 등록',
  IMPORT_PW = 'loahub-form',
  IMPORT_ROWS = 5000;
// failures를 주면(실패한 상품) 같은 양식에 값을 채우고 이유는 '오류 내용' 시트에 적는다. 고쳐서 그대로 다시 올릴 수 있다
export async function downloadImportTemplate({ items, admins, failures = [] }) {
  const wb = await book(),
    BASE = COLUMNS.length, // 앞쪽 상품 칸 수. 그 뒤로 항목마다 금액·통화 두 칸
    W = BASE + items.length * 2,
    ws = sheet(wb, IMPORT_SHEET, W);
  const people = admins.filter(a => a.status_cd !== 'DELETED').map(adminLabel);
  const r0 = title(ws, '상품 일괄 등록 양식', [
    '작성 가이드를 읽고 머리글 아래 흰 칸에 입력해 주세요. 가이드·머리글·예시 줄은 고칠 수 없습니다.'
  ]);
  const G = [
    ['한 줄에 상품 1개', '머리글 아래 흰 칸부터 한 줄에 상품 하나씩 입력합니다. 회색 예시 줄은 등록되지 않습니다.'],
    [
      '신규 / 변경',
      '이미 등록된 CAS No.는 새 내용으로 바꾸고(바뀐 가격은 가격 변동 이력에 남음), 없는 CAS No.는 신규 등록합니다. 엑셀에 없는 상품은 그대로 둡니다.'
    ],
    [
      '필수 칸 (*)',
      'CAS No., 물질명, 영문명, 최대 톤수, 판매 여부, 화산협 여부. 판매 상품이면 금액도 하나 이상 있어야 합니다. CAS No.는 확인 숫자까지 맞아야 합니다(예: 7440-02-0).'
    ],
    [
      '고르는 칸',
      'Y/N 칸·최대 톤수·담당자·통화는 칸을 누르면 나오는 화살표(▼)로 고릅니다. 다른 엑셀에서 옮길 때는 [값만 붙여넣기]를 해야 화살표가 남습니다(없어져도 올릴 수 있음).'
    ],
    ['화산협 여부', '신청서 양식이 정해집니다. Y (화산협) = 화산협 양식, N (비화산협) = 티오이십일 양식'],
    [
      '선택 칸',
      '환경공단 직접 구매·발암물질·간소화 등록은 해당하는 상품만 Y를 고릅니다. 비우면 이미 등록된 상품은 기존 값을 그대로 두고, 신규는 N으로 등록합니다.'
    ],
    [
      '견적서 비고',
      "후발등록과 변경등록 견적서에 각각 들어갑니다. 두 내용이 같으면 '후발 비고를 변경에도 사용'에서 Y를 고르고 변경등록 비고는 비워 둡니다. 비우면 이미 등록된 상품은 기존 내용을 그대로 둡니다."
    ],
    [
      '담당자',
      "실무·견적 담당자는 목록에서 고릅니다(권한과 상태는 '참고' 시트). 담당자·KE 번호를 비우면 이미 등록된 상품은 기존 값을 그대로 둡니다. 신규는 실무 담당자가 '지정 안 됨'이 되고 나머지는 기본값을 씁니다."
    ],
    [
      '가격',
      "항목마다 금액(숫자, 원·유로·달러 단위, 부가세 별도)과 통화(KRW·EUR·USD, 비우면 KRW). 금액을 비우면 '금액 없음'(그 구간은 판매하지 않음)입니다."
    ],
    [
      '신청서 문구',
      '참조권 구매신청서 문구(① 판매 범위 각주 등)는 엑셀로 넣지 않습니다. 공통 문구를 따르며, 상품별로 바꿀 때는 [상품 수정] 화면 ④에서 고칩니다.'
    ],
    [
      '올리기',
      '[엑셀 일괄 등록] 화면에서 이 파일을 올리면 검증한 뒤 등록합니다. 오류나 주의가 있으면 색칠된 엑셀을 내려받아 고친 뒤 다시 올립니다.'
    ]
  ];
  ws.getCell(r0, 1).value = '작성 가이드';
  ws.getCell(r0, 1).font = { name: FONT, size: 11, bold: true, color: { argb: NAVY } };
  G.forEach(([k, v], i) => {
    const r = r0 + 1 + i;
    const kc = ws.getCell(r, 1);
    kc.value = k;
    kc.font = { name: FONT, size: 9.5, bold: true, color: { argb: NAVY } };
    kc.fill = fill(TINT);
    kc.border = box;
    kc.alignment = { vertical: 'middle', indent: 1 };
    ws.mergeCells(r, 2, r, W);
    const vc = ws.getCell(r, 2);
    vc.value = v;
    vc.font = { name: FONT, size: 9.5 };
    vc.fill = fill(SUB);
    vc.border = box;
    vc.alignment = { vertical: 'middle', wrapText: true, indent: 1 };
    ws.getRow(r).height = 20;
  });
  // 머리글 2줄: 묶음(기본 정보 / 담당·견적 / [별지 2] 항목명) + 칸 이름(읽을 때 쓰는 이름)
  const hg = r0 + G.length + 2,
    hl = hg + 1,
    ex = hl + 1;
  const grp = (c1, c2, text) => {
    if (c2 > c1) ws.mergeCells(hg, c1, hg, c2);
    const c = ws.getCell(hg, c1);
    c.value = text;
    c.font = { name: FONT, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fill(NAVY);
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = box;
  };
  // 칸 너비와 글자 너비(한글은 두 칸)로 줄 수를 어림해, 항목 이름이 잘리지 않게 머리글 줄을 늘린다
  const wide = t => [...t].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
  const AMOUNT_W = 17,
    currencyW = it => Math.max(9, wide(it.item_cd) + 5);
  const nameLines = it =>
    Math.ceil(wide(it.item_nm) / (AMOUNT_W + currencyW(it) - 4)) + (it.tonnage_txt && it.tonnage_txt !== '-' ? 1 : 0);
  const ownerAt = COLUMNS.findIndex(x => x.key === 'owner_login');
  grp(1, ownerAt, '상품 기본 정보');
  grp(ownerAt + 1, BASE, '담당·견적서');
  items.forEach((it, i) =>
    grp(
      BASE + 1 + i * 2,
      BASE + 2 + i * 2,
      it.item_nm + (it.tonnage_txt && it.tonnage_txt !== '-' ? '\n' + it.tonnage_txt : '')
    )
  );
  ws.getRow(hg).height = Math.max(34, Math.max(...items.map(nameLines)) * 16 + 12);
  const labels = [
    ...COLUMNS.map(x => x.label + (x.required ? ' *' : '')),
    ...items.flatMap(it => [amountHeader(it), currencyHeader(it)])
  ];
  labels.forEach((l, i) => {
    const c = ws.getCell(hl, i + 1),
      required = COLUMNS[i] && COLUMNS[i].required;
    c.value = l;
    c.font = { name: FONT, size: 9.5, bold: true, color: { argb: required ? 'FFB91C1C' : NAVY } };
    c.fill = fill(TINT);
    c.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  ws.getRow(hl).height = 50;
  const exv = [
    '예) 7440-02-0',
    '니켈',
    'Nickel',
    'KE-12345',
    OPTIONS.max_band[3],
    OPTIONS.sale_yn.Y,
    OPTIONS.kcia_yn.Y,
    OPTIONS.keco_yn.N,
    OPTIONS.carc_yn.Y,
    OPTIONS.simple_yn.N,
    people[1] || people[0] || '',
    people[0] || '',
    '본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.',
    OPTIONS.note_same_yn.N,
    '변경등록 시 추가되는 항목의 비용만 산출한 것임.',
    ...items.flatMap(it => [it.form_yn === 'N' || it.need_cd === 'OPTIONAL_ALPHA' ? '' : 1000000, 'KRW'])
  ];
  exv.forEach((v, i) => {
    const c = ws.getCell(ex, i + 1);
    c.value = v;
    c.font = { name: FONT, size: 9.5, italic: true, color: { argb: MUTED } };
    c.fill = fill('FFF8FAFC');
    c.border = box;
    if (typeof v === 'number') c.numFmt = KRW;
  });
  [16, 18, 16, 12, 21, 13, 15, 16, 13, 13, 18, 18, 30, 17, 30].forEach((w, i) => {
    ws.getColumn(1 + i).width = w;
  });
  items.forEach((it, i) => {
    ws.getColumn(BASE + 1 + i * 2).width = AMOUNT_W;
    ws.getColumn(BASE + 2 + i * 2).width = currencyW(it);
  });
  // 입력 칸: 잠금 해제 + 고를 수 있는 값은 목록으로
  const list = (f, prompt) => ({
    type: 'list',
    allowBlank: true,
    formulae: [f],
    showErrorMessage: true,
    errorStyle: 'stop',
    errorTitle: '입력 확인',
    error: prompt
  });
  const first = ex + 1,
    last = ex + Math.max(IMPORT_ROWS, failures.length);
  for (let r = first; r <= last; r++) {
    for (let c = 1; c <= W; c++) {
      const x = ws.getCell(r, c);
      x.protection = { locked: false };
      x.border = box;
      x.font = { name: FONT, size: 10 };
      if (c > BASE && (c - BASE) % 2 === 1) x.numFmt = KRW;
      if (c === 1 || c === 4) x.numFmt = '@';
    }
  }
  // 고르기 목록은 칸마다가 아니라 열 전체에 한 번만 건다(파일이 작고 빨리 만들어짐)
  const choose = (c, rule) => {
    const col = ws.getColumn(c).letter;
    ws.dataValidations.add(`${col}${first}:${col}${last}`, rule);
  };
  COLUMNS.forEach((x, i) => {
    if (OPTIONS[x.key])
      choose(i + 1, list(`"${Object.values(OPTIONS[x.key]).join(',')}"`, `${x.label}: 목록에서 골라 주세요.`));
    if (people.length && ['owner_login', 'quote_login'].includes(x.key))
      choose(i + 1, list(`'참고'!$A$4:$A$${3 + people.length}`, '담당자를 목록에서 골라 주세요.'));
  });
  items.forEach((it, i) => choose(BASE + 2 + i * 2, list('"KRW,EUR,USD"', '통화는 KRW, EUR, USD 중에서 골라 주세요.')));
  fillFailures(wb, ws, first, { items, admins, failures });
  ws.views = [{ state: 'frozen', ySplit: hl, xSplit: 2, showGridLines: false }];
  ws.pageSetup.printTitlesRow = hg + ':' + hl;
  await ws.protect(IMPORT_PW, {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatColumns: true,
    formatRows: false,
    insertRows: false,
    deleteRows: true,
    sort: false,
    autoFilter: false
  });
  // 참고 시트: 관리자 아이디(담당자 칸 목록), 톤수 구간, [별지 2] 항목
  const rs = sheet(wb, '참고', 4);
  rs.getCell(1, 1).value = '참고 (고칠 수 없음)';
  rs.getCell(1, 1).font = { name: FONT, size: 13, bold: true, color: { argb: NAVY } };
  header(rs, 3, [{ label: '담당자' }, { label: '이름' }, { label: '권한' }, { label: '상태' }]);
  rs.views = [{ showGridLines: false }];
  rs.autoFilter = undefined;
  admins
    .filter(a => a.status_cd !== 'DELETED')
    .forEach((a, i) =>
      [
        adminLabel(a),
        a.admin_nm,
        a.role_cd === 'LEAD' ? '본부장/팀장' : '실무 담당자',
        a.status_cd === 'LOCKED' ? '잠김' : '사용'
      ].forEach((v, j) => cellOut(rs.getCell(4 + i, j + 1), v, {}))
    );
  const r2 = 6 + people.length;
  header(rs, r2, [{ label: '항목 코드' }, { label: '항목' }, { label: '톤수' }, { label: '구분' }]);
  rs.views = [{ showGridLines: false }];
  rs.autoFilter = undefined;
  rs.pageSetup.printTitlesRow = undefined;
  items.forEach((it, i) =>
    [
      it.item_cd,
      it.item_nm,
      it.tonnage_txt,
      {
        REQUIRED: '필수',
        BAND: '구간 1개 선택',
        AUTO_10T: '10톤 이상 자동',
        OPTIONAL: '선택',
        OPTIONAL_ALPHA: '선택'
      }[it.need_cd] || ''
    ].forEach((v, j) => cellOut(rs.getCell(r2 + 1 + i, j + 1), v, {}))
  );
  [16, 26, 22, 14].forEach((w, i) => {
    rs.getColumn(i + 1).width = w;
  });
  await rs.protect(IMPORT_PW, { selectLockedCells: true, selectUnlockedCells: true });
  await save(wb, failures.length ? '상품등록_고칠상품.xlsx' : '상품등록_양식.xlsx');
}
// 실패한 상품: 양식의 입력 칸에 올렸던 값을 그대로 넣고(CAS 칸은 붉게), 이유는 둘째 시트에
function fillFailures(wb, ws, first, { items, admins, failures }) {
  if (!failures.length) return;
  const number = v => (/^\d+$/.test(String(v ?? '')) ? Number(v) : v);
  failures.forEach((p, i) => {
    const values = COLUMNS.map(({ key }) => {
      if (OPTIONS[key]) return OPTIONS[key][p[key]] || number(p[key]);
      const admin = /_login$/.test(key) && admins.find(a => a.login_id === p[key] || a.admin_nm === p[key]);
      return admin ? adminLabel(admin) : p[key];
    });
    for (const it of items) {
      const [amount, currency] = (p.prices || {})[it.item_cd] || [];
      values.push(number(amount), amount == null ? '' : currency);
    }
    values.forEach((v, c) => {
      if (v != null && v !== '') ws.getCell(first + i, c + 1).value = v;
    });
    ws.getCell(first + i, 1).fill = fill('FFFEE2E2');
  });
  const why = sheet(wb, '오류 내용', 3);
  header(why, 1, [{ label: 'CAS No.' }, { label: '물질명' }, { label: '오류 내용' }]);
  failures.forEach((p, i) => [p.cas_no, p.name_ko, p.err].forEach((v, c) => cellOut(why.getCell(2 + i, c + 1), v, {})));
  [16, 30, 70].forEach((w, i) => {
    why.getColumn(i + 1).width = w;
  });
}
