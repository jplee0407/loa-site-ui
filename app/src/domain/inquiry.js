// 문의 입력 규칙 (FR-19, FR-20) — 화면·서비스가 같이 씀. 운영 서버도 같은 규칙. 시험 값: rules/inquiry.json
export const INQ_CONTENT_MAX = 1000;

/** 입력 검사: 문제가 있으면 안내 문구, 없으면 null. fromBand 는 톤수 상향에서 문의할 때만
 * @param {{sale: boolean, maxBand: number, band: number, fromBand?: number | null, content?: string}} a
 * @returns {string | null} */
export function checkInquiry({ sale, maxBand, band, fromBand = null, content = '' }) {
  if (![0, 1, 2, 3].includes(band) || (!sale && band > maxBand)) return '등록 톤수를 선택해 주세요.';
  if (fromBand != null && (![0, 1, 2, 3].includes(fromBand) || fromBand >= band))
    return '올릴 등록 톤수는 기존 등록 톤수보다 커야 합니다.';
  if (content.trim().length > INQ_CONTENT_MAX) return '문의 내용은 1,000자 이내로 입력해 주세요.';
  return null;
}
