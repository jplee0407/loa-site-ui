import { expect, test } from 'vitest';
import { isServerDown } from './serviceNotice';

test('웹서버가 대신 답한 502·503·504는 서버가 꺼진 것으로 본다', () => {
  for (const status of [502, 503, 504]) expect(isServerDown({ status })).toBe(true);
});

test('앱이 스스로 답한 오류는 서버가 꺼진 것이 아니다', () => {
  expect(isServerDown({ status: 503, code: 'SERVICE_STOP' })).toBe(false);
  expect(isServerDown({ status: 500 })).toBe(false);
  expect(isServerDown({ status: 401, code: 'AUTH' })).toBe(false);
});
