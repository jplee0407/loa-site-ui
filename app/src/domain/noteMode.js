// 물질별 문구를 고르는 방법: 견적서 비고와 신청서 [별지 2] 비고가 함께 쓴다 (FR-63, FR-85)
export const NOTE_MODES = /** @type {const} */ ([
  ['inh', '공통 따름'],
  ['cus', '직접 입력'],
  ['hide', '표시 안 함']
]);
/** 화면의 값 → 저장하는 값 @type {Record<string, string>} */
export const NOTE_MODE_CD = { inh: 'INHERIT', cus: 'CUSTOM', hide: 'HIDE' };
/** 저장한 값 → 화면의 값 @type {Record<string, string>} */
export const NOTE_MODE_OF = { INHERIT: 'inh', CUSTOM: 'cus', HIDE: 'hide' };

/** 상품의 견적서 비고를 고치는 화면의 값으로. 방식을 고르기 전(12-31)에 저장한 상품은 공통 비고와 물질별 문구를 합쳐 직접 입력으로 보여 준다
 * @param {any} product @param {{notes: string, notes_chg: string}} common 공통 비고 @returns {{quote_note: string, quote_note_mode: string, quote_note_chg: string, quote_note_chg_mode: string}} */
export function quoteNotesOf(product, common) {
  const text = v => String(v || '').trim();
  const one = (modeCd, own, shared) => {
    if (modeCd) return [NOTE_MODE_OF[modeCd], own];
    return own ? ['cus', [text(shared), own].filter(Boolean).join('\n')] : ['inh', ''];
  };
  const change = product.note_same_yn === 'Y' ? product.quote_note : product.quote_note_chg;
  const [mode, note] = one(product.quote_note_mode_cd, text(product.quote_note), common.notes),
    [modeChg, noteChg] = one(product.quote_note_chg_mode_cd, text(change), common.notes_chg);
  return { quote_note: note, quote_note_mode: mode, quote_note_chg: noteChg, quote_note_chg_mode: modeChg };
}
