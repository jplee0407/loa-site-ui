import { expect, test } from 'vitest';
import { similarNotes } from './noteSimilar';

const COMMON = [
  '※ 부가세는 별도입니다. 정부수입인지는 부가세 대상이 아닙니다.',
  '※ 정부수입인지는 직접 구입해 제공하시거나, 구매대행을 의뢰하시면 부가세를 포함해 청구합니다.'
].join('\n');
const found = own => similarNotes(own, COMMON).map(x => x.same);

test('글자가 같으면 같은 문구. 띄어쓰기와 기호는 보지 않는다', () => {
  expect(found('* 부가세는 별도입니다 정부수입인지는 부가세 대상이 아닙니다')).toEqual([true]);
});
test('일부만 다르거나 한 문장만 같아도 비슷한 문구', () => {
  expect(found('부가세는 별도입니다.')).toEqual([false]);
  expect(found('※ 부가세 별도')).toEqual([false]);
  expect(found('※ 정부수입인지는 고객이 직접 구입해 제공하시거나 구매대행을 의뢰하시면 됩니다.')).toEqual([false]);
});
test('다른 내용은 알리지 않는다', () => {
  expect(found('※ 본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.')).toEqual([]);
  expect(found('※ 1,000톤 이상 구간은 협의체와 협의가 필요합니다.\n\n참고')).toEqual([]);
  expect(similarNotes('', COMMON)).toEqual([]);
  expect(similarNotes('문구', '')).toEqual([]);
});
