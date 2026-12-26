// 비밀번호 규칙 (FR-54, KISA 권고): 영문·숫자·특수문자 3종류 모두, 8~20자, 공백 없음, 아이디 포함 금지
const PW_SPECIAL = /[!-/:-@[-`{-~]/; // 키보드 특수문자 (ASCII 구두점)
export function pwRules(pw, id) {
  return {
    len: pw.length >= 8 && pw.length <= 20,
    alpha: /[A-Za-z]/.test(pw),
    digit: /\d/.test(pw),
    special: PW_SPECIAL.test(pw),
    space: !/\s/.test(pw),
    noid: !!pw && (!id || !pw.toLowerCase().includes(String(id).toLowerCase()))
  };
}
export const pwOk = (pw, id) => Object.values(pwRules(String(pw || ''), id)).every(Boolean);
