import { beforeEach, describe, expect, it } from 'vitest';
import { forgetChecks, rememberAdded, rememberChecks, rememberedChecks } from './cartChecks';

describe('견적 카트의 체크 기억 (FR-16)', () => {
  beforeEach(forgetChecks);

  it('카트를 열기 전에 이어서 담은 것은 모두 체크', () => {
    rememberAdded(1);
    rememberAdded(2);
    expect(rememberedChecks()).toEqual([1, 2]);
  });
  it('카트에서 바꾼 체크를 다시 열 때도 그대로', () => {
    rememberAdded(1);
    rememberChecks([]);
    expect(rememberedChecks()).toEqual([]);
    rememberChecks([3]);
    expect(rememberedChecks()).toEqual([3]);
  });
  it('카트를 본 뒤 새로 담으면 새로 담은 것만', () => {
    rememberChecks([1, 2]);
    rememberAdded(5);
    expect(rememberedChecks()).toEqual([5]);
  });
  it('다시 로그인하면 지움', () => {
    rememberChecks([1]);
    forgetChecks();
    expect(rememberedChecks()).toEqual([]);
  });
});
