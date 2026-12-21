// 사업자등록번호 확인 (FR-09, 2026-12-22) — 운영 서버도 같은 규칙. 시험 값: rules/bizno.json
// 모양 000-00-00000 + 마지막 자리 = 확인 숫자(국세청 규칙): 앞 9자리에 1,3,7,1,3,7,1,3,5 를 곱해 더하고,
// 9번째 자리 × 5 의 십의 자리를 더한 합 → (10 - 합 % 10) % 10 이 마지막 자리와 같아야 한다
// 휴업·폐업 여부(국세청 상태 조회)는 가입을 막지 않고 운영 서버에서 관리자만 본다 (요구사항 FR-09)
const W = [1, 3, 7, 1, 3, 7, 1, 3, 5];
/** @param {string | null | undefined} s 사업자등록번호 @returns {'ok' | 'format' | 'digit'} 'format' = 모양이 다름, 'digit' = 확인 숫자가 맞지 않음 */
export function bizNoCheck(s) {
  const t = String(s || '').trim();
  if (!/^\d{3}-\d{2}-\d{5}$/.test(t)) return 'format';
  const d = t.replace(/-/g, '').split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += d[i] * W[i];
  sum += Math.floor((d[8] * 5) / 10);
  return (10 - (sum % 10)) % 10 === d[9] ? 'ok' : 'digit';
}
export const BIZNO_MSG = {
  format: '사업자등록번호를 000-00-00000 형식으로 입력해 주세요.',
  digit: '사업자등록번호가 올바르지 않습니다. 사업자등록증의 번호를 다시 확인해 주세요.'
};
/** 입력 중인 글자를 000-00-00000 모양으로 (숫자만 남겨 10자리까지, 붙여넣기·띄어쓰기·하이픈 없이 넣어도 됨)
 * @param {string | null | undefined} s @returns {string} */
export function formatBizNo(s) {
  const d = String(s || '')
    .replace(/\D/g, '')
    .slice(0, 10);
  return d.length <= 3
    ? d
    : d.length <= 5
      ? d.slice(0, 3) + '-' + d.slice(3)
      : d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
}
/** 앞 9자리로 확인 숫자를 붙인 사업자등록번호 (테스트 버전 [시험용 번호 넣기]용)
 * @param {string} nine 숫자 9자리 @returns {string} */
export function bizNoWithCheck(nine) {
  const d = String(nine).replace(/\D/g, '').slice(0, 9).padStart(9, '0').split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += d[i] * W[i];
  sum += Math.floor((d[8] * 5) / 10);
  return formatBizNo(d.join('') + ((10 - (sum % 10)) % 10));
}
