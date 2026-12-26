import { describe, it, expect } from 'vitest';
import { percent, sortChannels, axisTicks, dateTicks } from './traffic';

describe('유입 통계 계산 (FR-89)', () => {
  it('비율은 소수 첫째 자리까지, 방문자가 없으면 -', () => {
    expect(percent(58, 412)).toBe('14.1%');
    expect(percent(0, 10)).toBe('0.0%');
    expect(percent(0, 0)).toBe('-');
  });
  it('방문자가 많은 순서로 놓고 기타는 맨 끝', () => {
    const rows = [
      { channel: 'NAVER', visitors: 3 },
      { channel: 'ETC', visitors: 99 },
      { channel: 'GOOGLE', visitors: 7 }
    ];
    expect(sortChannels(rows).map(r => r.channel)).toEqual(['GOOGLE', 'NAVER', 'ETC']);
  });
  it('세로 눈금은 가장 큰 값을 담는 정수 3개', () => {
    expect(axisTicks(0)).toEqual([0, 1, 2]);
    expect(axisTicks(1)).toEqual([0, 1, 2]);
    expect(axisTicks(9)).toEqual([0, 5, 10]);
    expect(axisTicks(78)).toEqual([0, 40, 80]);
    expect(axisTicks(100)).toEqual([0, 50, 100]);
    expect(axisTicks(101)).toEqual([0, 100, 200]);
  });
  it('날짜 눈금은 처음과 끝을 넣고 겹치지 않음', () => {
    expect(dateTicks(1)).toEqual([0]);
    expect(dateTicks(30)).toEqual([0, 6, 12, 17, 23, 29]);
    expect(dateTicks(366)).toHaveLength(6);
  });
});
