import { describe, it, expect } from 'vitest';
import { isPhone } from './device';
const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  galaxy:
    'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
  samsungTab:
    'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  winChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0'
};
describe('휴대폰 판단 (관리자 PC 전용)', () => {
  it('휴대폰은 막는다', () => {
    expect(isPhone(UA.iphone)).toBe(true);
    expect(isPhone(UA.galaxy)).toBe(true);
  });
  it('PC·노트북·태블릿은 막지 않는다', () => {
    for (const k of ['winChrome', 'ipad', 'samsungTab']) expect(isPhone(UA[k])).toBe(false);
  });
  it('브라우저가 휴대폰이라고 알리면 휴대폰', () => {
    expect(isPhone(UA.winChrome, { mobile: true })).toBe(true);
    expect(isPhone(UA.winChrome, { mobile: false })).toBe(false);
  });
});
