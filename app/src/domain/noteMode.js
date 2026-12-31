// 물질별 문구를 고르는 방법: 견적서 비고와 신청서 [별지 2] 비고가 함께 쓴다 (FR-63, FR-85)
export const NOTE_MODES = /** @type {const} */ ([
  ['inh', '공통 따름'],
  ['cus', '직접 입력'],
  ['hide', '표시 안 함']
]);
/** 견적서 비고: 같은 값이지만 공통 비고에 이 물질의 문구를 더한다 (FR-85, 12-31) */
export const QUOTE_NOTE_MODES = /** @type {const} */ ([
  ['inh', '공통 + 개별'],
  ['cus', '직접 입력만'],
  ['hide', '표시 안 함']
]);
/** 화면의 값 → 저장하는 값 @type {Record<string, string>} */
export const NOTE_MODE_CD = { inh: 'INHERIT', cus: 'CUSTOM', hide: 'HIDE' };
/** 저장한 값 → 화면의 값 @type {Record<string, string>} */
export const NOTE_MODE_OF = { INHERIT: 'inh', CUSTOM: 'cus', HIDE: 'hide' };

/** 상품의 견적서 비고를 고치는 화면의 값으로. 방식을 고르기 전(12-31)에 저장한 상품은 공통 비고에 물질별 문구를 더한 것으로 본다
 * @param {any} product @returns {{quote_note: string, quote_note_mode: string, quote_note_chg: string, quote_note_chg_mode: string}} */
export function quoteNotesOf(product) {
  const change = product.note_same_yn === 'Y' ? product.quote_note : product.quote_note_chg;
  return {
    quote_note: String(product.quote_note || '').trim(),
    quote_note_mode: NOTE_MODE_OF[product.quote_note_mode_cd || 'INHERIT'],
    quote_note_chg: String(change || '').trim(),
    quote_note_chg_mode: NOTE_MODE_OF[product.quote_note_chg_mode_cd || 'INHERIT']
  };
}
