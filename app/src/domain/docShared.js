// 견적서와 신청서가 함께 쓰는 값과 계산 (docs-v2.js 에서 나눔, 2026-12-26)
import { SIZE_NM } from './format';
import { calcOrder } from './order';

export const TON_LONG = ['1톤 이상-10톤 미만', '10톤 이상-100톤 미만', '100톤 이상-1,000톤 미만', '1,000톤 이상'];
export const TON_SHORT = ['1-10톤', '10-100톤', '100-1,000톤', '1,000톤 이상'];
export const SYM = { EUR: '€ ', USD: '$ ' };
/** 신청서 양식 열쇠: kc 화산협 / to 티오이십일, 변경등록은 c 를 붙임 */
export const formKey = (kcia, reg) => (kcia ? 'kc' : 'to') + (reg === 'UP' || reg === 'ADD' ? 'c' : '');
export const FORM_CDS = { kc: 'KCIA', to: 'TO21', kcc: 'KCIA_CHG', toc: 'TO21_CHG' };
/** 양식 열쇠 → 워터마크 그림 이름 (imageFiles) */
export const WM_KEYS = { kc: 'kcia', to: 'to21', kcc: 'kcia_chg', toc: 'to21_chg' };

/** 이 문서 버전부터 후발등록 신청서를 현업 원본 Word와 맞춘다. 그 전에 발급한 신청서는 발급한 때의 모양 그대로 그린다 */
export const ORIGINAL_FORM_VERSION = 4;
export const followsOriginal = ctx => ctx.v >= ORIGINAL_FORM_VERSION;
/** 이 문서 버전부터 환경공단 안내와 α 상자를 상품 가격·화산협 구분으로 정하고, 견적서에 용도 수를 둘로 나눠 적는다 (12-29) */
export const AUTO_NOTE_VERSION = 5;
export const usesAutoNotes = ctx => ctx.v >= AUTO_NOTE_VERSION;
/** 이 문서 버전부터 산업적 용도 수와 소비자 용도 수를 따로 곱하고, 각주·환경공단 안내·α 상자를 물질마다 정한 대로 넣는다 (12-30) */
export const SPLIT_USES_VERSION = 6;
export const splitsUses = ctx => ctx.v >= SPLIT_USES_VERSION;
/** 이 문서 버전부터 α 안내에 양식 4종 공통 문구를 쓰고, 환경공단 안내는 상품에 적은 그대로 넣는다(비우면 없음, ※ 없음) (12-30 저녁) */
export const COMMON_ALPHA_VERSION = 7;
export const usesCommonAlpha = ctx => ctx.v >= COMMON_ALPHA_VERSION;
/** 이 문서 버전부터 견적서의 공통 비고와 똑같은 줄은 물질별 비고에 다시 적지 않는다 (12-31) */
export const NOTE_ONCE_VERSION = 8;
export const writesNoteOnce = ctx => ctx.v >= NOTE_ONCE_VERSION;
/** 이 문서 버전부터 톤수 상향의 차액을 마이너스와 0원까지 그대로 적는다 (12-31) */
export const SIGNED_UPGRADE_VERSION = 8;
export const floorsUpgrade = ctx => ctx.v < SIGNED_UPGRADE_VERSION;
/** 이 문서 버전부터 신청서 [별지 2]에서 받지 않는 위해성 자료의 비용을 '-'로 적는다: 소비자 용도가 없는 간소화 물질, 가격이 없는 유해성 파트 (2027-01-02) */
export const NO_RISK_DASH_VERSION = 9;
export const dashesUnsoldRisk = ctx => ctx.v >= NO_RISK_DASH_VERSION;
/** 이 문서 버전부터 비고의 (α)를 모양이 비슷한 다른 글자(발음기호 ɑ 등)로 적어도 α 상자를 넣는다 (2027-01-02) */
export const ALPHA_LOOKALIKE_VERSION = 10;
export const readsAlphaLookalikes = ctx => ctx.v >= ALPHA_LOOKALIKE_VERSION;
/** 이 문서 버전부터 개별 견적서의 상자에 발암 여부와 간소화 여부 칸을 두고, 등록 조건은 기업 종류를 먼저 적는다 (2027-01-02) */
export const QUOTE_TRAITS_VERSION = 11;
export const showsTraits = ctx => ctx.v >= QUOTE_TRAITS_VERSION;
/** 이 문서 버전부터 개별 견적서의 항목 앞에 번호(1.1 형식)를 적는다 (2027-01-02) */
export const ITEM_NUMBER_VERSION = 12;
export const showsItemNumbers = ctx => ctx.v >= ITEM_NUMBER_VERSION;
/** 이 문서 버전부터 견적서의 회사명 옆에 홈페이지 대신 대표전화를 적는다 (2027-01-02) */
export const COMPANY_TEL_VERSION = 13;
export const showsCompanyTel = ctx => ctx.v >= COMPANY_TEL_VERSION;
/** 이 문서 버전부터 견적서 하단 상자를 안내 한 줄과 정보 한 줄로 적는다 (2027-01-02) */
export const SHORT_FOOT_VERSION = 14;
export const hasShortFoot = ctx => ctx.v >= SHORT_FOOT_VERSION;
/** 이 문서 버전부터 견적서 비고의 글 시작 자리를 맞춘다. 문구와 순서는 그대로다 (2027-01-03) */
export const ALIGNED_NOTE_VERSION = 15;
export const alignsNotes = ctx => ctx.v >= ALIGNED_NOTE_VERSION;
/** 이 문서 버전부터 견적서의 적용 환율 줄 앞에 ※ 대신 달러 그림을 둔다 (2027-01-03) */
export const RATE_ICON_VERSION = 16;
export const hasRateIcon = ctx => ctx.v >= RATE_ICON_VERSION;
/** 이 문서 버전부터 적용 환율 줄을 다른 비고와 같은 보통 굵기로 적는다 (2027-01-03) */
export const PLAIN_RATE_VERSION = 17;
/** 새로 발급하는 문서의 버전. 모양이나 금액 규칙을 바꾸면 올려서, 그 전에 발급한 문서를 그때 모양대로 그린다 */
export const DOC_VERSION = PLAIN_RATE_VERSION;

/** 문서용 상품(mockProduct)의 가격 → 금액 계산용 */
export function pricesOf(m) {
  const o = {};
  Object.keys(m.price || {}).forEach(k => {
    o[k.toUpperCase()] = { price_amt: m.price[k][0], currency_cd: m.price[k][1] };
  });
  return o;
}
/** 문서용 상품 → 금액 규칙에 쓰는 물질 정보. 비화산협의 노출평가를 꼭 사게 한 것은 문서 버전 6부터라, 그 전의 견적서는 고른 그대로 쓴다 */
export const orderProduct = (m, ctx = { v: DOC_VERSION }) => ({
  max_band: m.max,
  carc_yn: m.carc ? 'Y' : 'N',
  simple_yn: m.simple ? 'Y' : 'N',
  kcia_yn: m.kcia || !splitsUses(ctx) ? 'Y' : 'N'
});
/** α 안내 상자의 문구(tb_app_alpha): 화산협과 티오이십일 2가지. 둘 다 비발암과 발암 금액을 함께 적는다 (FR-63) */
export const alphaKind = kcia => (kcia ? 'ncc' : 'to');
/** 고른 톤수에 정부생산자료 가격이 있는지 (FR-85) */
export const hasGovernmentPrice = (m, band) => Number(((m.price || {})['g' + band] || [])[0]) > 0;
// 한국환경공단 안내 (문구는 티오이십일 후발등록 원본의 3번 비고와 단서, FR-67·85)
export const KECO_NOTE = [
  '‘시험자료 참조권’ 비용은 구매자가 한국환경공단에 업체 단위로 직접 구매해야 하는 금액이며, 구매자는 한국환경공단으로부터 시험자료를 구매한 후 그 결과를 판매자에게 통보해야 한다.',
  '* 단, 한국환경공단에 업체 단위로 직접 구매해야 하는 시험자료 중 ‘100톤 이상-1,000톤 미만’ 및 ‘1,000톤 이상’ 구매비용은 예상비용(부가세 및 수수료 별도)으로 구매 시 변동될 수 있음'
];
/** 이 물질의 환경공단 안내. 상품에 저장한 적이 없으면 기본 문구, 비우고 저장했으면 없음. 문서 버전 6까지는 비워도 기본 문구 (FR-85) */
export const governmentNote = (ctx, m) => {
  const own = String(m.keco_note || '')
    .split('\n')
    .map(t => t.trim())
    .filter(Boolean);
  const isBlank = usesCommonAlpha(ctx) && m.keco_note != null;
  return own.length || isBlank ? own : KECO_NOTE;
};
/** 환경공단 안내를 원본처럼 '위해성에 관한 자료' 비고 바로 앞에 넣고 뒤 번호를 하나씩 민다. 그 비고가 없으면 맨 끝. 이미 적혀 있으면 그대로 */
export function withGovernmentNote(notes, text = KECO_NOTE) {
  if (notes.some(t => t.includes('한국환경공단'))) return notes;
  const numberOf = t => +(/^(\d+)\./.exec(t) || [])[1] || 0;
  const at = notes.findIndex(t => /^\d+\.\s*[‘']위해성에 관한 자료/.test(t));
  if (at < 0) return [...notes, Math.max(0, ...notes.map(numberOf)) + 1 + '. ' + text[0], ...text.slice(1)];
  const pushed = notes.slice(at).map(t => t.replace(/^(\d+)\./, (_, n) => +n + 1 + '.'));
  return [...notes.slice(0, at), numberOf(notes[at]) + '. ' + text[0], ...text.slice(1), ...pushed];
}
/** 문서 버전 4까지의 신청서에만: 상품에서 체크한 물질의 비고 3번 자리에 환경공단 안내를 넣는다 */
export function withKeco(notes) {
  if (notes.some(t => t.includes('한국환경공단'))) return notes;
  const no = t => +(/^(\d+)\./.exec(t) || [])[1] || 0;
  let at = notes.findIndex(t => no(t) >= 3);
  if (at < 0) at = notes.length;
  const n = Math.min(3, Math.max(0, ...notes.map(no)) + 1);
  return [
    ...notes.slice(0, at),
    n + '. ' + KECO_NOTE[0],
    KECO_NOTE[1],
    ...notes.slice(at).map(t => (no(t) ? t.replace(/^\d+/, d => String(+d + 1)) : t))
  ];
}
/** 기업 구분과 등록 구분에 맞는 정부수입인지 금액 */
export function stampFeeOf(q, size, reg) {
  const k = size === SIZE_NM.LARGE ? 'l' : size === SIZE_NM.SMALL ? 's' : 'm';
  return +(reg === 'NEW' ? q['st' + k] : q['stc' + k]) || 0;
}
/** 문서 자료(QSET·ME·FX·상품)로 신청 1건의 금액 계산. 신청서 금액은 수입인지 없이 */
export function calcDoc(ctx, m, order) {
  return calcOrder({
    product: orderProduct(m, ctx),
    oldRules: !splitsUses(ctx),
    floorUpgrade: floorsUpgrade(ctx),
    prices: pricesOf(m),
    order,
    fx: ctx.FX || {},
    stampFee: stampFeeOf(ctx.QSET || {}, (ctx.ME || {}).size, order.reg),
    sizeNm: (ctx.ME || {}).size || ''
  });
}
/** 신청서(st)·카트의 값 → 계산용 신청 조건. 수입인지는 신청서 금액에 넣지 않음 (FR-87) */
export const orderOfSt = st => ({
  reg: st.reg || 'NEW',
  from: st.from ?? null,
  band: st.band,
  uses: st.uses || 1,
  cu: st.cu === 'O',
  use_kind: st.use_kind,
  con: st.con ?? null,
  opt: { ...st.opt, stamp: false }
});
/** 문서 자료에서 상품 찾기 */
export const productOf = (ctx, id) => ctx.products.find(p => p.id === +id);
