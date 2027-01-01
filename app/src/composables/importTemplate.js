// 상품 일괄 등록 양식 (FR-40, SCR-A-04-2): 칸 순서는 상품 수정 화면과 같다. 작성 가이드는 줄 묶기로 접어 두고, [+]를 누를 수 있게 시트를 보호하지 않는다
// 읽을 때는 'CAS No.' 칸이 있는 줄을 머리글로 찾고, 칸은 머리글 이름으로 찾는다. '예)'로 시작하는 줄은 건너뛴다
// '참고' 시트의 보호 비밀번호는 실수로 고치는 것을 막는 용도일 뿐 보안 비밀이 아니다(공개 코드)
import { PRICE_GROUPS, isWonOnly } from '@/domain/priceGroups';
import { COLUMNS as ALL, OPTIONS, adminLabel, amountHeader, currencyHeader } from './importForm';
import {
  NAVY,
  TINT,
  SUB,
  MUTED,
  FONT,
  KRW,
  box,
  fill,
  book,
  sheet,
  title,
  header,
  cellOut,
  rowOut,
  save
} from './reportSheet';
import { ROLE_NM } from '@/domain/permission';
/** 상품 수정 ①·②의 순서 */
const ORDER = [
  'name_ko',
  'name_en',
  'cas_no',
  'ke_no',
  'sale_yn',
  'max_band',
  'kcia_yn',
  'owner_login',
  'quote_login',
  'noncarc_yn',
  'carc_yn',
  'simple_yn'
];
const COLUMNS = ORDER.map(k => ALL.find(c => c.key === k));
const PRICE_ORDER = PRICE_GROUPS.flatMap(g => g.rows.flatMap(r => r.cds));
const columnOf = key => ORDER.indexOf(key) + 1,
  TEXT_COLUMNS = ['cas_no', 'ke_no'].map(columnOf); // 숫자나 날짜로 바뀌지 않게 글자로 둔다
const FORM_SHEET = '상품 등록',
  FORM_PW = 'loahub-form',
  INPUT_ROWS = 5000;
const BASE = COLUMNS.length, // 앞쪽 상품 칸 수. 그 뒤로 항목마다 금액·통화 두 칸
  AMOUNT_W = 17,
  COLUMN_WIDTHS = [20, 20, 14, 13, 13, 20, 14, 16, 16, 14, 14, 14];
const amountAt = i => BASE + 1 + i * 2,
  currencyAt = i => BASE + 2 + i * 2;
const GUIDE = [
  ['입력', '흰 칸에 한 줄에 상품 하나씩 입력합니다. 빨간 * 칸은 꼭 넣고, ▼ 칸은 목록에서 고릅니다.'],
  ['신규 / 변경', '이미 있는 CAS No.는 변경, 없는 CAS No.는 신규 등록입니다. 엑셀에 없는 상품은 그대로 둡니다.'],
  [
    '빈칸',
    '이미 있는 상품은 담당자·KE 번호·비발암/발암·간소화의 기존 값을 그대로 둡니다. 금액을 비우면 판매하지 않는 구간이 됩니다.'
  ],
  ['금액', '부가세 별도 숫자만 넣습니다. 유로·달러는 시험자료 참조권만 쓸 수 있습니다.'],
  ['비고 문구', '견적서와 신청서의 비고는 [상품 수정] 화면에서 넣습니다.']
];
const NEED_NM = {
  REQUIRED: '필수',
  BAND: '구간 1개 선택',
  AUTO_10T: '10톤 이상 자동',
  OPTIONAL: '선택',
  OPTIONAL_ALPHA: '선택'
};
const activeAdmins = admins => admins.filter(a => a.status_cd !== 'DELETED');

/** 작성 가이드. 다음에 쓸 행 번호(한 줄 띄움)를 돌려준다 */
function guide(ws, r0, lastCol) {
  ws.getCell(r0, 1).value = '작성 가이드  (아래 줄 왼쪽의 [+]를 누르면 펼쳐집니다)';
  ws.getCell(r0, 1).font = { name: FONT, size: 11, bold: true, color: { argb: NAVY } };
  GUIDE.forEach(([name, text], i) => {
    const r = r0 + 1 + i;
    const nameCell = ws.getCell(r, 1);
    nameCell.value = name;
    nameCell.font = { name: FONT, size: 9.5, bold: true, color: { argb: NAVY } };
    nameCell.fill = fill(TINT);
    nameCell.border = box;
    nameCell.alignment = { vertical: 'middle', indent: 1 };
    ws.mergeCells(r, 2, r, lastCol);
    const textCell = ws.getCell(r, 2);
    textCell.value = text;
    textCell.font = { name: FONT, size: 9.5 };
    textCell.fill = fill(SUB);
    textCell.border = box;
    textCell.alignment = { vertical: 'middle', wrapText: true, indent: 1 };
    ws.getRow(r).height = 18;
    ws.getRow(r).outlineLevel = 1;
    ws.getRow(r).hidden = true;
  });
  ws.properties.outlineLevelRow = 1;
  return r0 + GUIDE.length + 1;
}
// 칸 너비와 글자 너비(한글은 두 칸)로 줄 수를 어림해, 항목 이름이 잘리지 않게 머리글 줄을 늘린다
const textCols = t => [...t].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
const currencyWidth = it => Math.max(9, textCols(it.item_cd) + 5);
const tonnage = it => (it.tonnage_txt && it.tonnage_txt !== '-' ? '\n' + it.tonnage_txt : '');
const nameLines = it => Math.ceil(textCols(it.item_nm) / (AMOUNT_W + currencyWidth(it) - 4)) + (tonnage(it) ? 1 : 0);
/** 머리글 윗줄: 묶음(기본 정보 / 담당·견적 / [별지 2] 항목명) */
function groupHeader(ws, r, items) {
  const group = (from, to, text) => {
    if (to > from) ws.mergeCells(r, from, r, to);
    const c = ws.getCell(r, from);
    c.value = text;
    c.font = { name: FONT, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fill(NAVY);
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = box;
  };
  group(1, 4, '물질 정보');
  group(5, 7, '판매 설정');
  group(8, 9, '담당자');
  group(10, 12, '가격 구분');
  items.forEach((it, i) => group(amountAt(i), currencyAt(i), it.item_nm + tonnage(it)));
  ws.getRow(r).height = Math.max(34, Math.max(...items.map(nameLines)) * 16 + 12);
}
/** 머리글 아랫줄: 읽을 때 쓰는 칸 이름 */
function nameHeader(ws, r, items) {
  const labels = [
    ...COLUMNS.map(x => x.label + (x.required ? ' *' : '')),
    ...items.flatMap(it => [amountHeader(it), currencyHeader(it)])
  ];
  labels.forEach((l, i) => {
    const c = ws.getCell(r, i + 1),
      required = COLUMNS[i] && COLUMNS[i].required;
    c.value = l;
    c.font = { name: FONT, size: 9.5, bold: true, color: { argb: required ? 'FFB91C1C' : NAVY } };
    c.fill = fill(TINT);
    c.border = { ...box, bottom: { style: 'medium', color: { argb: NAVY } } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  ws.getRow(r).height = 50;
}
function exampleRow(ws, r, items, people) {
  const values = [
    '예) 니켈',
    'Nickel',
    '7440-02-0',
    'KE-12345',
    OPTIONS.sale_yn.Y,
    OPTIONS.max_band[3],
    OPTIONS.kcia_yn.Y,
    people[1] || people[0] || '',
    people[0] || '',
    OPTIONS.noncarc_yn.N,
    OPTIONS.carc_yn.Y,
    OPTIONS.simple_yn.N,
    ...items.flatMap(it => [it.form_yn === 'N' || it.need_cd === 'OPTIONAL_ALPHA' ? '' : 1000000, 'KRW'])
  ];
  values.forEach((v, i) => {
    const c = ws.getCell(r, i + 1);
    c.value = v;
    c.font = { name: FONT, size: 9.5, italic: true, color: { argb: MUTED } };
    c.fill = fill('FFF8FAFC');
    c.border = box;
    if (typeof v === 'number') c.numFmt = KRW;
  });
}
function columnWidths(ws, items) {
  COLUMN_WIDTHS.forEach((w, i) => {
    ws.getColumn(1 + i).width = w;
  });
  items.forEach((it, i) => {
    ws.getColumn(amountAt(i)).width = AMOUNT_W;
    ws.getColumn(currencyAt(i)).width = currencyWidth(it);
  });
}
/** 입력 칸 */
function inputCells(ws, first, last, lastCol) {
  for (let r = first; r <= last; r++) {
    for (let c = 1; c <= lastCol; c++) {
      const x = ws.getCell(r, c);
      x.border = box;
      x.font = { name: FONT, size: 10 };
      if (c > BASE && (c - BASE) % 2 === 1) x.numFmt = KRW;
      if (TEXT_COLUMNS.includes(c)) x.numFmt = '@';
    }
  }
}
const currencyRule = it =>
  isWonOnly(it.item_cd) ? '이 항목은 원화(KRW)만 쓸 수 있습니다.' : '통화는 KRW, EUR, USD 중에서 골라 주세요.';
const listRule = (formula, message) => ({
  type: 'list',
  allowBlank: true,
  formulae: [formula],
  showErrorMessage: true,
  errorStyle: 'stop',
  errorTitle: '입력 확인',
  error: message
});
/** 고르기 목록은 칸마다가 아니라 열 전체에 한 번만 건다(파일이 작고 빨리 만들어짐) */
function choices(ws, first, last, items, people) {
  const choose = (c, formula, message) => {
    const col = ws.getColumn(c).letter;
    ws.dataValidations.add(`${col}${first}:${col}${last}`, listRule(formula, message));
  };
  COLUMNS.forEach((x, i) => {
    if (OPTIONS[x.key])
      choose(i + 1, `"${Object.values(OPTIONS[x.key]).join(',')}"`, `${x.label}: 목록에서 골라 주세요.`);
    if (people.length && ['owner_login', 'quote_login'].includes(x.key))
      choose(i + 1, `'참고'!$A$4:$A$${3 + people.length}`, '담당자를 목록에서 골라 주세요.');
  });
  items.forEach((it, i) => choose(currencyAt(i), isWonOnly(it.item_cd) ? '"KRW"' : '"KRW,EUR,USD"', currencyRule(it)));
}
/** 참고 시트: 관리자 아이디(담당자 칸 목록), 톤수 구간, [별지 2] 항목 */
async function referenceSheet(wb, items, admins) {
  const ws = sheet(wb, '참고', 4),
    people = activeAdmins(admins);
  // 머리글 고정·필터·인쇄 반복은 표가 둘이라 쓰지 않는다
  const plainHeader = (r, labels) => {
    header(
      ws,
      r,
      labels.map(label => ({ label }))
    );
    ws.views = [{ showGridLines: false }];
    ws.autoFilter = undefined;
  };
  ws.getCell(1, 1).value = '참고 (고칠 수 없음)';
  ws.getCell(1, 1).font = { name: FONT, size: 13, bold: true, color: { argb: NAVY } };
  plainHeader(3, ['담당자', '이름', '권한', '상태']);
  people.forEach((a, i) => {
    const role = ROLE_NM[a.role_cd];
    rowOut(ws.getRow(4 + i), [adminLabel(a), a.admin_nm, role, a.status_cd === 'LOCKED' ? '잠김' : '사용'], []);
  });
  const itemsAt = 6 + people.length;
  plainHeader(itemsAt, ['항목 코드', '항목', '톤수', '구분']);
  ws.pageSetup.printTitlesRow = undefined;
  items.forEach((it, i) =>
    rowOut(ws.getRow(itemsAt + 1 + i), [it.item_cd, it.item_nm, it.tonnage_txt, NEED_NM[it.need_cd] || ''], [])
  );
  [16, 26, 22, 14].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
  await ws.protect(FORM_PW, { selectLockedCells: true, selectUnlockedCells: true });
}
// failures를 주면(실패한 상품) 같은 양식에 값을 채우고 이유는 '오류 내용' 시트에 적는다. 고쳐서 그대로 다시 올릴 수 있다
export async function downloadImportTemplate({ items: given, admins, failures = [] }) {
  const items = [...given].sort((a, b) => PRICE_ORDER.indexOf(a.item_cd) - PRICE_ORDER.indexOf(b.item_cd));
  const wb = await book(),
    lastCol = BASE + items.length * 2,
    ws = sheet(wb, FORM_SHEET, lastCol),
    people = activeAdmins(admins).map(adminLabel);
  const guideAt = title(ws, '상품 일괄 등록 양식', ['머리글 아래 흰 칸에 입력해 주세요. 머리글 이름은 바꾸지 마세요.']);
  const groupAt = guide(ws, guideAt, lastCol),
    nameAt = groupAt + 1,
    exampleAt = nameAt + 1,
    first = exampleAt + 1,
    last = exampleAt + Math.max(INPUT_ROWS, failures.length);
  groupHeader(ws, groupAt, items);
  nameHeader(ws, nameAt, items);
  exampleRow(ws, exampleAt, items, people);
  columnWidths(ws, items);
  inputCells(ws, first, last, lastCol);
  choices(ws, first, last, items, people);
  fillFailures(wb, ws, first, { items, admins, failures });
  ws.views = [{ state: 'frozen', ySplit: nameAt, xSplit: 3, showGridLines: false }];
  ws.pageSetup.printTitlesRow = groupAt + ':' + nameAt;
  await referenceSheet(wb, items, admins);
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
    ws.getCell(first + i, columnOf('cas_no')).fill = fill('FFFEE2E2');
  });
  reasonSheet(wb, failures);
}
/** 예전 양식에 적었던 비고는 이 양식에 옮길 칸이 없다 */
const reasonOf = p =>
  p.quote_note || p.quote_note_chg ? p.err + ' (견적서 비고는 [상품 수정] 화면에서 넣어 주세요)' : p.err;
function reasonSheet(wb, failures) {
  const why = sheet(wb, '오류 내용', 3);
  header(why, 1, [{ label: 'CAS No.' }, { label: '물질명' }, { label: '오류 내용' }]);
  failures.forEach((p, i) =>
    [p.cas_no, p.name_ko, reasonOf(p)].forEach((v, c) => cellOut(why.getCell(2 + i, c + 1), v, {}))
  );
  [16, 30, 70].forEach((w, i) => {
    why.getColumn(i + 1).width = w;
  });
}
