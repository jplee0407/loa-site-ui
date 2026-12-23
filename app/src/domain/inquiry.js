// 문의 구분 규칙 (FR-19, FR-20, 2026-12-23) — 화면·서비스·메일이 같이 씀. 운영 서버도 같은 규칙. 시험 값: rules/inquiry.json
import { INQUIRY_BAND } from './pricing';

/** @typedef {'SALE'|'BULK'|'UPGRADE'|'ETC'} InquiryKind */
/** 문의 구분: nm = 화면 이름, mail = 메일 제목에 쓰는 이름, desc = 고를 때 보이는 설명
 * @type {Record<InquiryKind, {nm: string, mail: string, desc: string}>} */
export const INQ_KINDS = {
  SALE: { nm: '판매문의', mail: '판매문의', desc: '이 물질의 참조권을 구매하려는 경우' },
  BULK: {
    nm: '1,000톤 이상',
    mail: '1,000톤 이상 문의',
    desc: '1,000톤 이상으로 등록하려는데 금액이 표시되지 않는 경우'
  },
  UPGRADE: {
    nm: '등록톤수 상향',
    mail: '등록톤수 상향 문의',
    desc: '톤수를 올리는 변경등록에 대해 상담이 필요한 경우'
  },
  ETC: { nm: '기타', mail: '기타 문의', desc: '그 밖의 문의 (내용을 입력해 주세요)' }
};
export const INQ_CONTENT_MAX = 1000;
export const INQ_BUYFROM_MAX = 100;

/** 구분 이름. 구분이 없던 예전 문의는 판매문의
 * @param {string | null | undefined} k @returns {string} */
export const inqKindNm = k => (INQ_KINDS[/** @type {InquiryKind} */ (k)] || INQ_KINDS.SALE).nm;

/** 이 물질에서 고를 수 있는 문의 구분 (판매문의는 비판매물질, 1,000톤 이상은 그 구간까지 파는 판매물질)
 * @param {{sale: boolean, maxBand: number}} a @returns {InquiryKind[]} */
export function inquiryKinds({ sale, maxBand }) {
  if (!sale) return ['SALE', 'UPGRADE', 'ETC'];
  return maxBand >= INQUIRY_BAND ? ['BULK', 'UPGRADE', 'ETC'] : ['UPGRADE', 'ETC'];
}

/** 처음에 선택해 둘 구분
 * @param {{sale: boolean, maxBand: number, band: number}} a @returns {InquiryKind} */
export function defaultInquiryKind({ sale, maxBand, band }) {
  if (!sale) return 'SALE';
  return band >= INQUIRY_BAND && maxBand >= INQUIRY_BAND ? 'BULK' : 'ETC';
}

/** 입력 검사: 문제가 있으면 안내 문구, 없으면 null
 * @param {{kind: string, sale: boolean, maxBand: number, band: number, fromBand?: number | null, buyFrom?: string, content?: string}} a
 * @returns {string | null} */
export function checkInquiry({ kind, sale, maxBand, band, fromBand = null, buyFrom = '', content = '' }) {
  if (!inquiryKinds({ sale, maxBand }).some(k => k === kind)) return '문의 구분을 선택해 주세요.';
  if (!Number.isInteger(band) || band < 0 || band > maxBand) return '등록 톤수를 선택해 주세요.';
  if (kind === 'BULK' && band < INQUIRY_BAND) return '1,000톤 이상 문의는 등록 톤수를 1,000톤 이상으로 선택해 주세요.';
  if (kind === 'UPGRADE') {
    if (fromBand == null || !Number.isInteger(fromBand) || fromBand < 0) return '기존 등록 톤수를 선택해 주세요.';
    if (fromBand >= band) return '올릴 등록 톤수는 기존 등록 톤수보다 커야 합니다.';
  }
  if (kind === 'ETC' && !content.trim()) return '문의 내용을 입력해 주세요.';
  if (content.trim().length > INQ_CONTENT_MAX) return '문의 내용은 1,000자 이내로 입력해 주세요.';
  if (buyFrom.trim().length > INQ_BUYFROM_MAX) return '구매한 회사는 100자 이내로 입력해 주세요.';
  return null;
}
