// 엑셀 일괄 등록 파일 읽기 (FR-40): 새 양식과 예전 양식의 칸 순서, 예시 줄, 머리글 이름이 바뀐 파일
import { describe, it, expect, vi } from 'vitest';
import { readImportFile } from './productImport';
import { readSheets } from './xlsx';

vi.mock('./xlsx', () => ({ readSheets: vi.fn() }));
const read = rows => {
  readSheets.mockResolvedValue([{ name: '상품 등록', rows }]);
  return readImportFile({});
};
const NEW_HEAD = ['물질명 *', '영문명 *', 'CAS No. *', 'KE 번호', '판매 여부 *', '최대 톤수 *', '화산협 여부 *'];
const T1 = ['시험자료 금액\n10~100톤 (T1)', '통화\n(T1)'];
const NEW = [
  ['작성 가이드'],
  [...NEW_HEAD, ...T1],
  ['예) 니켈', 'Nickel', '7440-02-0', 'KE-1', 'Y (판매)', '3 (1000톤 이상)', 'Y (화산협)', 1, 'KRW'],
  ['벤젠', 'Benzene', '71-43-2', '', 'Y (판매)', '1 (10~100톤 미만)', 'N (비화산협)', '1,000', 'EUR'],
  ['', '', '', '', '', '', '', '', 'KRW']
];
const OLD_HEAD = ['CAS No.', '물질명', '영문명', 'KE 번호', '최대 톤수(0~3)', '판매(Y/N)', '화산협(Y/N)'];
const OLD = [
  [...OLD_HEAD, '견적서 비고', 'T1 금액', 'T1 통화'],
  ['예) 7440-02-0', '니켈', 'Nickel', '', 3, 'Y', 'Y', '', 1, 'KRW'],
  ['71-43-2', '벤젠', 'Benzene', '', 1, 'Y', 'N', '예전 비고', 1000, 'EUR']
];
const BENZENE = {
  cas_no: '71-43-2',
  name_ko: '벤젠',
  name_en: 'Benzene',
  max_band: '1',
  sale_yn: 'Y',
  kcia_yn: 'N',
  prices: { T1: ['1000', 'EUR'] }
};

describe('readImportFile', () => {
  it('새 양식: 예시 줄과 통화만 있는 줄은 건너뛰고, 비고 칸은 없다', async () => {
    const { items } = await read(NEW);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ row_no: 4, ...BENZENE });
    expect(items[0]).not.toHaveProperty('quote_note');
  });
  it('예전 양식: 칸 순서가 달라도 읽고 비고도 읽는다', async () => {
    const { items } = await read(OLD);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ row_no: 3, ...BENZENE, quote_note: '예전 비고' });
  });
  it('머리글 이름이 바뀌면 어느 칸인지 알리고 읽지 않는다', async () => {
    const renamed = (from, to) => NEW.map((r, i) => (i === 1 ? r.map(v => (v === from ? to : v)) : r));
    await expect(read(renamed('영문명 *', '영어 이름'))).rejects.toThrow('영문명');
    await expect(read(renamed(T1[0], '시험자료'))).rejects.toThrow('T1 금액');
    await expect(read(renamed(T1[1], '화폐'))).rejects.toThrow('T1 통화');
    await expect(read(renamed('CAS No. *', '카스'))).rejects.toThrow("'CAS No.'");
  });
});
