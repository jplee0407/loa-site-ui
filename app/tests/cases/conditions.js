// 견적서·신청서 전체 조합 시험의 조건: 시험 상품 34종 × 등록 조건 20가지 × 용도 수 × 선택 항목. 가격은 모두 지어낸 값
/** @type {Record<string, number>} */
const PRICES = {
  OP: 1000000,
  ...{ T0: 2000000, T1: 3000000, T2: 5000000, T3: 9000000 },
  ...{ G1: 40000, G2: 90000, G3: 160000 },
  ...{ ADM: 400000, RISK: 600000, ETC: 10000, DOC: 70000, REDOC: 50000, CU: 100000, F26: 20000 },
  ...{ EXP: 300000, EXPC: 350000, ADD: 200000, ADDC: 250000, REEXP: 150000, REEXPC: 180000 }
};
export const FIXTURES = { fx: { USD: 1400, EUR: 1500 }, stamp: { new: 30000, change: 25000 } };
const EXPOSURE = ['EXP', 'EXPC', 'ADD', 'ADDC', 'REEXP', 'REEXPC'];
const won = v => [v, 'KRW'],
  euro = v => [v, 'EUR'];
/** 가격 조건: 기본 가격에서 바꾸는 것(null 은 가격 없음) */
const SPECIAL = {
  '외화(유로)': { T0: euro(1000), T1: euro(1500), T2: euro(2500), T3: euro(4500) },
  '원화와 외화 섞임': { T2: euro(2500), T3: euro(4500) },
  '높은 톤수가 더 쌈': { T1: won(1800000), T2: won(1700000) },
  '두 톤수 같은 가격': { T1: won(2000000), T2: won(2000000) },
  '노출평가 가격 없음': Object.fromEntries(EXPOSURE.map(k => [k, null])),
  '추가금액 가격 없음': { CU: null },
  '유해성 파트 가격 없음': { RISK: null },
  '서류 작성 가격 없음': { DOC: null, REDOC: null },
  '별지 26호 가격 없음': { F26: null },
  '정부생산자료 가격 없음': { G1: null, G2: null, G3: null },
  '유해성 파트 0원': { RISK: won(0) }
};
function product(kcia, hazard, simple, changed = {}) {
  const prices = { ...Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, won(v)])), ...changed };
  const price = Object.fromEntries(
    Object.entries(prices)
      .filter(([, v]) => v)
      .map(([k, v]) => [k.toLowerCase(), v])
  );
  return { kcia, max: 3, noncarc: hazard.includes('비발암'), carc: /(^|\+)발암/.test(hazard), simple, price };
}
/** 이름 '양식/유해성/간소화/가격 조건' → 시험 상품 */
export function testProducts() {
  const all = {};
  for (const kcia of [true, false]) {
    const form = kcia ? '화산협' : '티오이십일';
    for (const hazard of ['비발암', '발암', '비발암+발암'])
      for (const simple of [false, true])
        all[[form, hazard, simple ? '간소화' : '일반', '기본'].join('/')] = product(kcia, hazard, simple);
    for (const [name, changed] of Object.entries(SPECIAL))
      all[[form, '비발암', '일반', name].join('/')] = product(kcia, '비발암', false, changed);
  }
  return all;
}
/** 등록 조건 20가지: 후발등록 4, 톤수 상향 6×용도 2, 용도 추가 4 */
export const REGISTRATIONS = [
  ...[0, 1, 2, 3].map(band => ({ reg: 'NEW', band })),
  ...[0, 1, 2].flatMap(from =>
    [1, 2, 3]
      .filter(band => band > from)
      .flatMap(band => ['SAME', 'ADD'].map(use_kind => ({ reg: 'UP', from, band, use_kind })))
  ),
  ...[0, 1, 2, 3].map(band => ({ reg: 'ADD', band }))
];
const OPTIONS = ['risk', 'exp', 'cu', 'doc', 'f26', 'stamp'];
/** 선택 항목의 모든 조합(64가지) */
export const OPTION_SETS = Array.from({ length: 2 ** OPTIONS.length }, (_, n) =>
  OPTIONS.filter((_, bit) => n & (1 << bit))
);
