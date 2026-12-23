import { describe, it, expect } from 'vitest';
import { quoteValidUntil } from './docs';
describe('견적 유효기간 (FR-17, FR-24)', () => {
  it('견적유효기간: 1개월·30일·2주, 못 읽으면 1개월', () => {
    expect(quoteValidUntil('2026-12-19T10:00:00', '1개월')).toBe('2027-01-19');
    expect(quoteValidUntil('2026-12-19T10:00:00', '30일')).toBe('2027-01-18');
    expect(quoteValidUntil('2026-12-19T10:00:00', '2주')).toBe('2027-01-02');
    expect(quoteValidUntil('2026-12-19T10:00:00', '협의')).toBe('2027-01-19');
  });
});
