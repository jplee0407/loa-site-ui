// 화면을 여는 동안의 마우스 모양 (FR-77)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { countRequest, startOpening, useBusyCursor } from './busyCursor';

const busy = () => document.documentElement.classList.contains('is-busy');
const pending = () => {
  let done, fail;
  const promise = new Promise((resolve, reject) => ([done, fail] = [resolve, reject]));
  return { promise, done, fail };
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
});

describe('화면을 여는 동안의 마우스', () => {
  it('자료를 모두 받을 때까지 돌고, 받으면 돌아온다', async () => {
    const [a, b] = [pending(), pending()];
    startOpening();
    const all = [countRequest(a.promise), countRequest(b.promise)];
    a.done(1);
    await all[0];
    await vi.advanceTimersByTimeAsync(5000);
    expect(busy()).toBe(true);
    b.done(2);
    expect(await all[1]).toBe(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(busy()).toBe(false);
  });
  it('요청이 실패해도 돌아온다', async () => {
    const a = pending();
    startOpening();
    const sent = countRequest(a.promise);
    a.fail(new Error('끊김'));
    await expect(sent).rejects.toThrow('끊김');
    await vi.advanceTimersByTimeAsync(400);
    expect(busy()).toBe(false);
  });
  it('화면을 여는 때가 아닌 요청에는 바뀌지 않는다', () => {
    countRequest(Promise.resolve());
    expect(busy()).toBe(false);
  });
  it('화면을 옮기면 돌고, 같은 화면의 찾기 조건만 바뀌면 그대로', async () => {
    const hooks = {};
    useBusyCursor({
      beforeEach: f => (hooks.before = f),
      afterEach: f => (hooks.after = f),
      onError: f => (hooks.error = f)
    });
    const at = path => ({ path, matched: [{}] });
    hooks.before(at('/search'), at('/search'));
    expect(busy()).toBe(false);
    hooks.before(at('/cart'), at('/search'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(busy()).toBe(true);
    hooks.after();
    await vi.advanceTimersByTimeAsync(100);
    expect(busy()).toBe(false);
  });
});
