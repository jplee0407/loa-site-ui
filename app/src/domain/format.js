export const BANDS = ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상'];
export const SIZE_NM = { SMALL: '중소기업(소기업)', MEDIUM: '중소기업(중기업)', LARGE: '대기업(중견기업)' };
export function num(n) { return n == null || n === '' ? '-' : Number(n).toLocaleString('ko-KR'); }
export function money(v, cur) { if (v == null) return '-'; return cur === 'EUR' ? '€' + num(v) : cur === 'USD' ? '$' + num(v) : num(v) + '원'; }
export function ymd(dt) { return dt ? String(dt).slice(0, 10) : ''; }
export function ymdhm(dt) { return dt ? String(dt).slice(0, 16).replace('T', ' ') : ''; }
export function korDate(dt) { const t = ymd(dt).split('-'); return t[0] + '년 ' + t[1] + '월 ' + t[2] + '일'; }
// HTML 특수문자 바꾸기 (v-html 에 사용자 입력을 넣을 때 반드시 거친다 — XSS 방지)
export const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
