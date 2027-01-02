// 구매 신청 1건의 금액 규칙 (FR-83, FR-84, 2026-12-23): 후발등록 / 변경등록(톤수 상향·용도 추가)
// 화면·서비스·견적서가 모두 이 파일 하나로 계산한다. 운영 서버도 같은 규칙. 시험 값: rules/pricing.json (calcOrder)
import { BANDS } from './format';
import { INQUIRY_BAND, bandOk, toKRW } from './pricing';

/** @typedef {'NEW'|'UP'|'ADD'} RegKind NEW 후발등록, UP 변경등록(톤수 상향), ADD 변경등록(용도 추가) */
/** @typedef {'SAME'|'ADD'} UseKind */
/** 신청 조건. from 은 톤수 상향의 기등록 구간, uses 전체 용도 수, cu 소비자 용도 있음, con 소비자 용도 수(두 칸으로 나누기 전의 자료에는 없음)
 * use_kind 는 톤수 상향의 용도: SAME 용도 변경없음(재작성 금액), ADD 용도 신규추가(용도 추가 금액). 12-30 전의 자료에는 없음
 * @typedef {{reg: RegKind, from?: number | null, band: number, uses?: number, cu?: boolean, con?: number | null, use_kind?: UseKind | null, opt?: {exp?: boolean, cu?: boolean, doc?: boolean, f26?: boolean, stamp?: boolean, risk?: boolean}}} Order */
/** 금액 규칙에 쓰는 물질 정보
 * @typedef {{max_band: number, carc_yn?: string, simple_yn?: string, kcia_yn?: string}} OrderProduct */
/** 금액 한 줄. unit·krw 가 null 이면 해당 없음('-'). raw 는 가격이 바뀌었는지 비교하는 원래 값(환율 제외)
 * @typedef {{item_cd: string, grp: 1|2|3, name: string, unit: number | null, cnt: number, krw: number | null, raw: string}} OrderLine */

export const REG_KINDS = /** @type {const} */ (['NEW', 'UP', 'ADD']);
export const USES_MAX = 99;
/** 톤수 상향의 용도 수 고르기 (FR-83) @type {Record<UseKind, string>} */
export const USE_KIND_NM = { SAME: '용도 변경없음', ADD: '용도 신규추가' };
/** 견적서 묶음 이름 (순서 고정, FR-85) */
export const ORDER_GROUPS = { 1: '참조권 비용', 2: '행정수수료', 3: '컨설팅 비용' };

/** 금액 표에 보여 줄 줄: 금액이 있는 줄과, 고르지 않았지만 고를 수 있는 줄(off)
 * @param {any[]} lines @param {any[]} all 모두 골랐을 때의 줄 */
export const shownLines = (lines, all) =>
  lines
    .map(l => {
      const other = l.krw == null && all.find(x => x.item_cd === l.item_cd && x.krw != null);
      return other ? { ...other, off: true } : l;
    })
    .filter(l => l.krw != null);

/** 견적서 금액 줄의 이름. 가격 설정·가격 이력(priceGroups.js)도 같은 이름을 쓴다 (FR-43, FR-85) */
export const LINE_NM = {
  REF: '협의체 참조권',
  ADM: '협의체 참조권 판매 행정비용',
  RISK: '위해성에 관한 자료(유해성 파트) 참조권',
  ETC: '별도 시험 비용(고분자 특성, 물리화학적 특성 등)',
  STAMP: '정부수입인지 구매비용',
  EXP: '위해성에 관한 자료(노출평가 파트)',
  CU: '전문가/소비자 용도 추가금액',
  DOC: '개별서류작성 컨설팅 서비스',
  REDOC: '변경등록 서류 작성대행',
  F26: '별지 26호 서식 작성 컨설팅 서비스'
};

/** 등록 구분 이름 @param {string | null | undefined} reg @returns {string} */
export const regNm = reg => (reg === 'UP' || reg === 'ADD' ? '변경등록' : '후발등록');
/** 등록 구분 자세한 이름. 톤수 상향은 고른 용도까지 적는다: 변경등록(톤수 상향 · 용도 변경없음)
 * @param {string | null | undefined} reg @param {string | null} [useKind] @returns {string} */
export const regFullNm = (reg, useKind) =>
  reg === 'UP'
    ? '변경등록(톤수 상향' + (useKind ? ' · ' + USE_KIND_NM[useKind] : '') + ')'
    : reg === 'ADD'
      ? '변경등록(용도 추가)'
      : '후발등록';
/** 목록용 이름: 옆의 톤수 칸에 '10~100톤 → 100~1,000톤'으로 보이므로 (톤수 상향)은 뺀다 @param {string | null | undefined} reg @returns {string} */
export const regListNm = reg => (reg === 'UP' ? regNm(reg) : regFullNm(reg));
/** 톤수 글자: 톤수 상향이면 '10~100톤 → 100~1,000톤'
 * @param {{reg?: string | null, from?: number | null, band: number}} o @returns {string} */
export const bandText = o => (o.reg === 'UP' && o.from != null ? BANDS[o.from] + ' → ' : '') + BANDS[o.band];
/** 소비자 용도 글자: 있음(2개), 없음. 용도 수를 나누어 적지 않은 예전 자료는 개수 없이 적는다
 * @param {boolean | undefined} cu @param {number | null} [con] @returns {string} */
export const cuText = (cu, con = null) => (!cu ? '없음' : con == null ? '있음' : '있음(' + con + '개)');
/** 소비자 용도 추가금액을 곱하는 수. 나누어 적지 않은 예전 자료는 용도마다 더하던 금액 그대로 계산한다
 * @param {Order} o @returns {number} */
export const consumerUses = o => o.con ?? (o.cu ? (o.uses ?? 1) : 0);
/** 산업적(전문적) 용도 수: 노출평가와 별지 26호에 곱한다. 나누어 적지 않은 예전 자료도 1개는 있는 것으로 본다
 * @param {Order} o @returns {number} */
export const industrialUses = o => Math.max(1, (o.uses || 1) - consumerUses(o));
/** 용도 수 글자 (목록·확인 창·메일) @param {Order} o @returns {string} */
export const usesText = o =>
  o.con == null
    ? '전체 ' + (o.uses || 1) + '개 · 전문가/소비자 용도 ' + cuText(!!o.cu)
    : '산업적(전문적) ' + industrialUses(o) + '개 · 전문가/소비자 ' + consumerUses(o) + '개';
/** 톤수 상향에서 고른 용도 이름. 그 밖의 신청과 예전 자료는 '' @param {Order} o @returns {string} */
export const useKindText = o => (o.reg === 'UP' && o.use_kind ? USE_KIND_NM[o.use_kind] : '');
/** 등록 조건 글자: 기업 종류와 용도 수. 개별 견적서의 '등록 조건'과 같은 글 (FR-24, FR-85)
 * @param {Order} o @param {string | null} [sizeNm] 견적서를 발급할 때의 기업 종류 @returns {string} */
export function conditionText(o, sizeNm) {
  const uses =
    o.con == null
      ? usesText(o)
      : '산업적(전문적) 용도 ' + industrialUses(o) + '개 · 전문가/소비자 용도 ' + consumerUses(o) + '개';
  return [sizeNm, useKindText(o), (o.reg === 'ADD' ? '추가할 ' : '') + uses].filter(Boolean).join(' · ');
}
/** 소비자 용도가 있는지: 수를 받았으면 그 수로, 아니면 있음/없음으로 본다 @param {Order} o @returns {boolean} */
export const hasConsumer = o => consumerUses(o) > 0;

/** 금액이 있는지. 비었거나 0이면 없는 것으로 본다 (FR-62) */
const has = (prices, cd) => !!prices[cd] && Number(prices[cd].price_amt) > 0;

/** 이 물질·구간의 상태: OK 견적 가능 / INQUIRY 가격이 없어 별도 문의(1,000톤 이상은 최대 톤수가 더 작은 물질도) / OFF 최대 톤수를 넘어 보여 주지 않는 구간
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {number} band @returns {'OK'|'INQUIRY'|'OFF'} */
export function bandState(product, prices, band) {
  if (band < 0) return 'OFF';
  if (bandOk(/** @type {any} */ (product), prices, band)) return 'OK';
  return band <= product.max_band || band >= INQUIRY_BAND ? 'INQUIRY' : 'OFF';
}

/** 용도 수가 맞는지. 문제가 없으면 '' @param {Order} o @returns {string} */
function usesError(o) {
  const uses = o.uses ?? 1,
    con = o.con ?? 0;
  if (!Number.isInteger(uses) || uses < 1 || uses > USES_MAX)
    return '용도 수는 1~' + USES_MAX + ' 사이 숫자로 입력해 주세요.';
  if (!Number.isInteger(con) || con < 0 || con > uses) return '전문가/소비자 용도 수를 확인해 주세요.';
  return o.con != null && uses - con < 1 ? '산업적(전문적) 용도 수는 1 이상으로 입력해 주세요.' : '';
}

/** 신청 조건이 맞는지. 문제가 없으면 null, 있으면 { code, msg } (code INQUIRY = 문의로 진행)
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {Order} o
 * @returns {{code: 'INQUIRY'|'BAD', msg: string} | null} */
export function orderError(product, prices, o) {
  /** @returns {{code: 'BAD', msg: string}} */
  const bad = msg => ({ code: 'BAD', msg });
  if (!REG_KINDS.includes(o.reg)) return bad('등록 구분을 선택해 주세요.');
  if (!Number.isInteger(o.band)) return bad('등록 톤수를 선택해 주세요.');
  const badUses = usesError(o);
  if (badUses) return bad(badUses);
  const from = o.from ?? null;
  if (o.reg === 'UP') {
    if (o.use_kind && !USE_KIND_NM[o.use_kind]) return bad('용도 변경없음과 용도 신규추가 중 하나를 선택해 주세요.');
    if (from == null || !Number.isInteger(from) || from < 0) return bad('기등록 톤수구간을 선택해 주세요.');
    if (from >= o.band) return bad('변경등록 톤수구간은 기등록 톤수구간보다 커야 합니다.');
  }
  const st = bandState(product, prices, o.band);
  if (st === 'INQUIRY')
    return { code: 'INQUIRY', msg: BANDS[o.band] + ' 구간은 별도 문의로 진행합니다. [구매 문의]를 이용해 주세요.' };
  if (st === 'OFF') return bad('선택하신 톤수 구간은 판매하지 않습니다.');
  // 톤수 상향은 두 구간의 가격 차이를 받으므로 기등록 구간의 가격도 있어야 한다
  if (o.reg === 'UP' && !has(prices, 'T' + from))
    return {
      code: 'INQUIRY',
      msg: '기등록 톤수구간의 금액이 없어 별도 문의로 진행합니다. [구매 문의]를 이용해 주세요.'
    };
  return null;
}

/** 노출평가 금액의 항목 코드(비발암). 발암은 뒤에 C가 붙는다. 신규 작성(EXP)은 후발등록에만 쓴다
 * @param {{reg: string, from?: number | null, use_kind?: UseKind | null}} o @param {boolean} simple 간소화 등록 물질
 * @param {boolean} [oldRules] 문서 버전 5까지의 규칙 @returns {string} */
export function expBase(o, simple, oldRules = false) {
  if (o.reg === 'ADD') return 'ADD';
  if (oldRules) return o.reg === 'UP' && (o.from ?? 0) >= 1 && !simple ? 'REEXP' : 'EXP';
  if (o.reg === 'UP') return o.use_kind === 'ADD' ? 'ADD' : 'REEXP';
  return 'EXP';
}
/** 노출평가에 쓰는 가격 항목 코드. 받지 않는 조건이면 null
 * @param {OrderProduct} product @param {Order} o @param {boolean} [oldRules] @returns {string | null} */
export function expItem(product, o, oldRules = false) {
  if (o.band < 1) return null; // 10톤 미만은 위해성 자료 비용 없음
  const simple = product.simple_yn === 'Y';
  if (simple && !hasConsumer(o)) return null; // 간소화 등록 물질은 소비자 용도가 있을 때만
  return expBase(o, simple, oldRules) + (product.carc_yn === 'Y' ? 'C' : '');
}

/** 유해성 파트를 받는 조건 @param {OrderProduct} product @param {Order} o @returns {boolean} */
export function riskDue(product, o) {
  if (o.band < 1 || o.reg === 'ADD') return false;
  if (o.reg === 'UP' && (o.from ?? 0) >= 1) return false; // 이미 10톤 이상이면 다시 받지 않음
  return product.simple_yn !== 'Y' || hasConsumer(o);
}

/** 지금 조건에서 고를 수 있는 선택 항목 (금액이 등록되지 않은 항목은 고를 수 없음)
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {Order} o @param {boolean} [oldRules]
 * @returns {{exp: boolean, cu: boolean, doc: boolean, f26: boolean}} */
export function optAvail(product, prices, o, oldRules = false) {
  const e = expItem(product, o, oldRules),
    exp = !!e && has(prices, e);
  return {
    exp,
    cu: exp && hasConsumer(o) && has(prices, 'CU'),
    doc: has(prices, o.reg === 'NEW' ? 'DOC' : 'REDOC'),
    f26: has(prices, 'F26')
  };
}
/** 노출평가와 전문가/소비자 용도 추가금액을 꼭 사야 하는 물질인지: 비화산협 (FR-84) @param {OrderProduct} product @returns {boolean} */
export const mustBuyExposure = product => product.kcia_yn === 'N';

/** 항목 하나의 금액. foreign: 외화가 들어 있음 @typedef {{krw: number, raw: string, foreign?: boolean}} Part */
/** @type {Part} */
const NONE = { krw: 0, raw: '' };
/** 가격 항목들의 원화 합계
 * @param {import('./types').PriceMap} prices @param {import('./types').FxMap} fx @param {string[]} cds @returns {Part} */
function sumPart(prices, fx, cds) {
  const raw = [];
  let krw = 0,
    foreign = false;
  cds.forEach(cd => {
    if (!has(prices, cd)) return;
    const p = prices[cd];
    raw.push(cd + '=' + p.price_amt + p.currency_cd);
    krw += toKRW(p.price_amt, p.currency_cd, fx);
    if (p.currency_cd !== 'KRW') foreign = true;
  });
  return { krw, raw: raw.join('+'), foreign };
}
/** 톤수 상향의 시험자료 차액: 외화는 외화끼리 뺀 뒤 환율을 곱한다
 * @param {import('./types').PriceMap} prices @param {import('./types').FxMap} fx @param {Order} o @returns {Part} */
export function testUpgradePart(prices, fx, o) {
  const a = prices['T' + o.band],
    b = prices['T' + o.from];
  if (!a || !b || a.price_amt == null || b.price_amt == null) return NONE;
  const krw =
    a.currency_cd === b.currency_cd
      ? toKRW(Number(a.price_amt) - Number(b.price_amt), a.currency_cd, fx)
      : toKRW(a.price_amt, a.currency_cd, fx) - toKRW(b.price_amt, b.currency_cd, fx);
  return {
    krw,
    raw: a.price_amt + a.currency_cd + '-' + b.price_amt + b.currency_cd,
    foreign: a.currency_cd !== 'KRW' || b.currency_cd !== 'KRW'
  };
}
/** 톤수 상향의 정부생산자료 차액: 가격이 없는 구간은 0원으로 본다
 * @param {import('./types').PriceMap} prices @param {import('./types').FxMap} fx @param {Order} o @returns {Part} */
function governmentUpgradePart(prices, fx, o) {
  const to = sumPart(prices, fx, ['G' + o.band]),
    from = sumPart(prices, fx, ['G' + o.from]);
  if (!to.raw && !from.raw) return NONE;
  return {
    krw: to.krw - from.krw,
    raw: '+' + to.raw + '-' + from.raw,
    foreign: !!(to.foreign || from.foreign)
  };
}
/** 문서 버전 7까지는 0원보다 작은 차액을 0원으로 계산했다. 이미 발급한 문서의 금액이 바뀌지 않게 남겨 둔다 @param {Part} v @returns {Part} */
export const floorAtZero = v => ({ ...v, krw: Math.max(0, v.krw) });
/** 톤수 상향: 시험자료의 차액 + 정부생산자료의 차액. 마이너스가 되어도 0으로 바꾸지 않아 화면의 뺄셈과 금액이 늘 같다 (12-31)
 * @param {import('./types').PriceMap} prices @param {import('./types').FxMap} fx @param {Order} o @param {boolean} floorUpgrade @returns {Part} */
function upgradePart(prices, fx, o, floorUpgrade) {
  const adjust = floorUpgrade ? floorAtZero : v => v,
    test = adjust(testUpgradePart(prices, fx, o)),
    gov = adjust(governmentUpgradePart(prices, fx, o));
  return { krw: test.krw + gov.krw, raw: test.raw + gov.raw, foreign: !!(test.foreign || gov.foreign) };
}
/** @param {string} cd @param {1|2|3} grp @param {string} name @param {Part} v @param {number} [cnt] @returns {OrderLine} */
const orderLine = (cd, grp, name, v, cnt = 1) => ({
  item_cd: cd,
  grp,
  name,
  unit: v.krw || null, // 0원은 금액 없음. 톤수 상향의 차액은 마이너스일 수 있다
  cnt,
  krw: v.krw ? v.krw * cnt : null,
  raw: v.raw
});
/** 1. 참조권 비용과 2. 행정 수수료의 금액 @returns {Record<'ref'|'adm'|'risk'|'etc'|'stamp', Part>} */
function referenceParts({ product, prices, order: o, fx, stampFee, floorUpgrade }) {
  const isNew = o.reg === 'NEW',
    opt = o.opt || {},
    part = cds => sumPart(prices, fx, cds);
  const upgrade = o.reg === 'UP' ? upgradePart(prices, fx, o, floorUpgrade) : NONE;
  return {
    ref: isNew ? part(['OP', 'T' + o.band, 'G' + o.band]) : upgrade,
    adm: isNew ? part(['ADM']) : NONE,
    risk: riskDue(product, o) && opt.risk !== false ? part(['RISK']) : NONE,
    etc: isNew ? part(['ETC']) : NONE,
    stamp: opt.stamp && stampFee != null ? { krw: Number(stampFee), raw: 'STAMP=' + stampFee } : NONE
  };
}
/** 3. 컨설팅 비용의 금액: 고른 항목이고 가격이 있을 때만 @returns {Record<'exp'|'consumer'|'doc'|'f26', Part>} */
function consultingParts({ product, prices, order: o, fx, oldRules }) {
  const opt = o.opt || {},
    can = optAvail(product, prices, o, oldRules),
    expCd = expItem(product, o, oldRules),
    must = !oldRules && mustBuyExposure(product),
    withConsumer = oldRules ? opt.exp : must || opt.cu !== false, // 예전에는 노출평가에 딸린 금액이었다
    part = cds => sumPart(prices, fx, cds);
  return {
    exp: (must || opt.exp) && can.exp && expCd ? part([expCd]) : NONE,
    consumer: withConsumer && can.cu ? part(['CU']) : NONE,
    doc: opt.doc && can.doc ? part([o.reg === 'NEW' ? 'DOC' : 'REDOC']) : NONE,
    f26: opt.f26 && can.f26 ? part(['F26']) : NONE
  };
}
/** 노출평가 이름 뒤에 붙는 말 @param {OrderProduct} product @param {Order} o */
function expSuffix(product, o, oldRules) {
  if (o.reg === 'ADD' || (o.reg === 'UP' && o.use_kind === 'ADD')) return ' · 용도 추가';
  return (expItem(product, o, oldRules) || '').startsWith('REEXP') ? ' 재작성' : '';
}

/** 금액 계산. 줄은 늘 9개(없는 항목은 '-')이고 순서는 견적서 순서와 같다
 * oldRules: 문서 버전 5까지의 규칙(노출평가와 별지 26호에 전체 용도 수를 곱함). 이미 발급한 문서를 다시 볼 때만 쓴다
 * floorUpgrade: 문서 버전 7까지의 규칙(톤수 상향의 마이너스 차액을 0원으로 보고, 0원이면 '-')
 * @param {{product: OrderProduct, prices: import('./types').PriceMap, order: Order, fx: import('./types').FxMap, stampFee?: number | null, sizeNm?: string, oldRules?: boolean, floorUpgrade?: boolean}} a
 * @returns {{lines: OrderLine[], krw: number, foreign: boolean}} */
export function calcOrder({
  product,
  prices,
  order,
  fx,
  stampFee = null,
  sizeNm = '',
  oldRules = false,
  floorUpgrade = false
}) {
  const isNew = order.reg === 'NEW',
    uses = oldRules ? order.uses || 1 : industrialUses(order);
  const v = {
    ...referenceParts({ product, prices, order, fx, stampFee, floorUpgrade }),
    ...consultingParts({ product, prices, order, fx, oldRules })
  };
  const stampNm = LINE_NM.STAMP + (isNew ? '' : '(변경등록)') + (sizeNm ? ' · ' + sizeNm : '');
  const expCnt = product.simple_yn === 'Y' ? 1 : uses; // 간소화 등록 물질은 신규용도 1개만
  const refLine = orderLine('REF', 1, LINE_NM.REF + ' (' + bandText(order) + ')', v.ref);
  const lines = [
    order.reg === 'UP' && !floorUpgrade && v.ref.raw ? { ...refLine, unit: v.ref.krw, krw: v.ref.krw } : refLine, // 차액이 0원이어도 0으로 보여 준다
    orderLine('ADM', 1, LINE_NM.ADM, v.adm),
    orderLine('RISK', 1, LINE_NM.RISK, v.risk),
    orderLine('ETC', 1, LINE_NM.ETC, v.etc),
    orderLine('STAMP', 2, stampNm, v.stamp),
    orderLine('EXP', 3, LINE_NM.EXP + expSuffix(product, order, oldRules), v.exp, expCnt),
    orderLine('CU', 3, LINE_NM.CU, v.consumer, product.simple_yn === 'Y' ? 1 : consumerUses(order)),
    orderLine('DOC', 3, isNew ? LINE_NM.DOC : LINE_NM.REDOC, v.doc),
    orderLine('F26', 3, LINE_NM.F26, v.f26, uses)
  ];
  return {
    lines,
    krw: lines.reduce((s, l) => s + (l.krw || 0), 0),
    foreign: Object.values(v).some(x => !!x.foreign)
  };
}

/** 가격 비교용 값: 관리자가 가격을 바꿨는지 본다. 환율은 빼므로 환율만 바뀌면 같다 (FR-17)
 * @param {{lines: OrderLine[]}} c @returns {string} */
export const orderSig = c => c.lines.map(l => l.item_cd + ':' + (!l.krw ? '' : l.raw + 'x' + l.cnt)).join('|');

/** 선택 항목 요약 글자 (목록·확인 창) @param {Order} o @returns {string} */
export function optText(o) {
  const opt = o.opt || {};
  return (
    [
      opt.exp && '노출평가',
      opt.cu && hasConsumer(o) && '전문가/소비자 추가금액',
      opt.doc && '서류 작성',
      opt.f26 && '별지 26호',
      opt.stamp && '정부수입인지',
      opt.risk === false && '유해성 파트 제외'
    ]
      .filter(Boolean)
      .join(', ') || '-'
  );
}

/** 발암 여부 글자: 비발암 / 발암 / 비발암+발암. 비발암 칸이 없던 예전 자료는 발암이 아니면 비발암
 * @param {{carc_yn?: string, noncarc_yn?: string}} product @returns {string} */
export const hazardText = product => {
  const isCarc = product.carc_yn === 'Y',
    isNonCarc = product.noncarc_yn ? product.noncarc_yn === 'Y' : !isCarc;
  return [isNonCarc && '비발암', isCarc && '발암'].filter(Boolean).join('+') || '-';
};
/** 간소화 등록 대상인지 @param {{simple_yn?: string}} product @returns {string} */
export const simpleText = product => (product.simple_yn === 'Y' ? '대상' : '비대상');
