// 화면이 부르는 기능이 문서에 모두 있는지 (12-26 상무: 문서도 계속 갱신)
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { ROUTES } from './routes';

test('routes.js의 기능은 모두 docs/dev/api-spec.md에 있다', () => {
  const spec = fs.readFileSync('../docs/dev/api-spec.md', 'utf8');
  const missing = Object.keys(ROUTES).filter(name => !new RegExp(`\\b${name}\\b`).test(spec));
  expect(missing).toEqual([]);
});
