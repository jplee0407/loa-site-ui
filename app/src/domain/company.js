// 회사 정보 규칙 (FR-10, FR-46, FR-88): 사업자등록번호마다 회사 정보는 하나. 화면·서비스가 같이 씀
import { SIZE_NM } from './format';

/** 회사 정보 항목과 화면 이름
 * @type {Record<string, string>} */
export const COMPANY_LABEL = {
  company_nm: '업체명',
  ceo_nm: '대표자',
  company_size_cd: '기업 구분',
  zip_cd: '우편번호',
  addr1: '주소1',
  addr2: '주소2',
  company_tel_no: '회사 대표전화',
  homepage_url: '회사 홈페이지'
};
export const COMPANY_KEYS = Object.keys(COMPANY_LABEL);
/** 비워 둘 수 없는 항목 */
export const COMPANY_REQUIRED = ['company_nm', 'ceo_nm', 'company_size_cd', 'zip_cd', 'addr1'];

const text = v => String(v ?? '').trim();

/** 처음 보여 준 값(base)과 달라진 항목만. 고친 칸만 저장해야 그 사이 다른 사람이 고친 칸을 덮어쓰지 않는다
 * @param {Record<string, any>} form @param {Record<string, any>} base @param {string[]} [keys]
 * @returns {Record<string, string>} */
export function changedFields(form, base, keys = COMPANY_KEYS) {
  return Object.fromEntries(keys.filter(k => text(form[k]) !== text(base[k])).map(k => [k, text(form[k])]));
}

/** 바뀐 항목의 전후 (감사로그)
 * @param {Record<string, any>} before @param {Record<string, any>} fields
 * @returns {{label: string, before: string, after: string}[]} */
export function companyDiff(before, fields) {
  const show = (k, v) => (k === 'company_size_cd' ? SIZE_NM[text(v)] || text(v) : text(v)) || '없음';
  return Object.keys(
    changedFields(
      fields,
      before,
      COMPANY_KEYS.filter(k => k in fields)
    )
  ).map(k => ({
    label: COMPANY_LABEL[k],
    before: show(k, before[k]),
    after: show(k, fields[k])
  }));
}

/** 감사로그에 남기는 글자: 한 줄에 한 항목
 * @param {{label: string, before: string, after: string}[]} diff @returns {string} */
export const diffText = diff => diff.map(d => `${d.label}: ${d.before} → ${d.after}`).join('\n');

/** 이름 가리기: 로그인 전 화면에 보이므로 일부만 (홍길동 → 홍*동)
 * @param {string | null | undefined} name @returns {string} */
export function maskName(name) {
  const c = [...text(name)];
  if (c.length < 2) return c.length ? '*' : '';
  return c.length === 2 ? c[0] + '*' : c[0] + '*'.repeat(c.length - 2) + c[c.length - 1];
}
