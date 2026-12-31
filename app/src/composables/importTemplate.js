// 상품 일괄 등록 양식 (FR-40, SCR-A-04-2, 2026-12-21): 위쪽 작성 가이드·머리글·예시 줄은 시트 보호로 고칠 수 없고, 입력 칸(머리글 아래 5,000줄)만 고칠 수 있다
// 읽을 때는 A열이 'CAS No.'인 줄을 머리글로 찾고, 칸은 머리글 이름으로 찾는다(예전 양식도 읽힘). 'CAS No.' 칸이 '예)'로 시작하는 줄은 건너뛴다
// 시트 보호 비밀번호는 실수로 고치는 것을 막는 용도일 뿐 보안 비밀이 아니다(공개 코드)
import { isWonOnly } from '@/domain/priceGroups';
import { COLUMNS, OPTIONS, adminLabel, amountHeader, currencyHeader } from './importForm';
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
const FORM_SHEET = '상품 등록',
  FORM_PW = 'loahub-form',
  INPUT_ROWS = 5000;
const BASE = COLUMNS.length, // 앞쪽 상품 칸 수. 그 뒤로 항목마다 금액·통화 두 칸
  AMOUNT_W = 17,
  COLUMN_WIDTHS = [16, 18, 16, 12, 21, 13, 15, 16, 13, 13, 18, 18, 30, 17, 30];
const amountAt = i => BASE + 1 + i * 2,
  currencyAt = i => BASE + 2 + i * 2;
const GUIDE = [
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
    '비발암물질과 발암물질은 하나 이상 Y여야 합니다. 둘 다 Y이면 노출평가는 발암 금액만 받습니다. 간소화 등록은 해당하는 상품만 Y를 고릅니다. 비우면 이미 등록된 상품은 기존 값을 그대로 두고, 신규는 비발암물질 Y, 나머지는 N으로 등록합니다.'
  ],
  [
    '견적서 비고',
    "후발등록과 변경등록 견적서에 각각 들어갑니다. 두 내용이 같으면 '후발 비고를 변경에도 사용'에서 Y를 고르고 변경등록 비고는 비워 둡니다. 내용을 넣으면 공통 비고 대신 그 문구만 들어갑니다. 비우면 이미 등록된 상품은 그대로 두고, 새 상품은 공통 비고를 씁니다."
  ],
  [
    '담당자',
    "실무·견적 담당자는 목록에서 고릅니다(권한과 상태는 '참고' 시트). 담당자·KE 번호를 비우면 이미 등록된 상품은 기존 값을 그대로 둡니다. 신규는 실무 담당자가 '지정 안 됨'이 되고 나머지는 기본값을 씁니다."
  ],
  [
    '가격',
    "항목마다 금액(숫자, 부가세 별도)과 통화를 넣습니다. 유로(EUR)·달러(USD)는 시험자료 참조권에만 쓸 수 있고 나머지는 모두 원화(KRW)입니다. 통화를 비우면 KRW. 금액을 비우면 '금액 없음'(그 구간은 판매하지 않음)입니다."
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
  ws.getCell(r0, 1).value = '작성 가이드';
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
    ws.getRow(r).height = 20;
  });
  return r0 + GUIDE.length + 2;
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
  const ownerAt = COLUMNS.findIndex(x => x.key === 'owner_login');
  group(1, ownerAt, '상품 기본 정보');
  group(ownerAt + 1, BASE, '담당·견적서');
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
    '예) 7440-02-0',
    '니켈',
    'Nickel',
    'KE-12345',
    OPTIONS.max_band[3],
    OPTIONS.sale_yn.Y,
    OPTIONS.kcia_yn.Y,
    OPTIONS.noncarc_yn.N,
    OPTIONS.carc_yn.Y,
    OPTIONS.simple_yn.N,
    people[1] || people[0] || '',
    people[0] || '',
    '본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.',
    OPTIONS.note_same_yn.N,
    '변경등록 시 추가되는 항목의 비용만 산출한 것임.',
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
/** 입력 칸: 잠금 해제 */
function inputCells(ws, first, last, lastCol) {
  for (let r = first; r <= last; r++) {
    for (let c = 1; c <= lastCol; c++) {
      const x = ws.getCell(r, c);
      x.protection = { locked: false };
      x.border = box;
      x.font = { name: FONT, size: 10 };
      if (c > BASE && (c - BASE) % 2 === 1) x.numFmt = KRW;
      if (c === 1 || c === 4) x.numFmt = '@';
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
const protectForm = ws =>
  ws.protect(FORM_PW, {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatColumns: true,
    formatRows: false,
    insertRows: false,
    deleteRows: true,
    sort: false,
    autoFilter: false
  });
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
    const role = a.role_cd === 'LEAD' ? '본부장/팀장' : '실무 담당자';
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
export async function downloadImportTemplate({ items, admins, failures = [] }) {
  const wb = await book(),
    lastCol = BASE + items.length * 2,
    ws = sheet(wb, FORM_SHEET, lastCol),
    people = activeAdmins(admins).map(adminLabel);
  const guideAt = title(ws, '상품 일괄 등록 양식', [
    '작성 가이드를 읽고 머리글 아래 흰 칸에 입력해 주세요. 가이드·머리글·예시 줄은 고칠 수 없습니다.'
  ]);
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
  ws.views = [{ state: 'frozen', ySplit: nameAt, xSplit: 2, showGridLines: false }];
  ws.pageSetup.printTitlesRow = groupAt + ':' + nameAt;
  await protectForm(ws);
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
    ws.getCell(first + i, 1).fill = fill('FFFEE2E2');
  });
  reasonSheet(wb, failures);
}
function reasonSheet(wb, failures) {
  const why = sheet(wb, '오류 내용', 3);
  header(why, 1, [{ label: 'CAS No.' }, { label: '물질명' }, { label: '오류 내용' }]);
  failures.forEach((p, i) => [p.cas_no, p.name_ko, p.err].forEach((v, c) => cellOut(why.getCell(2 + i, c + 1), v, {})));
  [16, 30, 70].forEach((w, i) => {
    why.getColumn(i + 1).width = w;
  });
}
