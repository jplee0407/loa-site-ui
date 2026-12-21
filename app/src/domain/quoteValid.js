// 견적유효기간 (FR-24, FR-64, CFG-02, 2026-12-21) — 운영 서버도 같은 규칙. 시험 값: rules/quote-valid.json
// 관리자 설정: '발급일로부터 N개월' (1~12, 기본 1) → tb_quote_setting.valid_period 에 'N개월'로 저장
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

/** 견적유효기간 마지막 날 'YYYY-MM-DD'
 * @param {string} issueDt 발급일(시각) 'YYYY-MM-DD…'
 * @param {string | null | undefined} text 설정 글자 ('N개월' 등)
 * @returns {string} */
export function quoteValidUntil(issueDt, text) {
  const [y, mo, d] = String(issueDt).slice(0, 10).split('-').map(Number),
    t = String(text || '');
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
