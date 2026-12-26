// 상품 목록 보고서 (FR-79, 2026-12-21): 1시트 = 물질마다 한 줄 + [별지 2] 항목별 가격, 2시트 = 물질 × 항목 한 줄씩(필터·피벗용)
// d = { rows: listProductsAdmin 결과(화면에서 걸러진 줄), items: getPriceItems(), cond, made }
import { ymd } from '@/domain/format';
import {
  NAVY,
  TINT,
  FONT,
  KRW,
  box,
  fill,
  book,
  sheet,
  title,
  summary,
  header,
  cellOut,
  rowOut,
  save,
  stamp
} from './reportSheet';
const BAND_NM = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
const CUR_FMT = { KRW: '#,##0', EUR: '"€ "#,##0', USD: '"$ "#,##0' },
  CUR_NM = { KRW: '원', EUR: '유로', USD: '달러' };
const GRP_NM = { 1: '참조권 구매비용', 2: '컨설팅 비용' };
const STRIPE = 'FFFAFBFD'; // 한 줄 걸러 옅은 바탕
const isSale = p => p.sale_yn === 'Y',
  isKcia = p => p.kcia_yn === 'Y',
  isOnSale = p => p.status_cd === 'ON_SALE';
/** 판매하지 않는 톤수 구간은 '-' */
const sold = (p, it) => isSale(p) && !(it.band_no != null && it.band_no > p.max_band);
function price(p, it) {
  const found = sold(p, it) && p.prices && p.prices[it.item_cd];
  return found && found.amt != null ? found : null;
}
const BASE_COLS = [
  { label: 'No', width: 7, align: 'center', v: (p, i) => i + 1 },
  { label: '담당자', width: 9, align: 'center', v: p => p.owner_nm },
  { label: '견적 담당자', width: 10, align: 'center', v: p => p.quote_nm },
  { label: 'CAS No.', width: 13, align: 'center', v: p => p.cas_no },
  { label: '물질명', width: 22, wrap: true, v: p => p.name_ko },
  { label: '영문명', width: 22, wrap: true, v: p => p.name_en },
  { label: 'KE 번호', width: 12, align: 'center', v: p => p.ke_no },
  { label: '판매 구분', width: 8, align: 'center', v: p => (isSale(p) ? '판매' : '비판매') },
  {
    label: '화산협 구분',
    width: 9,
    align: 'center',
    v: p => (isSale(p) ? (isKcia(p) ? '화산협' : '비화산협') : '-')
  },
  { label: '최대 톤수', width: 11, align: 'center', v: p => BAND_NM[p.max_band] || '' },
  { label: '상태', width: 8, align: 'center', v: p => (isOnSale(p) ? '판매중' : '판매중지') },
  {
    label: '신청서 문구',
    width: 14,
    wrap: true,
    v: p => (!isSale(p) ? '-' : p.app_diff.length ? '개별 (' + p.app_diff.join('·') + ')' : '공통')
  },
  { label: '최초 등록일', width: 11, align: 'center', v: p => ymd(p.reg_dt) },
  { label: '최종 수정일', width: 11, align: 'center', v: p => ymd(p.upd_dt) }
];
const ITEM_COLS = [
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
const priceCol = it => ({
  label: it.item_nm + (it.band_no != null ? '\n' + BAND_NM[it.band_no] : ''),
  width: it.band_no != null ? 12 : 14,
  it
});
function productSummary(ws, r, d) {
  const n = f => d.rows.filter(f).length;
  return summary(
    ws,
    r,
    [
      ['상품 수', d.rows.length + '개'],
      ['판매중 / 판매중지', n(p => isOnSale(p)) + ' / ' + n(p => !isOnSale(p))],
      ['판매 / 비판매', n(p => isSale(p)) + ' / ' + n(p => !isSale(p))],
      ['화산협 / 비화산협(판매)', n(p => isSale(p) && isKcia(p)) + ' / ' + n(p => isSale(p) && !isKcia(p))],
      ['외화 항목이 있는 상품', n(p => isSale(p) && (p.currencies || []).some(c => c !== 'KRW')) + '개'],
      ['신청서 문구 개별', n(p => isSale(p) && p.app_diff.length) + '개']
    ],
    [
      [1, 3, 4, 4],
      [5, 5, 6, 6]
    ]
  );
}
function groupCell(ws, r, from, to, text, argb) {
  ws.mergeCells(r, from, r, to);
  const x = ws.getCell(r, from);
  x.value = text;
  x.font = { name: FONT, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
  x.fill = fill(argb);
  x.alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = from; c <= to; c++) ws.getCell(r, c).border = box;
}
/** 머리글 윗줄: 묶음(기본 정보 / 참조권 구매비용 / 컨설팅 비용) */
function groupHeader(ws, r, priceCols) {
  groupCell(ws, r, 1, BASE_COLS.length, '기본 정보', NAVY);
  let from = BASE_COLS.length + 1;
  [1, 2].forEach(g => {
    const count = priceCols.filter(c => c.it.item_grp === g).length;
    if (!count) return;
    groupCell(ws, r, from, from + count - 1, GRP_NM[g] + ' (부가세 별도)', g === 1 ? 'FF1D4ED8' : 'FF0F766E');
    from += count;
  });
  ws.getRow(r).height = 22;
}
/** 머리글 아랫줄: 칸 이름. 머리글 고정과 자동 필터도 여기서 건다 */
function nameHeader(ws, r, cols) {
  const row = ws.getRow(r);
  cols.forEach((c, i) => {
    const x = row.getCell(i + 1);
    x.value = c.label;
    x.font = { name: FONT, size: 9.5, bold: true, color: { argb: NAVY } };
    x.fill = fill(c.it ? (c.it.item_grp === 1 ? 'FFE0EAFF' : 'FFDDF3EF') : TINT);
    x.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } };
    x.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    ws.getColumn(i + 1).width = c.width;
  });
  row.height = 34;
  ws.views = [{ state: 'frozen', ySplit: r, xSplit: 5, showGridLines: false }];
  ws.autoFilter = { from: { row: r, column: 1 }, to: { row: r, column: cols.length } };
  ws.pageSetup.printTitlesRow = r - 1 + ':' + r;
}
function productRow(row, p, i, priceCols) {
  const back = i % 2 ? STRIPE : null,
    look = { font: isOnSale(p) ? {} : { color: { argb: 'FF94A3B8' } }, fill: back };
  BASE_COLS.forEach((c, k) => cellOut(row.getCell(k + 1), c.v(p, i), c, look));
  priceCols.forEach((c, k) => {
    const x = row.getCell(BASE_COLS.length + k + 1),
      pr = price(p, c.it);
    if (pr) {
      cellOut(x, pr.amt, { align: 'right' }, look);
      x.numFmt = CUR_FMT[pr.cur] || KRW;
    } else cellOut(x, '-', { align: 'center' }, { font: { color: { argb: 'FFCBD5E1' } }, fill: back });
  });
  row.height = 20;
}
/** 첫째 시트: 물질마다 한 줄 */
function productSheet(wb, d, items) {
  const priceCols = items.map(priceCol),
    cols = [...BASE_COLS, ...priceCols];
  const ws = sheet(wb, '상품 목록', cols.length);
  let r = title(ws, '상품 목록 (항목별 가격 포함)', [
    '조건: ' + d.cond + ' · ' + d.rows.length + '건 (화면에 보이는 목록 그대로)',
    '가격: 항목별 등록 금액 · 항목마다 등록한 통화 · 부가세 별도 · "-" = 판매하지 않는 톤수 구간 또는 금액 없음',
    '작성: ' + d.made + ' · LOAHUB'
  ]);
  r = productSummary(ws, r, d) + 1;
  groupHeader(ws, r++, priceCols);
  nameHeader(ws, r++, cols);
  d.rows.forEach((p, i) => productRow(ws.getRow(r++), p, i, priceCols));
}
function itemRow(row, p, it, extra) {
  const pr = price(p, it);
  const product = [p.cas_no, p.name_ko, isKcia(p) ? '화산협' : '비화산협', isOnSale(p) ? '판매중' : '판매중지'];
  const item = [GRP_NM[it.item_grp], it.item_nm, it.band_no != null ? BAND_NM[it.band_no] : it.tonnage_txt || '-'];
  const amount = pr ? [CUR_NM[pr.cur] || pr.cur, pr.amt] : ['-', '-'];
  const values = [...product, p.owner_nm, p.quote_nm, ...item, ...amount, sold(p, it) ? '판매' : '판매 안 함'];
  rowOut(row, values, ITEM_COLS, extra);
  if (pr) row.getCell(11).numFmt = CUR_FMT[pr.cur] || KRW;
}
/** 둘째 시트: 물질 × 항목 (판매 물질만) */
function itemSheet(wb, d, items) {
  const ws = sheet(wb, '항목별 가격', ITEM_COLS.length);
  let r = title(ws, '상품 항목별 가격', [
    '판매 물질만 · 물질 × 항목 한 줄씩(필터·피벗용) · 부가세 별도',
    '작성: ' + d.made + ' · LOAHUB'
  ]);
  header(ws, r, ITEM_COLS);
  r++;
  d.rows
    .filter(isSale)
    .forEach((p, i) => items.forEach(it => itemRow(ws.getRow(r++), p, it, i % 2 ? { fill: STRIPE } : {})));
}
export async function downloadProductReport(d) {
  const wb = await book();
  const items = d.items.slice().sort((a, b) => a.item_grp - b.item_grp || a.sort_ord - b.sort_ord);
  productSheet(wb, d, items);
  itemSheet(wb, d, items);
  await save(wb, '상품목록_' + stamp() + '.xlsx');
}
