// 견적유효기간 (FR-24, FR-64, CFG-02, 2026-12-21) — 운영 서버도 같은 규칙. 시험 값: rules/quote-valid.json
// 관리자 설정: '발급일로부터 N개월' (1~12, 기본 1) → tb_quote_setting.valid_period 에 'N개월'로 저장
// 또는 마지막 날짜 하루를 정함(12-28) → valid_until_dt. 그날이 지나면 저절로 'N개월'로 돌아감
// 견적서 표시: 발급일 + N개월 = 'YYYY-MM-DD까지'. 달 끝은 그달 마지막 날(1월 31일 + 1개월 = 2월 28일, 윤년 29일)
// 예전 자료의 'N주', 'N일'도 읽고, 못 읽으면 1개월

export const VALID_MONTHS_DEFAULT = 1;
export const VALID_MONTHS_MAX = 12;

/** 설정 글자에서 개월 수 (없으면 null)
 * @param {string | null | undefined} text 예: '1개월', '1 개월', '발급일로부터 3개월'
 * @returns {number | null} */
export function validMonths(text) {
  const m = String(text || '').match(/(\d+)\s*개월/);
  return m ? +m[1] : null;
}

/** 개월 수 → 저장 글자 @param {number} n @returns {string} */
export const validPeriodText = n => n + '개월';

import { pad2 as z } from './format';

/** 날짜로 정한 유효기간이 지났는지 (지났으면 개월로 돌아가고 관리자에게 알림)
 * @param {{valid_until_dt?: string | null}} setting @param {string} today 'YYYY-MM-DD' @returns {boolean} */
export const validDatePassed = (setting, today) => !!setting.valid_until_dt && setting.valid_until_dt < today;

/** 오늘 발급하는 견적서에 쓰는 설정 글자: 정한 날짜가 남아 있으면 날짜, 아니면 'N개월'
 * @param {{valid_period: string, valid_until_dt?: string | null}} setting @param {string} today 'YYYY-MM-DD' @returns {string} */
export const validPeriodInForce = (setting, today) =>
  setting.valid_until_dt && !validDatePassed(setting, today) ? setting.valid_until_dt : setting.valid_period;

/** 비화산협 물질의 설정을 같은 모양으로. 12-30 전의 설정에는 칸이 없어 화산협과 같은 값을 쓴다 (FR-64)
 * @param {{valid_period: string, valid_until_dt?: string | null, other_valid_period?: string, other_valid_until_dt?: string | null}} setting
 * @returns {{valid_period: string, valid_until_dt?: string | null}} */
export const otherValidSetting = setting =>
  setting.other_valid_period
    ? { valid_period: setting.other_valid_period, valid_until_dt: setting.other_valid_until_dt }
    : setting;
/** 한 견적서에 화산협과 비화산협이 섞이면 먼저 끝나는 쪽을 쓴다 (FR-64)
 * @param {{valid: string, valid_other?: string}} qset @param {boolean[]} kcias 물질마다 화산협인지 @param {string} today @returns {string} */
export function quoteValidText(qset, kcias, today) {
  const texts = [...new Set(kcias)].map(kcia => (kcia ? qset.valid : (qset.valid_other ?? qset.valid)));
  return texts.sort((a, b) => quoteValidUntil(today, a).localeCompare(quoteValidUntil(today, b)))[0] ?? qset.valid;
}

/** 견적유효기간 마지막 날 'YYYY-MM-DD'
 * @param {string} issueDt 발급일(시각) 'YYYY-MM-DD…'
 * @param {string | null | undefined} text 설정 글자 ('N개월' 또는 마지막 날짜 'YYYY-MM-DD')
 * @returns {string} */
export function quoteValidUntil(issueDt, text) {
  const [y, mo, d] = String(issueDt).slice(0, 10).split('-').map(Number),
    t = String(text || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  let m;
  if (!(m = t.match(/(\d+)\s*개월/)) && (m = t.match(/(\d+)\s*(주|일)/))) {
    const x = new Date(Date.UTC(y, mo - 1, d + (m[2] === '주' ? 7 : 1) * +m[1]));
    return x.toISOString().slice(0, 10);
  }
  const n = m ? +m[1] : VALID_MONTHS_DEFAULT;
  const ty = y + Math.floor((mo - 1 + n) / 12),
    tm = ((mo - 1 + n) % 12) + 1;
  const last = new Date(Date.UTC(ty, tm, 0)).getUTCDate(); // 그달 마지막 날
  return ty + '-' + z(tm) + '-' + z(Math.min(d, last));
}
