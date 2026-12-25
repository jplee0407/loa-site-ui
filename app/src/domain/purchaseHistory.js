// 구매건 상세의 이력 (SCR-M-07): 최근 일이 위로. 화면에는 분까지만 보이지만 순서는 실제 시각으로 정한다
import { ymdhm } from './format';

const MINUTE = 60000;

/**
 * @typedef {{ reg_dt: string, cancel_yn: string, cancel_dt?: string | null, file: { file_nm: string } }} Upload
 * @typedef {{ reg_dt: string, status_cd: string, cancel_dt?: string | null,
 *   docs: { issue_dt: string, doc_no: string }[], uploads: Upload[] }} Purchase
 */

/**
 * 날인본을 올린 뒤 취소하면 업로드에도 취소 시각이 남는다. 올리기 전에 취소했을 때만 true
 * @param {Purchase} app
 */
function canceledBeforeUpload({ status_cd, cancel_dt, uploads }) {
  if (status_cd !== 'CANCELED' || !cancel_dt) return false;
  const near = u => u.cancel_dt && Math.abs(Date.parse(u.cancel_dt) - Date.parse(cancel_dt)) < MINUTE;
  return !uploads.some(near);
}

/**
 * @param {Purchase} app
 * @returns {string[]} '일시 내용' 줄
 */
export function purchaseHistory(app) {
  const events = [{ at: app.reg_dt, text: '참조권 구매신청서 저장' }];
  app.docs.forEach(d => events.push({ at: d.issue_dt, text: `참조권 구매신청서 PDF 발급 (${d.doc_no})` }));
  app.uploads.forEach(u => {
    events.push({ at: u.reg_dt, text: `날인본 업로드 (${u.file.file_nm}) · K-REACH 대표 메일로 알림` });
    if (u.cancel_yn === 'Y') events.push({ at: u.cancel_dt || '', text: '구매자 취소 · 취소 메일 발송' });
  });
  if (canceledBeforeUpload(app)) events.push({ at: app.cancel_dt || '', text: '구매자 취소 (날인본 업로드 전)' });
  // 뒤집은 뒤 정렬하므로 시각까지 같으면 나중에 넣은 일이 위로 온다
  return events
    .reverse()
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .map(e => ymdhm(e.at) + ' ' + e.text);
}
