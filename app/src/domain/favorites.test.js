import { expect, test } from 'vitest';
import { appendTerm } from './favorites';

test('관심물질을 누르면 검색어 뒤에 세미콜론으로 이어 붙인다', () => {
  expect(appendTerm('', '7440-02-0', 5)).toEqual({ text: '7440-02-0', full: false });
  expect(appendTerm(' 니켈 ; ', '108-88-3', 5)).toEqual({ text: '니켈;108-88-3', full: false });
});
test('이미 있는 번호는 그대로, 검색할 수 있는 수를 넘으면 넣지 않고 알린다', () => {
  expect(appendTerm('7440-02-0;50-00-0', '50-00-0', 2)).toEqual({ text: '7440-02-0;50-00-0', full: false });
  expect(appendTerm('a;b', '50-00-0', 2)).toEqual({ text: 'a;b', full: true });
});
