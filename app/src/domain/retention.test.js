import { expect, it } from 'vitest';
import { runResult } from './retention';
const run = (status_cd, done_cnt, fail_cnt) => ({ status_cd, target_cnt: 10, done_cnt, fail_cnt });

it('지운 결과의 이름표', () => {
  expect(runResult(run('RUNNING', 3, 1)).text).toBe('지우는 중 4 / 10');
  expect(runResult(run('STOPPED', 3, 1)).text).toBe('중간에 멈춤');
  expect(runResult(run('DONE', 10, 0)).text).toBe('모두 성공');
  expect(runResult(run('DONE', 9, 1)).text).toBe('일부 실패');
  expect(runResult(run('DONE', 0, 10)).text).toBe('실패');
});
