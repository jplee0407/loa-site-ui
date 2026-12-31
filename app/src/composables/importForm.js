// 상품 일괄 등록 양식의 칸 이름과 고르기 목록 (FR-40). 만들 때(report.js)와 읽을 때(productImport.js)가 함께 쓴다
// 예전 양식의 칸 이름(old)과 'Y'·'2'·'kim'처럼 짧게 적은 값도 읽는다
export const COLUMNS = [
  { key: 'cas_no', label: 'CAS No.', required: true },
  { key: 'name_ko', label: '물질명', required: true },
  { key: 'name_en', label: '영문명', required: true },
  { key: 'ke_no', label: 'KE 번호' },
  { key: 'max_band', label: '최대 톤수', old: '최대 톤수(0~3)', required: true },
  { key: 'sale_yn', label: '판매 여부', old: '판매(Y/N)', required: true },
  { key: 'kcia_yn', label: '화산협 여부', old: '화산협(Y/N)', required: true },
  { key: 'noncarc_yn', label: '비발암물질' },
  { key: 'carc_yn', label: '발암물질' },
  { key: 'simple_yn', label: '간소화 등록' },
  { key: 'owner_login', label: '실무 담당자', old: '실무 담당자 아이디' },
  { key: 'quote_login', label: '견적 담당자', old: '견적 담당자 아이디' },
  { key: 'quote_note', label: '견적서 비고 (후발등록)', old: '견적서 비고' },
  { key: 'note_same_yn', label: '후발 비고를 변경에도 사용' },
  { key: 'quote_note_chg', label: '견적서 비고 (변경등록)' }
];
// 엑셀 고르기 목록은 쉼표로 값을 나누므로 글자 안에 쉼표를 쓰지 않는다
export const OPTIONS = {
  max_band: { 0: '0 (1~10톤 미만)', 1: '1 (10~100톤 미만)', 2: '2 (100~1000톤 미만)', 3: '3 (1000톤 이상)' },
  sale_yn: { Y: 'Y (판매)', N: 'N (비판매)' },
  kcia_yn: { Y: 'Y (화산협)', N: 'N (비화산협)' },
  noncarc_yn: { Y: 'Y (비발암)', N: 'N (해당 없음)' },
  carc_yn: { Y: 'Y (발암)', N: 'N (해당 없음)' },
  simple_yn: { Y: 'Y (간소화)', N: 'N (일반)' },
  note_same_yn: { Y: 'Y (같이 사용)', N: 'N (따로 입력)' }
};
const TONS = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
// [짧은 이름, 구분]. 머리글은 '시험자료 금액 / 10~100톤 (T1)' 두 줄로 나눠 단어 중간에서 끊기지 않게 한다
const SHORT_NAMES = {
  OP: ['운영비용'],
  RISK: ['유해성 파트'],
  ADM: ['행정비용'],
  DOC: ['개별등록서류'],
  EXP: ['노출평가', '비발암'],
  EXPC: ['노출평가', '발암'],
  ADD: ['용도 추가', '비발암'],
  ADDC: ['용도 추가', '발암'],
  REEXP: ['재작성', '비발암'],
  REEXPC: ['재작성', '발암'],
  ETC: ['별도 시험'],
  CU: ['전문가/소비자 용도'],
  REDOC: ['변경등록 서류'],
  F26: ['별지 26호'],
  ...Object.fromEntries(
    TONS.flatMap((ton, i) => [
      ['T' + i, ['시험자료', ton]],
      ['G' + i, ['정부생산자료', ton]]
    ])
  )
};
export function amountHeader(item) {
  const [name, detail] = SHORT_NAMES[item.item_cd] || [item.item_nm];
  return `${name} 금액\n${detail ? detail + ' ' : ''}(${item.item_cd})`;
}
export const currencyHeader = item => `통화\n(${item.item_cd})`;
export const adminLabel = a => `${a.login_id} (${a.admin_nm})`;

/** 머리글 → { key } 또는 { price: 항목 코드 } 또는 { currency: 항목 코드 }. 모르는 칸은 null */
export function readHeader(text) {
  const name = String(text ?? '')
    .replace(/\s*\*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const column = COLUMNS.find(c => c.label === name || c.old === name);
  if (column) return { key: column.key };
  const price = /(?:^| )금액 (?:.+ )?\((\w+)\)$/.exec(name) || /^(\w+) 금액$/.exec(name);
  if (price) return { price: price[1] };
  const currency = /^통화 \((\w+)\)$/.exec(name) || /^(\w+) 통화$/.exec(name);
  return currency ? { currency: currency[1] } : null;
}

const squeeze = v => String(v).replace(/\s/g, '').toUpperCase();
/** 고른 글자를 저장하는 값으로: 'Y (판매)' → 'Y', 'kim (김담당)' → 'kim'. 목록에 없는 글자는 그대로 두어 오류로 알린다 */
export function readValue(key, value) {
  const options = OPTIONS[key];
  if (options) {
    const found = Object.keys(options).find(code => squeeze(options[code]) === squeeze(value));
    if (key === 'carc_yn' && squeeze(value) === 'N(비발암)') return 'N'; // 비발암 칸이 따로 없던 예전 양식
    return found ?? value.toUpperCase();
  }
  if (key === 'owner_login' || key === 'quote_login') return value.replace(/^(\S+) *\(.+\)$/, '$1');
  return value;
}

const isCas = text => readHeader(text)?.key === 'cas_no';
/** 'CAS No.' 칸이 있는 줄이 머리글. 칸 순서는 양식마다 달라도 된다. 없으면 -1 @param {unknown[][]} rows */
export const headerRowOf = rows => rows.findIndex(cells => cells.some(isCas));
/** 머리글 이름이 바뀌어 읽을 수 없는 칸의 이름. 꼭 있어야 하는 칸과, 금액·통화 가운데 하나만 있는 항목을 찾는다
 * @param {ReturnType<typeof readHeader>[]} head */
export function missingHeaders(head) {
  const has = (kind, name) => head.some(h => h && h[kind] === name),
    codes = kind => head.filter(h => h && h[kind]).map(h => h[kind]);
  return [
    ...COLUMNS.filter(c => c.required && !has('key', c.key)).map(c => c.label),
    ...codes('currency')
      .filter(code => !has('price', code))
      .map(code => `${code} 금액`),
    ...codes('price')
      .filter(code => !has('currency', code))
      .map(code => `${code} 통화`)
  ];
}
