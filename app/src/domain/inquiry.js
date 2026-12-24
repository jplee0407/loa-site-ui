// 문의 구분 규칙 (FR-19, FR-20) — 화면·서비스·메일이 같이 씀. 운영 서버도 같은 규칙. 시험 값: rules/inquiry.json
// 구분은 고객이 고르지 않고 자동으로 정한다(12-24). UPGRADE·ETC 는 예전에 받은 문의를 보여 줄 때만 쓴다
import { INQUIRY_BAND } from './pricing';

/** @typedef {'SALE'|'BULK'|'UPGRADE'|'ETC'} InquiryKind */
/** 문의 구분: nm = 화면 이름, mail = 메일 제목에 쓰는 이름
 * @type {Record<InquiryKind, {nm: string, mail: string}>} */
export const INQ_KINDS = {
  SALE: { nm: '판매문의', mail: '판매문의' },
  BULK: { nm: '1,000톤 이상', mail: '1,000톤 이상 문의' },
  UPGRADE: { nm: '등록톤수 상향', mail: '등록톤수 상향 문의' },
  ETC: { nm: '기타', mail: '기타 문의' }
};
export const INQ_CONTENT_MAX = 1000;

/** 구분 이름. 구분이 없던 예전 문의는 판매문의
 * @param {string | null | undefined} k @returns {string} */
export const inqKindNm = k => (INQ_KINDS[/** @type {InquiryKind} */ (k)] || INQ_KINDS.SALE).nm;

/** 자동으로 정하는 문의 구분: 판매물질의 1,000톤 이상만 '1,000톤 이상', 나머지는 판매문의
 * @param {{sale: boolean, band: number}} a @returns {'SALE'|'BULK'} */
export const inquiryKind = ({ sale, band }) => (sale && band >= INQUIRY_BAND ? 'BULK' : 'SALE');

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
