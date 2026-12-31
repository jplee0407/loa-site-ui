// 긴 물질명 줄이기: 신청서를 뺀 메일 본문과 감사로그 화면 (FR-17, 2027-01-01)
import { expect, test } from 'vitest';
import { casName, shortTarget } from './format';

const LONG = '포름알데히드'.repeat(14);
const CUT = LONG.slice(0, 30) + '…';

test('메일 본문의 물질은 긴 이름을 줄이고 CAS 번호를 붙인다', () => {
  expect(casName({ name_ko: LONG, cas_no: '50-00-0' })).toBe(CUT + ' (CAS 50-00-0)');
  expect(casName({ name_ko: '니켈', cas_no: '7440-02-0' })).toBe('니켈 (CAS 7440-02-0)');
});
test('감사로그는 물질명만 줄이고 무엇을 바꿨는지는 남긴다', () => {
  expect(shortTarget(`상품 ${LONG} (가격)`)).toBe(`상품 ${CUT} (가격)`);
  expect(shortTarget(`상품 ${LONG} (CAS 50-00-0) (가격)`)).toBe(`상품 ${CUT} (CAS 50-00-0) (가격)`);
  expect(shortTarget(`상품 ${LONG} 실무 담당자 김담당 → 이담당`)).toBe(`상품 ${CUT} 실무 담당자 김담당 → 이담당`);
});
test('물질명이 짧거나 상품이 아닌 기록은 그대로', () => {
  for (const target of ['상품 니켈 (가격)', '상품 12 STOPPED', '메뉴 접근', ''])
    expect(shortTarget(target)).toBe(target);
});
