// 구매 신청 1건의 금액 규칙 (FR-83, FR-84, 2026-12-23): 후발등록 / 변경등록(톤수 상향·용도 추가)
// 화면·서비스·견적서가 모두 이 파일 하나로 계산한다. 운영 서버도 같은 규칙. 시험 값: rules/pricing.json (calcOrder)
import { BANDS } from './format';
import { INQUIRY_BAND, bandOk, toKRW } from './pricing';

/** @typedef {'NEW'|'UP'|'ADD'} RegKind NEW 후발등록, UP 변경등록(톤수 상향), ADD 변경등록(용도 추가) */
/** 신청 조건. from 은 톤수 상향의 기등록 구간, uses 용도 수, cu 소비자 용도 있음
 * @typedef {{reg: RegKind, from?: number | null, band: number, uses?: number, cu?: boolean, opt?: {exp?: boolean, doc?: boolean, f26?: boolean, stamp?: boolean, risk?: boolean}}} Order */
/** 금액 규칙에 쓰는 물질 정보
 * @typedef {{max_band: number, carc_yn?: string, simple_yn?: string}} OrderProduct */
/** 금액 한 줄. unit·krw 가 null 이면 해당 없음('-'). raw 는 가격이 바뀌었는지 비교하는 원래 값(환율 제외)
 * @typedef {{item_cd: string, grp: 1|2|3, name: string, unit: number | null, cnt: number, krw: number | null, raw: string}} OrderLine */

export const REG_KINDS = /** @type {const} */ (['NEW', 'UP', 'ADD']);
export const USES_MAX = 99;
/** 견적서 묶음 이름 (순서 고정, FR-85) */
export const ORDER_GROUPS = { 1: '참조권 비용', 2: '행정수수료', 3: '컨설팅 비용' };

/** 견적서 금액 줄의 이름. 가격 설정·가격 이력(priceGroups.js)도 같은 이름을 쓴다 (FR-43, FR-85) */
export const LINE_NM = {
  REF: '협의체 참조권',
  ADM: '협의체 참조권 판매 행정비용',
  RISK: '위해성에 관한 자료(유해성 파트) 참조권',
  ETC: '별도 시험 비용(고분자 특성, 물리화학적 특성 등)',
  STAMP: '정부수입인지 구매비용',
  EXP: '위해성에 관한 자료(노출평가 파트)',
  DOC: '개별서류작성 컨설팅 서비스',
  REDOC: '변경등록 서류 작성대행',
  F26: '별지 26호 서식 작성 컨설팅 서비스'
};

/** 등록 구분 이름 @param {string | null | undefined} reg @returns {string} */
export const regNm = reg => (reg === 'UP' || reg === 'ADD' ? '변경등록' : '후발등록');
/** 등록 구분 자세한 이름 @param {string | null | undefined} reg @returns {string} */
export const regFullNm = reg =>
  reg === 'UP' ? '변경등록(톤수 상향)' : reg === 'ADD' ? '변경등록(용도 추가)' : '후발등록';
/** 목록용 이름: 옆의 톤수 칸에 '10~100톤 → 100~1,000톤'으로 보이므로 (톤수 상향)은 뺀다 @param {string | null | undefined} reg @returns {string} */
export const regListNm = reg => (reg === 'UP' ? regNm(reg) : regFullNm(reg));
/** 톤수 글자: 톤수 상향이면 '10~100톤 → 100~1,000톤'
 * @param {{reg?: string | null, from?: number | null, band: number}} o @returns {string} */
export const bandText = o => (o.reg === 'UP' && o.from != null ? BANDS[o.from] + ' → ' : '') + BANDS[o.band];
/** 소비자 용도 글자 @param {boolean | undefined} cu @returns {string} */
export const cuText = cu => (cu ? '있음' : '없음');

const has = (prices, cd) => !!prices[cd] && prices[cd].price_amt != null;

/** 이 물질·구간의 상태: OK 견적 가능 / INQUIRY 가격이 없어 별도 문의(1,000톤 이상은 최대 톤수가 더 작은 물질도) / OFF 최대 톤수를 넘어 보여 주지 않는 구간
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {number} band @returns {'OK'|'INQUIRY'|'OFF'} */
export function bandState(product, prices, band) {
  if (band < 0) return 'OFF';
  if (bandOk(/** @type {any} */ (product), prices, band)) return 'OK';
  return band <= product.max_band || band >= INQUIRY_BAND ? 'INQUIRY' : 'OFF';
}

/** 신청 조건이 맞는지. 문제가 없으면 null, 있으면 { code, msg } (code INQUIRY = 문의로 진행)
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {Order} o
 * @returns {{code: 'INQUIRY'|'BAD', msg: string} | null} */
export function orderError(product, prices, o) {
  /** @returns {{code: 'BAD', msg: string}} */
  const bad = msg => ({ code: 'BAD', msg });
  if (!REG_KINDS.includes(o.reg)) return bad('등록 구분을 선택해 주세요.');
  if (!Number.isInteger(o.band)) return bad('등록 톤수를 선택해 주세요.');
  const uses = o.uses ?? 1;
  if (!Number.isInteger(uses) || uses < 1 || uses > USES_MAX)
    return bad('용도 수는 1~' + USES_MAX + ' 사이 숫자로 입력해 주세요.');
  const from = o.from ?? null;
  if (o.reg === 'UP') {
    if (from == null || !Number.isInteger(from) || from < 0) return bad('기등록 톤수구간을 선택해 주세요.');
    if (from >= o.band) return bad('변경등록 톤수구간은 기등록 톤수구간보다 커야 합니다.');
  }
  const st = bandState(product, prices, o.band);
  if (st === 'INQUIRY')
    return { code: 'INQUIRY', msg: BANDS[o.band] + ' 구간은 별도 문의로 진행합니다. [문의하기]를 이용해 주세요.' };
  if (st === 'OFF') return bad('선택하신 톤수 구간은 판매하지 않습니다.');
  // 톤수 상향은 두 구간의 가격 차이를 받으므로 기등록 구간의 가격도 있어야 한다
  if (o.reg === 'UP' && !has(prices, 'T' + from))
    return {
      code: 'INQUIRY',
      msg: '기등록 톤수구간의 금액이 없어 별도 문의로 진행합니다. [문의하기]를 이용해 주세요.'
    };
  return null;
}

/** 노출평가에 쓰는 가격 항목 코드. 받지 않는 조건이면 null
 * @param {OrderProduct} product @param {Order} o @returns {string | null} */
export function expItem(product, o) {
  if (o.band < 1) return null; // 10톤 미만은 위해성 자료 비용 없음
  const simple = product.simple_yn === 'Y';
  if (simple && !o.cu) return null; // 간소화 등록 물질은 소비자 용도가 있을 때만
  const c = product.carc_yn === 'Y' ? 'C' : '';
  if (o.reg === 'ADD') return 'ADD' + c;
  if (o.reg === 'UP' && (o.from ?? 0) >= 1 && !simple) return 'REEXP' + c; // 기존 자료를 고침
  return 'EXP' + c;
}

/** 유해성 파트를 받는 조건 @param {OrderProduct} product @param {Order} o @returns {boolean} */
export function riskDue(product, o) {
  if (o.band < 1 || o.reg === 'ADD') return false;
  if (o.reg === 'UP' && (o.from ?? 0) >= 1) return false; // 이미 10톤 이상이면 다시 받지 않음
  return product.simple_yn !== 'Y' || !!o.cu;
}

/** 지금 조건에서 고를 수 있는 선택 항목 (금액이 등록되지 않은 항목은 고를 수 없음)
 * @param {OrderProduct} product @param {import('./types').PriceMap} prices @param {Order} o
 * @returns {{exp: boolean, doc: boolean, f26: boolean}} */
export function optAvail(product, prices, o) {
  const e = expItem(product, o);
  return { exp: !!e && has(prices, e), doc: has(prices, o.reg === 'NEW' ? 'DOC' : 'REDOC'), f26: has(prices, 'F26') };
}

/** 금액 계산. 줄은 늘 8개(없는 항목은 '-')이고 순서는 견적서 순서와 같다
 * @param {{product: OrderProduct, prices: import('./types').PriceMap, order: Order, fx: import('./types').FxMap, stampFee?: number | null, sizeNm?: string}} a
 * @returns {{lines: OrderLine[], krw: number, foreign: boolean}} */
export function calcOrder({ product, prices, order, fx, stampFee = null, sizeNm = '' }) {
  const o = order,
    opt = o.opt || {},
    uses = o.uses || 1,
    isNew = o.reg === 'NEW',
    av = optAvail(product, prices, o);
  let foreign = false;
  /** 가격 항목들의 원화 합계 @param {string[]} cds */
  const part = cds => {
    const raw = [];
    let krw = 0;
    cds.forEach(cd => {
      const p = prices[cd];
      if (!p || p.price_amt == null) return;
      raw.push(cd + '=' + p.price_amt + p.currency_cd);
      krw += toKRW(p.price_amt, p.currency_cd, fx);
      if (p.currency_cd !== 'KRW' && Number(p.price_amt)) foreign = true;
    });
    return { krw, raw: raw.join('+') };
  };
  /** 톤수 상향: 외화는 외화끼리 뺀 뒤 환율을 곱한다 */
  const upgrade = () => {
    const a = prices['T' + o.band],
      b = prices['T' + o.from];
    if (!a || !b || a.price_amt == null || b.price_amt == null) return { krw: 0, raw: '' };
    if (a.currency_cd !== 'KRW' || b.currency_cd !== 'KRW') foreign = true;
    const krw =
      a.currency_cd === b.currency_cd
        ? toKRW(Number(a.price_amt) - Number(b.price_amt), a.currency_cd, fx)
        : toKRW(a.price_amt, a.currency_cd, fx) - toKRW(b.price_amt, b.currency_cd, fx);
    return { krw: Math.max(0, krw), raw: a.price_amt + a.currency_cd + '-' + b.price_amt + b.currency_cd };
  };
  const none = { krw: 0, raw: '' };
  /** @param {string} cd @param {1|2|3} grp @param {string} name @param {{krw: number, raw: string}} v @param {number} [cnt] @returns {OrderLine} */
  const line = (cd, grp, name, v, cnt = 1) => ({
    item_cd: cd,
    grp,
    name,
    unit: v.krw > 0 ? v.krw : null,
    cnt,
    krw: v.krw > 0 ? v.krw * cnt : null,
    raw: v.raw
  });
  const ref = isNew ? part(['OP', 'T' + o.band, 'G' + o.band]) : o.reg === 'UP' ? upgrade() : none;
  const expCd = expItem(product, o);
  const exp = opt.exp && av.exp && expCd ? part(o.cu ? [expCd, 'CU'] : [expCd]) : none;
  const expNm = o.reg === 'ADD' ? ' · 용도 추가' : expCd && expCd.startsWith('REEXP') ? ' 재작성' : '';
  const stamp = opt.stamp && stampFee != null ? { krw: Number(stampFee), raw: 'STAMP=' + stampFee } : none;
  const lines = [
    line('REF', 1, LINE_NM.REF + ' (' + bandText(o) + ')', ref),
    line('ADM', 1, LINE_NM.ADM, isNew ? part(['ADM']) : none),
    line('RISK', 1, LINE_NM.RISK, riskDue(product, o) && opt.risk !== false ? part(['RISK']) : none),
    line('ETC', 1, LINE_NM.ETC, isNew ? part(['ETC']) : none),
    line('STAMP', 2, LINE_NM.STAMP + (isNew ? '' : '(변경등록)') + (sizeNm ? ' · ' + sizeNm : ''), stamp),
    line(
      'EXP',
      3,
      LINE_NM.EXP + expNm,
      exp,
      product.simple_yn === 'Y' ? 1 : uses // 간소화 등록 물질은 신규용도 1개만
    ),
    line('DOC', 3, isNew ? LINE_NM.DOC : LINE_NM.REDOC, opt.doc && av.doc ? part([isNew ? 'DOC' : 'REDOC']) : none),
    line('F26', 3, LINE_NM.F26, opt.f26 && av.f26 ? part(['F26']) : none, uses)
  ];
  return { lines, krw: lines.reduce((s, l) => s + (l.krw || 0), 0), foreign };
}

/** 가격 비교용 값: 관리자가 가격을 바꿨는지 본다. 환율은 빼므로 환율만 바뀌면 같다 (FR-17)
 * @param {{lines: OrderLine[]}} c @returns {string} */
export const orderSig = c => c.lines.map(l => l.item_cd + ':' + (l.krw == null ? '' : l.raw + 'x' + l.cnt)).join('|');

/** 선택 항목 요약 글자 (목록·확인 창) @param {Order} o @returns {string} */
export function optText(o) {
  const opt = o.opt || {};
  return (
    [
      opt.exp && '노출평가',
      opt.doc && '서류 작성',
      opt.f26 && '별지 26호',
      opt.stamp && '정부수입인지',
      opt.risk === false && '유해성 파트 제외'
    ]
      .filter(Boolean)
      .join(', ') || '-'
  );
}
