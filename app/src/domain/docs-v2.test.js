// 신청서 환경공단 비고 (FR-67, 2026-12-23)
import { withKeco } from './docs-v2';
describe('환경공단 직접 구매 비고', () => {
  it('3번 자리에 넣고 뒤 번호를 민다', () => {
    const r = withKeco(['1. 가', '2. 나', '3. 다', '* 다의 단서']);
    expect(r.map(t => t.slice(0, 4))).toEqual(['1. 가', '2. 나', '3. ‘', '* 단,', '4. 다', '* 다의']);
  });
  it('항목이 적으면 끝에, 이미 있으면 그대로', () => {
    expect(withKeco(['1. 가'])[1]).toMatch(/^2\. ‘시험자료/);
    expect(withKeco(['3. 한국환경공단 안내'])).toEqual(['3. 한국환경공단 안내']);
  });
});
