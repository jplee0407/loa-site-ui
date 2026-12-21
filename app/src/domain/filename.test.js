import { describe, it, expect } from 'vitest';
import { docFileName, quoteFirst, docCompany } from './format';
describe('내려받는 문서 파일 이름 (FR-17·FR-25, 12-20: 회사명)', () => {
  it('문서_회사명_CAS_번호.pdf, 못 쓰는 글자는 _', () => {
    expect(docFileName('견적서', { co: '예시화학(주)', cas: '7440-02-0' }, 'Q-20261220-001')).toBe(
      '견적서_예시화학(주)_7440-02-0_Q-20261220-001.pdf'
    );
    expect(docFileName('견적서', { co: 'A/B:C', cas: '1-1-1' }, 'Q-1')).toBe('견적서_A_B_C_1-1-1_Q-1.pdf');
  });
  it('회사명은 30자까지 + …', () => {
    const f = docFileName('참조권 구매신청서', { co: '가'.repeat(45), cas: '108-88-3' }, 'A-20261220-001-v1');
    expect(f).toBe('참조권 구매신청서_' + '가'.repeat(30) + '…_108-88-3_A-20261220-001-v1.pdf');
  });
  it('회사명: 신청서는 입력한 업체명, 견적서는 공급받는자(회원 회사)', () => {
    expect(docCompany({ st: { b: { co: '신청업체' } }, ME: { company: '회원회사' } })).toBe('신청업체');
    expect(docCompany({ ME: { company: '회원회사' } })).toBe('회원회사');
  });
  it('통합 견적서 CAS는 담은 순서의 첫 물질', () => {
    expect(
      quoteFirst({
        items: [{ mid: 2 }, { mid: 1 }],
        products: [
          { id: 1, cas: 'a' },
          { id: 2, cas: 'b' }
        ]
      }).cas
    ).toBe('b');
  });
});
