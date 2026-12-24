// 고친 칸만 저장·이름 가리기 (FR-10, FR-88)
import { describe, it, expect } from 'vitest';
import { changedFields, maskName } from './company';
describe('회사 정보 규칙', () => {
  it('처음 값과 달라진 칸만', () => {
    const base = { company_nm: '가', ceo_nm: '김', addr2: null };
    expect(changedFields({ company_nm: '가 ', ceo_nm: '박', addr2: '' }, base)).toEqual({ ceo_nm: '박' });
  });
  it('이름 일부 가리기', () => {
    expect(['홍길동', '이수', '남궁민수', '김', ''].map(maskName)).toEqual(['홍*동', '이*', '남**수', '*', '']);
  });
});
