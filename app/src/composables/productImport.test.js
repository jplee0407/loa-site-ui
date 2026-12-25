// 엑셀 일괄 등록을 묶음으로 나눠 보내기 (FR-42): 실패가 있어도 끝까지, 실패한 상품을 정확히 가려냄
import { describe, it, expect, vi } from 'vitest';
import { BATCH, newProgress, registerInBatches } from './productImport';

const items = n => Array.from({ length: n }, (_, i) => ({ cas_no: 'C' + i }));
const allNew = async batch => ({ created: batch.length, updated: 0, failures: [] });
const start = async (list, send) => {
  const progress = newProgress(list.length);
  await registerInBatches(list, progress, send);
  return { progress };
};

describe('registerInBatches', () => {
  it('묶음으로 나눠 모두 보낸다', async () => {
    const send = vi.fn(allNew);
    const { progress } = await start(items(BATCH * 2 + 5), send);
    expect(send.mock.calls.map(([b]) => b.length)).toEqual([BATCH, BATCH, 5]);
    expect(progress).toMatchObject({ done: BATCH * 2 + 5, created: BATCH * 2 + 5, failures: [] });
  });

  it('실패한 줄은 그 상품과 이유를 남기고 계속한다', async () => {
    const send = async b => ({ created: b.length - 1, updated: 0, failures: [{ index: 2, err: '이유' }] });
    const { progress } = await start(items(BATCH + 10), send);
    expect(progress.failures).toEqual([
      { item: { cas_no: 'C2' }, err: '이유' },
      { item: { cas_no: 'C' + (BATCH + 2) }, err: '이유' }
    ]);
  });

  it('한 묶음이 끊겨도 다음 묶음을 보낸다', async () => {
    const send = vi.fn(allNew).mockRejectedValueOnce(new Error('network'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { progress } = await start(items(BATCH * 2), send);
    expect(progress.failures).toHaveLength(BATCH);
    expect(progress.failures[0].err).toContain('연결이 끊겨');
    expect(progress.created).toBe(BATCH);
  });

  it('잇달아 끊기면 더 보내지 않고 나머지를 실패로 남긴다', async () => {
    const send = vi.fn().mockRejectedValue(new Error('network'));
    const { progress } = await start(items(BATCH * 5), send);
    expect(send).toHaveBeenCalledTimes(2);
    expect(progress.failures).toHaveLength(BATCH * 5);
    expect(progress.done).toBe(BATCH * 5);
  });
});
