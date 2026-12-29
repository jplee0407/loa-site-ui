import { expect, test, vi } from 'vitest';
import { effectScope, reactive, ref } from 'vue';
import { pagedRows } from '@/api/server/pagedRows';
import { useServerRows } from './serverRows';

/** 서버 목록을 만들고 처음 보낸 조건을 돌려준다 */
async function firstRequest(query, { q = '', from = '', to = '' } = {}) {
  vi.useFakeTimers();
  const fetchPage = vi.fn(async () => ({ rows: [], total: 0 })),
    scope = effectScope();
  const list = scope.run(() =>
    useServerRows(reactive({ rows: pagedRows(fetchPage, { sort: [], find: [] }), query, rowKey: 'id' }), {
      q: ref(q),
      range: ref({ key: '', from, to }),
      page: ref(1),
      size: ref(20)
    })
  );
  await vi.runAllTimersAsync();
  await list.all();
  scope.stop();
  vi.useRealTimers();
  return fetchPage.mock.calls.map(([sent]) => sent);
}

test('화면 위쪽의 찾을 말과 기간을 목록과 엑셀 모두 서버로 보낸다', async () => {
  const query = { q: '수기화학', from: '2026-12-01', to: '2026-12-29' };
  const [page, excel] = await firstRequest(query);
  expect(page).toMatchObject(query);
  expect(excel).toMatchObject(query);
});

test('목록 부품에서 직접 찾으면 그 값을 보낸다', async () => {
  const [page] = await firstRequest({ mine: true }, { q: ' 니켈 ', from: '2026-12-10' });
  expect(page).toMatchObject({ mine: true, q: '니켈', from: '2026-12-10', to: '' });
});
