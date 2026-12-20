export const BANDS = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
export const SIZE_NM = { SMALL: '중소기업(소기업)', MEDIUM: '중소기업(중기업)', LARGE: '대기업(중견기업)' };
export function num(n) { return n == null || n === '' ? '-' : Number(n).toLocaleString('ko-KR'); }
export function money(v, cur) { if (v == null) return '-'; return cur === 'EUR' ? '€' + num(v) : cur === 'USD' ? '$' + num(v) : num(v) + '원'; }
export function ymd(dt) { return dt ? String(dt).slice(0, 10) : ''; }
export function ymdhm(dt) { return dt ? String(dt).slice(0, 16).replace('T', ' ') : ''; }
export function korDate(dt) { const t = ymd(dt).split('-'); return t[0] + '년 ' + t[1] + '월 ' + t[2] + '일'; }
// HTML 특수문자 바꾸기 (v-html 에 사용자 입력을 넣을 때 반드시 거친다 — XSS 방지)
export const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 내려받는 문서 파일 이름: 문서_물질명(30자까지)_CAS_번호.pdf (FR-17·FR-25, 견적서·신청서, 구매자·관리자 공통). 파일 이름에 못 쓰는 글자는 _로
export function docFileName(kind, m, no) { const c = v => String(v == null ? '' : v).replace(/[\\/:*?"<>|\r\n\t]+/g, '_').trim(); const nm = c(m && m.name); return [kind, nm.length > 30 ? nm.slice(0, 30).trim() + '…' : nm, c(m && m.cas), c(no)].filter(Boolean).join('_') + '.pdf'; } // 물질명은 30자까지
// 견적서의 첫 물질 (통합 견적서는 담은 순서의 맨 처음 물질)
export function quoteFirst(snap) { const id = snap.items && snap.items[0] && snap.items[0].mid; return (snap.products || []).find(p => p.id === id) || (snap.products || [])[0] || {}; }
// 물질명 짧게: 선택 목록·알림처럼 화면 … 처리를 못 쓰는 곳 (2026-12-20, 한 줄 표시)
export const short = (t, n = 30) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n).trim() + '…' : t; };
