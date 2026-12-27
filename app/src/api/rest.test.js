import { afterEach, expect, test, vi } from 'vitest';
import { restCall } from './rest';

const answerWith = (status, body) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status }))
  );
const messageOf = () => restCall('getPriceItems').catch(e => e.message);

afterEach(() => vi.unstubAllGlobals());

test('웹서버가 HTML로 답하면 오류 번호 없이 안내한다', async () => {
  answerWith(502, '<html>502 Bad Gateway</html>');
  expect(await messageOf()).toBe('일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
  answerWith(413, '<html></html>');
  expect(await messageOf()).toContain('파일이 너무 큽니다');
});

test('서버가 보낸 안내는 그대로 보여 준다', async () => {
  answerWith(400, JSON.stringify({ code: 'BIZ', message: '이미 처리한 문의입니다.' }));
  expect(await messageOf()).toBe('이미 처리한 문의입니다.');
});
