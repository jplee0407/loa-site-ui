import { expect, test } from 'vitest';
import { companyError, feeSizeOf, findHistory, quoteParts, quotedTraits } from './manualQuote';

const company = {
  size: 'MIDSIZE',
  company: '수기화학(주)',
  ceo: '홍길동',
  bizno: '119-81-34254',
  addr: '서울시 시험구 1',
  name: '김수기',
  phone: '',
  email: ''
};

test('회사 정보: 필수 칸, 사업자등록번호, 이메일을 확인한다', () => {
  expect(companyError(company)).toBe('');
  expect(companyError({ ...company, size: '' })).toContain('기업 구분');
  expect(companyError({ ...company, name: ' ' })).toContain('모두 입력');
  expect(companyError({ ...company, bizno: '119-81-34255' })).not.toBe('');
  expect(companyError({ ...company, email: 'a@b' })).toContain('이메일');
  expect(companyError({ ...company, addr: '가'.repeat(201) })).toContain('200자');
});

test('정부수입인지는 중견기업도 대기업 금액이다', () => {
  expect(feeSizeOf('MIDSIZE')).toBe('LARGE');
  expect(feeSizeOf('SMALL')).toBe('SMALL');
});

test('물질별 견적서는 물질마다 한 부로 나누고 번호 뒤에 순번을 붙인다', () => {
  const both = { no: 'M-20261229-001', kind: '물질별', items: [{ mid: 1 }, { mid: 2 }] };
  expect(quoteParts(both).map(p => [p.no, p.items])).toEqual([
    ['M-20261229-001-1', [{ mid: 1 }]],
    ['M-20261229-001-2', [{ mid: 2 }]]
  ]);
  expect(quoteParts({ ...both, kind: '통합' })).toHaveLength(1);
  expect(quoteParts({ ...both, items: [{ mid: 1 }] })[0].no).toBe('M-20261229-001');
  expect(quoteParts({ ...both, no: '' })[1].no).toBe('');
});

test('이력 찾기: 기간은 양쪽 날을 포함하고 일부 글자로 찾는다', () => {
  const found = (words, day, q) =>
    findHistory(
      [{ words, day }],
      q,
      r => r.day,
      r => r.words
    ).length > 0;
  const query = { q: '', from: '2026-12-01', to: '2026-12-29' };
  expect(found(['니켈'], '2026-12-29T23:59:00', query)).toBe(true);
  expect(found(['니켈'], '2026-12-30T00:00:00', query)).toBe(false);
  expect(found(['수기화학', 'M-1'], '2026-12-05', { ...query, q: 'm-1' })).toBe(true);
  expect(found(['수기화학'], '2026-12-05', { ...query, q: '톨루엔' })).toBe(false);
});

test.each([
  [{ carc: false, noncarc: true, simple: false }, '비발암', '비대상'],
  [{ carc: true, noncarc: false, simple: true }, '발암', '대상'],
  [{ carc: true, noncarc: true, simple: false }, '비발암+발암', '비대상'],
  [{ carc: false, simple: false }, '비발암', '비대상'], // 비발암 값이 없는 예전 견적서
  [{ carc: true, simple: true }, '발암', '대상']
])('견적서를 발급한 때의 발암 여부와 간소화 여부 %j', (product, hazard, simple) =>
  expect(quotedTraits(product)).toEqual({ hazard, simple })
);
