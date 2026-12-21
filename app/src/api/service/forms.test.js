import { describe, it, expect } from 'vitest';
import { cleanFormBody } from './admin';
const ok = {
  head: [
    ['t', '제목'],
    ['p', '  본문  '],
    ['p', '   ']
  ],
  b1: [['h', '[별지 1]', { var: 'B1_LIST' }]],
  b3: []
};
describe('신청서 양식 저장 검사 (FR-49)', () => {
  it('빈 문단은 빼고, 앞뒤 공백 정리, 물질별 표시(var)는 구조로 보존', () => {
    const r = cleanFormBody(ok, { foot: ' 각주 ', notes: ['1. 비고', '', ' 2. 비고 '], alpha: 'NC' });
    expect(r.head).toEqual([
      ['t', '제목'],
      ['p', '본문']
    ]);
    expect(r.b1).toEqual([['h', '[별지 1]', { var: 'B1_LIST' }]]);
    expect(r.b2c).toEqual({ foot: '각주', notes: ['1. 비고', '2. 비고'], alpha: 'nc' });
  });
  it('잘못된 문단 종류·α 값·빈 머리말은 저장 안 됨', () => {
    expect(() => cleanFormBody({ head: [['x', 'a']] }, {})).toThrow();
    expect(() => cleanFormBody({ head: [['p', 'a']] }, { alpha: 'zz' })).toThrow();
    expect(() => cleanFormBody({ head: [['p', ' ']] }, {})).toThrow();
  });
  it('물질별 표시 키는 영문 대문자·숫자만 (그 밖은 버림)', () => {
    expect(cleanFormBody({ head: [['p', 'a', { var: '<script>' }]] }, {}).head).toEqual([['p', 'a']]);
  });
});
