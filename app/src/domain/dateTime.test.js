import { describe, expect, it } from 'vitest';
import { dateTimeText, monthCells, moveMonth, parseDateTime, toHour24 } from './dateTime';

describe('날짜와 시간 고르기', () => {
  it('손으로 적은 글자를 값으로 바꾸고, 없는 날짜는 받지 않는다', () => {
    expect(parseDateTime('2027-01-02 14:00')).toBe('2027-01-02T14:00');
    expect(parseDateTime('2027-1-2T9:05')).toBe('2027-01-02T09:05');
    for (const wrong of ['', '2027-02-29 10:00', '2027-13-01 10:00', '2027-01-02 24:00', '2027-01-02 10:60', '내일'])
      expect(parseDateTime(wrong)).toBeNull();
  });
  it('달력은 일요일부터 6줄이고 앞뒤 달을 함께 보여 준다', () => {
    const cells = monthCells('2027-01');
    expect(cells).toHaveLength(42);
    expect(cells[0]).toEqual({ ymd: '2026-12-27', day: 27, inMonth: false });
    expect(cells[5]).toEqual({ ymd: '2027-01-01', day: 1, inMonth: true });
  });
  it('달을 넘기면 해도 바뀐다', () => {
    expect(moveMonth('2027-01', -1)).toBe('2026-12');
    expect(moveMonth('2026-12', 1)).toBe('2027-01');
  });
  it('오전 12시는 0시, 오후 12시는 12시다', () => {
    expect([toHour24(false, 12), toHour24(false, 1), toHour24(true, 12), toHour24(true, 11)]).toEqual([0, 1, 12, 23]);
    expect(dateTimeText('2027-01-02T00:05')).toBe('2027년 1월 2일 (토) 오전 12시 05분');
    expect(dateTimeText('2027-01-02T14:00')).toBe('2027년 1월 2일 (토) 오후 2시 00분');
  });
});
