import { describe, expect, it } from 'vitest';
import { noteLine, rateLine, splitMark } from './noteLine';
import { DOC_VERSION } from './docShared';

const now = { v: DOC_VERSION },
  old = { v: 14 };
const shown = html => html.replace(/<[^>]+>/g, '');

describe('견적서 비고의 한 줄', () => {
  it.each([
    ['※ 부가세는 별도입니다.', '※ '],
    ['※부가세', '※'],
    ['* 단, 예상비용', '* '],
    ['1. 첫째', '1. '],
    ['10) 열째', '10) '],
    ['(1) 첫째', '(1) '],
    ['① 첫째', '① '],
    ['가. 첫째', '가. '],
    ['- 줄표', '- ']
  ])('줄 앞의 기호를 나눈다: %s', (line, mark) => expect(splitMark(line).mark).toBe(mark));
  it.each([
    '‘시험자료 참조권’ 비용은',
    '1.5배를 곱한다',
    '1,000톤 이상',
    '-5% 할인',
    '100톤 이상',
    '가격은 별도',
    '2027. 1. 2.부터',
    ''
  ])('글의 일부는 기호로 보지 않는다: %s', line => expect(splitMark(line)).toEqual({ mark: '', text: line }));
  it('입력한 글자는 빈칸까지 그대로이고 기호를 더하지 않는다', () => {
    for (const line of ['※  두 칸', '* 단, ※ 가운데', '1. 2. 겹침', '기호 없음', '※']) {
      expect(shown(noteLine(now, line))).toBe(line);
      expect(shown(noteLine(old, line))).toBe(line);
    }
    expect(noteLine(now, '기호 없음')).toBe('<p class="nl">기호 없음</p>');
  });
  it('적용 환율 줄은 달러 그림으로, 예전 견적서는 ※로 시작한다', () => {
    expect(rateLine(now, '적용 환율')).toContain('<svg');
    expect(shown(rateLine(now, '적용 환율'))).toBe('적용 환율');
    expect(rateLine(now, '적용 환율')).toContain('fxnote plain');
    expect(rateLine({ v: 16 }, '적용 환율')).not.toContain('plain');
    expect(shown(rateLine({ v: 15 }, '적용 환율'))).toBe('※ 적용 환율');
    expect(rateLine(old, '적용 환율')).toBe('<p class="nl fxnote">※ 적용 환율</p>');
  });
  it('태그로 적은 글은 글자로만 보인다', () => expect(noteLine(now, '* <b>x</b>')).not.toContain('<b>'));
  it('예전 견적서의 줄은 그대로 그린다', () => expect(noteLine(old, '※ 가')).toBe('<p class="nl">※ 가</p>'));
});
