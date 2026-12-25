// 상품 엑셀 일괄 등록의 확인 규칙 (FR-40, FR-42). 서버의 ProductImportRules와 같은 규칙이며 시험 값은 rules/product-import.json
//   오류 = 등록하지 않음, 주의 = 등록자가 보고 정함
import { parseCas, CAS_ERR } from './search';
import { isWonOnly } from './priceGroups';

const CURRENCIES = ['KRW', 'EUR', 'USD'];
const MAX_LENGTHS = [
  { key: 'name_ko', label: '물질명', max: 200 },
  { key: 'name_en', label: '영문명', max: 300 },
  { key: 'ke_no', label: 'KE 번호', max: 30 }
];
const text = v => String(v ?? '').trim();
const digits = v => text(v).replace(/,/g, '');
const money = v => Number(v).toLocaleString('ko-KR');

/** row: 엑셀 한 줄, saved: 이미 등록된 상품({name_ko, ke_no, owner_nm, prices}) 또는 null, adminIds: 쓸 수 있는 담당자 아이디와 이름, itemNames: { 항목 코드: 이름 } */
export function importErrors(row, saved, adminIds, itemNames) {
  const errors = [];
  if (!text(row.cas_no)) errors.push('CAS No.를 입력해 주세요.');
  else if (!parseCas(row.cas_no).ok) errors.push(CAS_ERR);
  if (!text(row.name_ko)) errors.push('물질명을 입력해 주세요.');
  if (!text(row.name_en)) errors.push('영문명을 입력해 주세요.');
  for (const { key, label, max } of MAX_LENGTHS)
    if (text(row[key]).length > max) errors.push(`${label}: ${max}자까지 입력할 수 있습니다.`);
  if (!/^[0-3]$/.test(text(row.max_band))) errors.push('최대 톤수는 0~3 중 하나로 입력해 주세요.');
  if (![row.sale_yn, row.kcia_yn].every(v => /^[YN]$/.test(text(v))))
    errors.push('판매·화산협은 Y 또는 N으로 입력해 주세요.');
  for (const [key, label] of [
    ['owner_login', '실무 담당자'],
    ['quote_login', '견적 담당자']
  ])
    if (text(row[key]) && !adminIds.includes(text(row[key])))
      errors.push(`${label} 아이디(${text(row[key])})를 찾을 수 없습니다.`);
  for (const [code, [amount, currency]] of Object.entries(row.prices || {})) {
    const problem = priceProblem(code, digits(amount), text(currency) || 'KRW');
    if (problem) errors.push(`${itemNames[code] || ''}(${code}): ${problem}`);
  }
  if (text(row.sale_yn) === 'Y' && !hasAnyPrice(row, saved)) errors.push('판매 상품인데 금액이 없습니다.');
  return errors;
}

function priceProblem(code, amount, currency) {
  if (!/^\d*$/.test(amount)) return '금액은 숫자로만 입력해 주세요.';
  if (amount.length > 12) return '금액은 12자리까지 입력할 수 있습니다.';
  if (!CURRENCIES.includes(currency)) return '통화는 KRW, EUR, USD 중 하나로 입력해 주세요.';
  if (isWonOnly(code) && currency !== 'KRW') return '협의체 운영비용과 정부생산자료 참조권은 원화로만 입력해 주세요.';
  return '';
}

// 엑셀에 칸이 없는 항목은 지금 금액이 그대로 남는다
function hasAnyPrice(row, saved) {
  const sent = row.prices || {};
  const kept = Object.entries((saved && saved.prices) || {}).filter(([code]) => !(code in sent));
  return Object.values(sent).some(([amount]) => digits(amount)) || kept.some(([, [amount]]) => amount != null);
}

/** 등록자가 볼 것(오류가 함께 있는 줄도 볼 수 있고, 읽을 수 없는 칸은 건너뜀): [{ reason, change }]. itemNames: { 항목 코드: 이름 } */
export function importWarnings(row, saved, itemNames) {
  const warns = [];
  if (saved && text(row.name_ko) && text(row.name_ko) !== text(saved.name_ko))
    warns.push({ reason: '물질명이 기존과 다름', change: `${saved.name_ko} → ${text(row.name_ko)}` });
  if (!text(row.ke_no)) {
    const kept = saved && text(saved.ke_no);
    warns.push({ reason: 'KE 번호를 비움', change: kept ? `기존 번호(${kept}) 유지` : 'KE 번호 없이 등록' });
  }
  if (!text(row.owner_login)) warns.push(blankOwner(saved));
  if (saved)
    for (const [code, name] of Object.entries(itemNames)) {
      const sent = row.prices && row.prices[code];
      if (!sent || priceProblem(code, digits(sent[0]), text(sent[1]) || 'KRW')) continue;
      const change = priceChange(saved.prices[code], sent);
      if (change) warns.push({ reason: change.reason, change: `${name}(${code}) ${change.text}` });
    }
  return warns;
}

function blankOwner(saved) {
  const kept = saved && saved.owner_nm;
  return {
    reason: '실무 담당자를 비움',
    change: kept ? `기존 담당자(${kept}) 유지` : '지정 안 됨으로 등록'
  };
}

function priceChange(before, after) {
  if (!before || before[0] == null) return null;
  const [old, oldCurrency] = [Number(before[0]), before[1]],
    from = `${money(old)} ${oldCurrency}`;
  if (!digits(after[0])) return { reason: '기존 금액이 지워짐', text: `${from} → 금액 없음` };
  const now = Number(digits(after[0])),
    currency = text(after[1]) || 'KRW',
    to = `${from} → ${money(now)} ${currency}`;
  if (currency !== oldCurrency) return { reason: '통화가 바뀜', text: to };
  if (old === now) return null;
  if (now >= old * 2)
    return { reason: '금액이 크게 바뀜', text: to + (old ? ` (${Math.floor((now * 10) / old) / 10}배)` : '') };
  if (now * 2 <= old)
    return { reason: '금액이 크게 바뀜', text: `${to} (${Math.floor(((old - now) * 100) / old)}% 줄어듦)` };
  return null;
}
