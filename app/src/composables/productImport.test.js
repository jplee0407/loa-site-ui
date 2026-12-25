// 엑셀 일괄 등록을 묶음으로 나눠 보내기 (FR-42): 실패가 있어도 끝까지, 실패한 상품을 정확히 가려냄
import { describe, it, expect, vi } from 'vitest';
import { BATCH, CHECK_BATCH, checkInBatches, newProgress, registerInBatches } from './productImport';

const items = n => Array.from({ length: n }, (_, i) => ({ cas_no: 'C' + i }));
const allNew = async batch => ({ created: batch.length, updated: 0, same: 0, failures: [] });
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
    const send = async b => ({ created: b.length - 1, updated: 0, same: 0, failures: [{ index: 2, err: '이유' }] });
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

describe('checkInBatches', () => {
  it('나눠서 검증하고, 앞 묶음의 CAS를 함께 보낸다', async () => {
    const list = items(CHECK_BATCH + 3),
      progress = newProgress(list.length),
      sentBefore = [],
      rows = [];
    const send = async ({ items: batch, earlier_cas }) => {
      sentBefore.push(earlier_cas.length);
      return batch;
    };
    await checkInBatches(list, progress, send, found => rows.push(...found));
    expect(sentBefore).toEqual([0, CHECK_BATCH]);
    expect(rows).toEqual(list);
    expect(progress.done).toBe(list.length);
  });
  it('한 묶음이라도 받지 못하면 멈춘다', async () => {
    const send = vi.fn().mockRejectedValue(new Error('network'));
    await expect(checkInBatches(items(CHECK_BATCH * 2), newProgress(), send, () => {})).rejects.toThrow('network');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
