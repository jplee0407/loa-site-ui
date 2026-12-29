import { expect, test } from 'vitest';
import { countNoCas, countOddCas, listDiff, listProblems, productProblems, toSubstance } from './substanceList';
import { fillFrom, substanceBook } from './substance';

const row = (row_no, ke_no, name_en, cas_no) => ({ row_no, seq_no: row_no - 1, ke_no, name_en, cas_no });

test('엑셀 줄을 저장할 모양으로 바꾼다: CAS는 표준 모양, -는 없음, 모양이 다르면 그대로', () => {
  expect(toSubstance(row(2, ' ke-1 ', ' A ', '108883'))).toEqual({
    ke_no: 'KE-1',
    seq_no: 1,
    name_en: 'A',
    cas_no: '108-88-3'
  });
  const list = [row(2, 'KE-1', 'A', '-'), row(3, 'KE-2', 'B', '2342-12-4'), row(4, 'KE-3', 'C', '')].map(toSubstance);
  expect([countNoCas(list), countOddCas(list)]).toEqual([2, 1]);
});

test('비거나 겹친 KE 번호와 빈 이름은 엑셀 줄 번호로 알린다', () => {
  const rows = [row(2, 'KE-1', 'A', '-'), row(3, 'ke-1', 'B', '-'), row(4, '', 'C', '-'), row(5, 'KE-2', ' ', '-')];
  expect(listProblems(rows)).toEqual([
    '3행: KE 번호(KE-1)가 두 번 있습니다.',
    '4행: KE 번호가 비어 있습니다.',
    '5행: 화학물질명이 비어 있습니다.'
  ]);
});

test('추가, 삭제, 내용 바뀜을 센다. 연번만 바뀐 것은 세지 않는다', () => {
  const before = [row(2, 'KE-1', 'A', '-'), row(3, 'KE-2', 'B', '-'), row(4, 'KE-3', 'C', '-')].map(toSubstance);
  const after = [row(9, 'KE-1', 'A', '-'), row(3, 'KE-2', 'B', '108-88-3'), row(4, 'KE-4', 'D', '-')].map(toSubstance);
  expect(listDiff(before, after)).toEqual({ added: 1, removed: 1, changed: 1 });
});

test('새 목록과 어긋나는 상품을 찾는다', () => {
  const list = [toSubstance(row(2, 'KE-1', 'Toluene', '108-88-3'))];
  const products = [
    { product_id: 1, name_ko: '톨루엔', cas_no: '108-88-3', ke_no: 'KE-9' },
    { product_id: 2, name_ko: '벤젠', cas_no: '71-43-2', ke_no: 'KE-2' }
  ];
  expect(productProblems(products, list).map(p => p.product_id)).toEqual([1]);
});

test('CAS의 물질이 하나일 때만 KE 번호와 첫 번째 이름을 채운다', () => {
  const list = [
    { ke_no: 'KE-1', name_en: 'Methanol; Methyl alcohol', cas_no: '67-56-1' },
    { ke_no: 'KE-2', name_en: 'A', cas_no: '84332-92-3' },
    { ke_no: 'KE-3', name_en: 'B', cas_no: '84332-92-3' }
  ];
  const book = substanceBook(true, list);
  expect(fillFrom('67561', book)).toEqual({ ke_no: 'KE-1', name_en: 'Methanol' });
  expect(fillFrom('84332-92-3', book)).toBeNull();
  expect(fillFrom('108-88-3', book)).toBeNull();
});
