import { safeNext } from './safeNext';

test('이 사이트 안의 주소만 받는다', () => {
  expect(safeNext('/mypage?tab=1')).toBe('/mypage?tab=1');
  for (const bad of [
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/a\n',
    'https://evil.example',
    'javascript:alert(1)',
    '',
    null,
    ['/a']
  ])
    expect(safeNext(bad, '/home')).toBe('/home');
});
