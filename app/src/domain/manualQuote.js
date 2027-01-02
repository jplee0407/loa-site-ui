// 견적·신청서 수기발급 규칙 (FR-91, SCR-A-18). 운영 서버의 manual 폴더도 같은 규칙
import { hazardText, simpleText } from './order';
import { bizNoCheck, BIZNO_MSG } from './bizno';
import { byFound } from './search';
import { localYmd } from './format';

/** 기업 구분. 정부수입인지는 대기업과 중견기업이 같다 */
export const MANUAL_SIZES = /** @type {const} */ ([
  ['LARGE', '대기업'],
  ['MIDSIZE', '중견기업'],
  ['MEDIUM', '중기업'],
  ['SMALL', '소기업']
]);
/** @param {string} size @returns {string} */
export const manualSizeNm = size => (MANUAL_SIZES.find(s => s[0] === size) || ['', ''])[1];
/** 정부수입인지 금액표의 기업 구분 @param {string} size @returns {string} */
export const feeSizeOf = size => (size === 'MIDSIZE' ? 'LARGE' : size);

/** 회사 정보 칸: [이름, 화면 이름, 필수, 신청서에도 적히는지] */
export const COMPANY_FIELDS = /** @type {const} */ ([
  ['company', '업체명', true, true],
  ['ceo', '대표이사', true, true],
  ['bizno', '사업자등록번호', true, false],
  ['addr', '주소', true, true],
  ['name', '담당자', true, false],
  ['phone', '연락처', false, false],
  ['email', '이메일', false, false]
]);

const EMAIL = /^[A-Za-z0-9._%+'-]+@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

/** 회사 정보에서 고칠 것. 없으면 빈 글자
 * @param {Record<string, string>} c @returns {string} */
export function companyError(c) {
  const text = k => String(c[k] ?? '').trim();
  if (!manualSizeNm(c.size)) return '기업 구분을 선택해 주세요.';
  if (COMPANY_FIELDS.some(f => f[2] && !text(f[0])))
    return '회사 정보(업체명·대표이사·사업자등록번호·주소·담당자)를 모두 입력해 주세요.';
  if (COMPANY_FIELDS.some(f => text(f[0]).length > 200)) return '회사 정보는 칸마다 200자 이내로 입력해 주세요.';
  const bizno = bizNoCheck(text('bizno'));
  if (bizno !== 'ok') return BIZNO_MSG[bizno];
  return text('email') && !EMAIL.test(text('email')) ? '이메일 주소를 정확히 입력해 주세요.' : '';
}

/** 견적서를 부마다 나눈다: 통합이거나 물질이 하나면 한 부, 물질별이면 물질마다 한 부(번호 뒤에 -순번)
 * @param {{no: string, kind: string, items: any[]}} snapshot @returns {any[]} */
export function quoteParts(snapshot) {
  if (snapshot.kind === '통합' || snapshot.items.length < 2) return [snapshot];
  return snapshot.items.map((item, i) => ({
    ...snapshot,
    items: [item],
    no: snapshot.no && snapshot.no + '-' + (i + 1)
  }));
}

/** 이력에서 조건에 맞는 줄을 찾은 순서대로 (테스트 사이트. 서버는 SQL로 같은 일을 한다)
 * @param {any[]} rows @param {{q: string, from: string, to: string}} query
 * @param {(row: any) => string} dateOf @param {(row: any) => string[]} wordsOf 찾을 수 있는 글자들 */
export function findHistory(rows, { q, from, to }, dateOf, wordsOf) {
  const inPeriod = row => {
    const day = dateOf(row).slice(0, 10);
    return (!from || day >= from) && (!to || day <= to);
  };
  return byFound(rows.filter(inPeriod), q, wordsOf);
}

/** 처음 보여 줄 조회 기간: 오늘까지 N개월 @param {number} months @param {Date} [today] */
export function recentMonths(months, today = new Date()) {
  const start = new Date(today);
  start.setMonth(start.getMonth() - months);
  return { from: localYmd(start), to: localYmd(today) };
}

const yn = flag => (flag ? 'Y' : 'N');
/** 견적서를 발급한 때의 발암 여부와 간소화 여부. 예전 견적서에는 비발암 값이 없어 발암 여부만으로 정한다
 * @param {{carc?: boolean, noncarc?: boolean, simple?: boolean}} product 견적서에 저장한 물질 */
export const quotedTraits = ({ carc, noncarc, simple }) => ({
  hazard: hazardText({ carc_yn: yn(carc), noncarc_yn: noncarc == null ? undefined : yn(noncarc) }),
  simple: simpleText({ simple_yn: yn(simple) })
});
