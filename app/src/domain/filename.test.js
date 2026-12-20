import { describe, it, expect } from 'vitest';
import { docFileName, quoteFirst } from './format';
describe('내려받는 문서 파일 이름 (FR-17·FR-25)', () => {
  it('문서_물질명_CAS_번호.pdf, 못 쓰는 글자는 _', () => {
    expect(docFileName('견적서', { name: '니켈', cas: '7440-02-0' }, 'Q-20261220-001')).toBe('견적서_니켈_7440-02-0_Q-20261220-001.pdf');
    expect(docFileName('견적서', { name: 'A/B:C', cas: '1-1-1' }, 'Q-1')).toBe('견적서_A_B_C_1-1-1_Q-1.pdf');
  });
  it('물질명은 30자까지 + …', () => {
    const f = docFileName('참조권 구매신청서', { name: '가'.repeat(45), cas: '108-88-3' }, 'A-20261220-001-v1');
    expect(f).toBe('참조권 구매신청서_' + '가'.repeat(30) + '…_108-88-3_A-20261220-001-v1.pdf');
  });
  it('통합 견적서는 담은 순서의 첫 물질', () => {
    expect(quoteFirst({ items: [{ mid: 2 }, { mid: 1 }], products: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }] }).name).toBe('b');
  });
});
