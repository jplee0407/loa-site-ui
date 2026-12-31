// 상품 엑셀 일괄 등록의 검증 규칙 (FR-40, FR-42). 서버의 ProductImportRules와 같은 규칙이며 시험 값은 rules/product-import.json
//   오류 = 고쳐야 등록할 수 있음, 주의 = 등록자가 "맞음"으로 확인해야 등록할 수 있음
//   check = 검증 항목(CHECKS), cell = 엑셀의 칸(가격은 price:항목 코드, 통화는 currency:항목 코드)
import { parseCas, CAS_ERR } from './search';
import { AMOUNT_DIGITS, isWonOnly } from './priceGroups';
import { priceOrderErrors } from './priceOrder';

const CURRENCIES = ['KRW', 'EUR', 'USD'];
const MAX_LENGTHS = [
  { key: 'name_ko', label: '물질명', max: 200 },
  { key: 'name_en', label: '영문명', max: 300 },
  { key: 'ke_no', label: 'KE 번호', max: 30 }
];
/** 검증 단계에서 안내하는 항목. key 는 아래 규칙의 check 와 같다. byList = 기존화학물질 목록과 견주는 항목(domain/substance.js) */
export const CHECKS = {
  errors: [
    { key: 'CAS', name: 'CAS No.', what: '비었는지, 번호가 맞는지(확인 숫자)' },
    { key: 'KE_MISMATCH', name: 'CAS·KE 번호', what: '기존화학물질 목록의 짝과 같은지', byList: true },
    { key: 'DUP', name: 'CAS 중복', what: '엑셀 안에 같은 CAS가 두 번 있는지' },
    { key: 'NAME', name: '물질명·영문명', what: '비었는지' },
    { key: 'LENGTH', name: '글자 수', what: '물질명 200자, 영문명 300자, KE 번호 30자 이내인지' },
    { key: 'BAND', name: '최대 톤수', what: '0~3 중 하나인지' },
    { key: 'YN', name: 'Y/N 칸', what: 'Y 또는 N인지(판매, 화산협, 발암물질, 간소화 등)' },
    { key: 'ADMIN', name: '담당자', what: '등록된 관리자인지' },
    { key: 'MONEY', name: '금액·통화', what: `숫자 ${AMOUNT_DIGITS}자리 이내인지, 통화가 KRW·EUR·USD 중 하나인지` },
    { key: 'WON_ONLY', name: '원화 고정', what: '시험자료 참조권이 아닌 금액에 유로·달러를 골랐는지' },
    {
      key: 'PRICE_ORDER',
      name: '톤수별 가격',
      what: '높은 톤수의 가격이 낮은 톤수보다 싸지 않은지(시험자료, 정부생산자료)'
    },
    { key: 'NOTE', name: '견적서 비고', what: '후발 비고를 변경에도 쓴다고 하고 변경등록 비고를 다르게 적었는지' },
    { key: 'NO_PRICE', name: '판매 상품 금액', what: '금액이 하나라도 있는지' }
  ],
  warns: [
    { key: 'NAME_DIFF', name: '물질명', what: '기존 물질명과 다른지' },
    { key: 'KE_BLANK', name: 'KE 번호', what: '비었는지' },
    { key: 'NOT_LISTED', name: '목록에 없음', what: '기존화학물질 목록에 있는 CAS인지', byList: true },
    { key: 'EN_DIFF', name: '영문명', what: '기존화학물질 목록의 이름과 같은지', byList: true },
    { key: 'OWNER_BLANK', name: '실무 담당자', what: '비었는지' },
    { key: 'AMOUNT', name: '금액 변동', what: '2배 이상 또는 절반 이하로 바뀌는지' },
    { key: 'CURRENCY', name: '통화 변경', what: '기존 통화와 다른지' },
    { key: 'ERASED', name: '금액 삭제', what: '기존 금액이 지워지는지' }
  ]
};
const text = v => String(v ?? '').trim();
// 비워도 되는 Y/N 칸. 비우면 갱신은 기존 값, 신규는 N(비발암물질은 발암물질이 Y가 아니면 Y)
export const OPTIONAL_FLAGS = {
  noncarc_yn: '비발암물질은',
  carc_yn: '발암물질은',
  simple_yn: '간소화 등록은',
  note_same_yn: '후발 비고를 변경에도 사용은'
};
const digits = v => text(v).replace(/,/g, '');
const money = v => Number(v).toLocaleString('ko-KR');

/**
 * 고쳐야 등록할 수 있는 것: [{ check, cell, text }]
 * row: 엑셀 한 줄, saved: 이미 등록된 상품(savedOf 모양) 또는 null, adminIds: 쓸 수 있는 담당자 아이디와 이름, itemNames: { 항목 코드: 이름 }, fx: 적용 환율(톤수마다 통화가 다를 때)
 */
export function importErrors(row, saved, adminIds, itemNames, fx) {
  const errors = [],
    add = (check, cell, message) => errors.push({ check, cell, text: message });
  if (!text(row.cas_no)) add('CAS', 'cas_no', 'CAS No.를 입력해 주세요.');
  else if (!parseCas(row.cas_no).ok) add('CAS', 'cas_no', CAS_ERR);
  if (!text(row.name_ko)) add('NAME', 'name_ko', '물질명을 입력해 주세요.');
  if (!text(row.name_en)) add('NAME', 'name_en', '영문명을 입력해 주세요.');
  addCellErrors(add, row);
  if (!hasCarcinogenicity(row, saved))
    add('YN', 'noncarc_yn', '비발암물질과 발암물질 중 하나 이상은 Y로 입력해 주세요.');
  for (const [key, label] of [
    ['owner_login', '실무 담당자'],
    ['quote_login', '견적 담당자']
  ])
    if (text(row[key]) && !adminIds.includes(text(row[key])))
      add('ADMIN', key, `${label} 아이디(${text(row[key])})를 찾을 수 없습니다.`);
  const typedNote = text(row.quote_note_chg);
  if (typedNote && typedNote !== importNotes(row, saved).quote_note_chg)
    add(
      'NOTE',
      'quote_note_chg',
      '후발 비고를 변경에도 쓰려면(Y) 변경등록 비고를 비워 주세요. 다르게 쓰려면 N을 골라 주세요.'
    );
  addPriceErrors(add, row.prices || {}, itemNames);
  addPriceOrderErrors(add, row, saved, fx);
  if (text(row.sale_yn) === 'Y' && !hasAnyPrice(row, saved)) {
    const [first] = Object.keys(row.prices || {});
    add('NO_PRICE', first ? 'price:' + first : 'sale_yn', '판매 상품인데 금액이 없습니다.');
  }
  return errors;
}

/** 비운 칸은 갱신이면 기존 값, 신규이면 비발암 Y·발암 N으로 본다 */
function hasCarcinogenicity(row, saved) {
  const noncarc = text(row.noncarc_yn) || (saved ? saved.noncarc_yn : 'Y'),
    carc = text(row.carc_yn) || (saved ? saved.carc_yn : 'N');
  return noncarc !== 'N' || carc !== 'N';
}

/** 엑셀 줄을 등록하면 남는 비고. 비운 칸은 기존 값을 쓰고, 변경등록용을 다르게 적으면 따로 쓰는 것으로 본다 */
export function importNotes(row, saved) {
  const old = saved || {},
    note = text(row.quote_note) || text(old.quote_note),
    typed = text(row.quote_note_chg),
    same = text(row.note_same_yn) || (typed && typed !== note ? 'N' : text(old.note_same_yn) || 'N');
  return {
    quote_note: note,
    note_same_yn: same,
    quote_note_chg: same === 'Y' ? note : typed || text(old.quote_note_chg)
  };
}

// 글자 수와 고르는 칸
function addCellErrors(add, row) {
  for (const { key, label, max } of MAX_LENGTHS)
    if (text(row[key]).length > max) add('LENGTH', key, `${label}: ${max}자까지 입력할 수 있습니다.`);
  if (!/^[0-3]$/.test(text(row.max_band))) add('BAND', 'max_band', '최대 톤수는 0~3 중 하나로 입력해 주세요.');
  if (!/^[YN]$/.test(text(row.sale_yn))) add('YN', 'sale_yn', '판매 여부는 Y 또는 N으로 입력해 주세요.');
  if (!/^[YN]$/.test(text(row.kcia_yn))) add('YN', 'kcia_yn', '화산협 여부는 Y 또는 N으로 입력해 주세요.');
  for (const [key, label] of Object.entries(OPTIONAL_FLAGS))
    if (text(row[key]) && !/^[YN]$/.test(text(row[key]))) add('YN', key, `${label} Y 또는 N으로 입력해 주세요.`);
}

// 통화가 잘못됐으면 통화 칸, 아니면 금액 칸
function addPriceErrors(add, prices, itemNames) {
  for (const [code, [amount, currency]] of Object.entries(prices)) {
    const typed = text(currency) || 'KRW',
      problem = priceProblem(code, digits(amount), typed);
    if (!problem) continue;
    const cell = priceProblem(code, digits(amount), 'KRW') ? 'price:' : 'currency:';
    // 시험자료 참조권이었다면 괜찮은 값: 원화만 받는 항목에 외화를 고른 것
    const check = priceProblem('T0', digits(amount), typed) ? 'MONEY' : 'WON_ONLY';
    add(check, cell + code, `${itemNames[code] || ''}(${code}): ${problem}`);
  }
}

// 엑셀에 칸이 없는 항목은 기존 금액이 남으므로, 등록한 뒤의 가격으로 견준다. 금액이나 통화가 잘못된 칸은 그 오류만 알린다
function addPriceOrderErrors(add, row, saved, fx) {
  const after = Object.entries({ ...((saved && saved.prices) || {}), ...(row.prices || {}) })
    .map(([code, [amount, currency]]) => [code, digits(amount), text(currency) || 'KRW'])
    .filter(([code, amount, currency]) => amount && !priceProblem(code, amount, currency))
    .map(([code, amount, currency]) => [code, { price_amt: Number(amount), currency_cd: currency }]);
  for (const { item, msg } of priceOrderErrors(Object.fromEntries(after), fx || {}))
    add('PRICE_ORDER', 'price:' + item, msg);
}

function priceProblem(code, amount, currency) {
  if (!/^\d*$/.test(amount)) return '금액은 숫자로만 입력해 주세요.';
  if (amount.length > AMOUNT_DIGITS) return `금액은 ${AMOUNT_DIGITS}자리까지 입력할 수 있습니다.`;
  if (!CURRENCIES.includes(currency)) return '통화는 KRW, EUR, USD 중 하나로 입력해 주세요.';
  if (isWonOnly(code) && currency !== 'KRW')
    return '유로·달러는 시험자료 참조권에만 쓸 수 있습니다. 이 항목은 원화로만 입력해 주세요.';
  return '';
}

// 엑셀에 칸이 없는 항목은 지금 금액이 그대로 남는다
function hasAnyPrice(row, saved) {
  const sent = row.prices || {};
  const kept = Object.entries((saved && saved.prices) || {}).filter(([code]) => !(code in sent));
  return Object.values(sent).some(([amount]) => digits(amount)) || kept.some(([, [amount]]) => amount != null);
}

/** 주의를 "맞음"으로 확인했는지 견줄 때 쓰는 글 */
export const warnText = w => `${w.reason}: ${w.change}`;

/** 등록자가 확인할 것(오류가 함께 있는 줄도 볼 수 있고, 읽을 수 없는 칸은 건너뜀): [{ check, cell, reason, change }]. itemNames: { 항목 코드: 이름 } */
export function importWarnings(row, saved, itemNames) {
  const warns = [];
  if (saved && text(row.name_ko) && text(row.name_ko) !== text(saved.name_ko))
    warns.push({
      check: 'NAME_DIFF',
      cell: 'name_ko',
      reason: '물질명이 기존과 다름',
      change: `${saved.name_ko} → ${text(row.name_ko)}`
    });
  if (!text(row.ke_no)) {
    const kept = saved && text(saved.ke_no);
    warns.push({
      check: 'KE_BLANK',
      cell: 'ke_no',
      reason: 'KE 번호를 비움',
      change: kept ? `기존 번호(${kept}) 유지` : 'KE 번호 없이 등록'
    });
  }
  if (!text(row.owner_login)) warns.push(blankOwner(saved));
  if (saved)
    for (const [code, name] of Object.entries(itemNames)) {
      const sent = row.prices && row.prices[code];
      if (!sent || priceProblem(code, digits(sent[0]), text(sent[1]) || 'KRW')) continue;
      const change = priceChange(saved.prices[code], sent);
      if (!change) continue;
      const cell = (change.check === 'CURRENCY' ? 'currency:' : 'price:') + code;
      warns.push({ check: change.check, cell, reason: change.reason, change: `${name}(${code}) ${change.text}` });
    }
  return warns;
}

function blankOwner(saved) {
  const kept = saved && saved.owner_nm;
  return {
    check: 'OWNER_BLANK',
    cell: 'owner_login',
    reason: '실무 담당자를 비움',
    change: kept ? `기존 담당자(${kept}) 유지` : '지정 안 됨으로 등록'
  };
}

function priceChange(before, after) {
  if (!before || before[0] == null) return null;
  const [old, oldCurrency] = [Number(before[0]), before[1]],
    from = `${money(old)} ${oldCurrency}`;
  if (!digits(after[0])) return { check: 'ERASED', reason: '기존 금액이 지워짐', text: `${from} → 금액 없음` };
  const now = Number(digits(after[0])),
    currency = text(after[1]) || 'KRW',
    to = `${from} → ${money(now)} ${currency}`;
  if (currency !== oldCurrency) return { check: 'CURRENCY', reason: '통화가 바뀜', text: to };
  if (old === now) return null;
  if (now >= old * 2)
    return {
      check: 'AMOUNT',
      reason: '금액이 크게 바뀜',
      text: to + (old ? ` (${Math.floor((now * 10) / old) / 10}배)` : '')
    };
  if (now * 2 <= old)
    return {
      check: 'AMOUNT',
      reason: '금액이 크게 바뀜',
      text: `${to} (${Math.floor(((old - now) * 100) / old)}% 줄어듦)`
    };
  return null;
}

/** 등록하면 바뀌는 칸: [{ cell, before, after }]. 비워서 기존 값을 그대로 두는 칸은 넣지 않는다. adminNames: { 아이디 또는 이름: 이름 } */
export function importChanges(row, saved, adminNames) {
  const changes = [],
    add = (cell, before, after) => {
      if (text(before) !== after) changes.push({ cell, before: text(before), after });
    },
    addFilled = (cell, before, after) => after && add(cell, before, after);
  add('name_ko', saved.name_ko, text(row.name_ko));
  add('name_en', saved.name_en, text(row.name_en));
  addFilled('ke_no', saved.ke_no, text(row.ke_no));
  add('max_band', saved.max_band, text(row.max_band));
  add('sale_yn', saved.sale_yn, text(row.sale_yn));
  add('kcia_yn', saved.kcia_yn, text(row.kcia_yn));
  for (const key of ['noncarc_yn', 'carc_yn', 'simple_yn']) addFilled(key, saved[key] || 'N', text(row[key]));
  addFilled('owner_login', saved.owner_nm, adminNames[text(row.owner_login)] || '');
  addFilled('quote_login', saved.quote_nm, adminNames[text(row.quote_login)] || '');
  const notes = importNotes(row, saved);
  add('quote_note', saved.quote_note, notes.quote_note);
  add('note_same_yn', saved.note_same_yn || 'N', notes.note_same_yn);
  add('quote_note_chg', saved.quote_note_chg, notes.quote_note_chg);
  for (const [code, sent] of Object.entries(row.prices || {}))
    add('price:' + code, priceText(saved.prices[code]), priceText(sent));
  return changes;
}
const priceText = price => (price && digits(price[0]) ? `${money(digits(price[0]))} ${text(price[1]) || 'KRW'}` : '');
