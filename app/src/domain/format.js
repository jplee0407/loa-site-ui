// 날짜 글자 (이 컴퓨터 시각 기준, 운영은 서버 시각 = 한국 시간). 여러 곳에 따로 있던 같은 코드를 모음 (12-21)
/** @param {number} x @returns {string} 두 자리 (5 → '05') */
export const pad2 = x => ('0' + x).slice(-2);
/** @param {Date} d @returns {string} 'YYYY-MM-DD' */
export const localYmd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/** @param {Date} d @returns {string} 'YYYY-MM-DDTHH:mm:ss' (DB 에 넣는 일시 모양) */
export const localDt = d => `${localYmd(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
export const BANDS = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
// 구매요청 상태 이름 (FR-33): 관리자 화면·엑셀은 '날인본 대기', 구매자 화면은 '업로드 대기'(구매자에게 익숙한 말)
export const REQ_ST_NM = { UPLOAD_WAIT: '날인본 대기', RECEIVED: '접수완료', CANCELED: '취소' };
export const BUY_ST_NM = { ...REQ_ST_NM, UPLOAD_WAIT: '업로드 대기' };
/** 구매자 화면 상태 표시 색 @param {string} s 상태 코드 */
export const buyStCls = s => (s === 'CANCELED' ? 'no' : s === 'RECEIVED' ? 'ok' : 'blue');
export const SIZE_NM = { SMALL: '중소기업(소기업)', MEDIUM: '중소기업(중기업)', LARGE: '대기업(중견기업)' };
/** 부가세 10%를 더한 금액 (FR-82) */
export const withVat = krw => krw + Math.round(krw * 0.1);
export function num(n) {
  return n == null || n === '' ? '-' : Number(n).toLocaleString('ko-KR');
}
export function money(v, cur) {
  if (v == null) return '-';
  return cur === 'EUR' ? '€' + num(v) : cur === 'USD' ? '$' + num(v) : num(v) + '원';
}
export function ymd(dt) {
  return dt ? String(dt).slice(0, 10) : '';
}
export function ymdhm(dt) {
  return dt ? String(dt).slice(0, 16).replace('T', ' ') : '';
}
export function korDate(dt) {
  const t = ymd(dt).split('-');
  return t[0] + '년 ' + t[1] + '월 ' + t[2] + '일';
}
// HTML 특수문자 바꾸기 (v-html 에 사용자 입력을 넣을 때 반드시 거친다 — XSS 방지)
export const escHtml = s =>
  String(s == null ? '' : s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
// 내려받는 문서 파일 이름: 문서_물질명(30자까지)_CAS_번호.pdf (FR-17·FR-25, 견적서·신청서, 구매자·관리자 공통). 파일 이름에 못 쓰는 글자는 _로
// 내려받는 PDF 파일 이름: 문서_회사명_CAS_번호.pdf (2026-12-20: 물질명 대신 구매 회사명, 30자까지)
export function docFileName(kind, d, no) {
  const c = v =>
    String(v == null ? '' : v)
      .replace(/[\\/:*?"<>|\r\n\t]+/g, '_')
      .trim();
  const co = c(d && d.co);
  return (
    [kind, co.length > 30 ? co.slice(0, 30).trim() + '…' : co, c(d && d.cas), c(no)].filter(Boolean).join('_') + '.pdf'
  );
}
// 문서에 적힌 구매 회사명: 신청서는 신청서에 입력한 업체명, 견적서는 공급받는자(회원 회사)
export const docCompany = snap =>
  (snap && snap.st && snap.st.b && snap.st.b.co) || (snap && snap.ME && snap.ME.company) || '';
// 견적서의 첫 물질 (통합 견적서는 담은 순서의 맨 처음 물질)
export function quoteFirst(snap) {
  const id = snap.items && snap.items[0] && snap.items[0].mid;
  return (snap.products || []).find(p => p.id === id) || (snap.products || [])[0] || {};
}
// 물질명 짧게: 선택 목록·알림처럼 화면 … 처리를 못 쓰는 곳 (2026-12-20, 한 줄 표시)
export const short = (t, n = 30) => {
  t = String(t ?? '');
  return t.length > n ? t.slice(0, n).trim() + '…' : t;
};
/** 메일 본문의 물질: 긴 이름은 줄이고 CAS 번호로 구분한다 @param {{name_ko: string, cas_no: string}} p */
export const casName = p => short(p.name_ko) + ' (CAS ' + p.cas_no + ')';
/** 감사로그의 '상품 물질명 …'에서 물질명만 줄인다. 뒤의 무엇을 바꿨는지는 남긴다 @param {string} target */
export const shortTarget = target =>
  String(target || '').replace(
    /^상품 (.+?)((?: \(CAS [^()]*\))?(?: \([^()]*\)| 실무 담당자 .*))$/s,
    (_, name, what) => '상품 ' + short(name) + what
  );
