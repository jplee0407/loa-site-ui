// 견적서의 물질별 비고 방식 (FR-85, 12-31): 공통 따름 / 직접 입력 / 표시 안 함. 고르기 전의 견적서는 예전 그대로
import { expect, test } from 'vitest';
import { quoteNotesOf } from './noteMode';
import { quoteDoc } from './quoteBody';

const LINES = [{ item_cd: 'DOC', name: '서류 작성', grp: 3, unit: 1000, cnt: 1, krw: 1000 }];
const inherit = { memo_mode: 'INHERIT', memo_chg_mode: 'INHERIT' };
const custom = memo => ({ memo, memo_mode: 'CUSTOM', memo_chg_mode: 'INHERIT' });
const hide = { memo: '숨긴문구', memo_mode: 'HIDE', memo_chg_mode: 'HIDE' };

/** 후발등록 견적서를 그려 [비고]만 글자로 @param {object[]} notes 물질마다 비고 값 @param {string[]} [regs] 물질마다 등록 구분 */
function drawNotes(notes, regs = []) {
  const products = notes.map((note, i) => ({
    id: i + 1,
    name: '물질' + (i + 1),
    cas: '1-1-' + i,
    price: {},
    qm: { name: '담당자' },
    ...note
  }));
  const ctx = {
    v: 7,
    products,
    ITEMS: [],
    ME: { company: '시험', name: '홍길동' },
    SELLER: {},
    FX: {},
    QSET: { notes: '공통문구', notes_chg: '변경공통' }
  };
  const items = products.map(p => ({
    mid: p.id,
    reg: regs[p.id - 1] || 'NEW',
    from: null,
    band: 1,
    uses: 1,
    con: 0,
    krw: 1000,
    lines: LINES
  }));
  const html = quoteDoc(ctx, items, 'Q-1', notes.length > 1 ? '통합' : '물질별');
  return html.slice(html.indexOf('[비고]')).replace(/<[^>]+>/g, ' ');
}
const count = (text, word) => text.split(word).length - 1;

test('공통 따름은 공통 비고만', () => {
  expect(drawNotes([{ ...inherit, memo: '남은문구' }])).toContain('공통문구');
  expect(drawNotes([{ ...inherit, memo: '남은문구' }])).not.toContain('남은문구');
});
test('직접 입력은 공통 비고 대신 그 문구만', () => {
  const text = drawNotes([custom('직접문구')]);
  expect(text).toContain('직접문구');
  expect(text).not.toContain('공통문구');
});
test('표시 안 함이면 둘 다 없다', () => {
  expect(drawNotes([hide])).not.toMatch(/공통문구|숨긴문구/);
});
test('통합: 공통을 따르는 물질이 하나라도 있으면 공통 비고 한 번, 직접 입력은 물질 이름과 함께', () => {
  const text = drawNotes([inherit, custom('직접문구'), hide]);
  expect([count(text, '공통문구'), count(text, '직접문구')]).toEqual([1, 1]);
  expect(text).toMatch(/물질2 .*직접문구/);
});
test('통합: 직접 입력한 문구가 같으면 이름을 모아 한 번만', () => {
  const text = drawNotes([custom('같은문구'), custom('같은문구')]);
  expect(count(text, '같은문구')).toBe(1);
  expect(text).toMatch(/물질1 .*물질2 /);
});
test('후발등록과 변경등록이 섞이면 공통 비고에 소제목. 한쪽만 공통을 따라도 붙인다', () => {
  expect(drawNotes([inherit, inherit], ['NEW', 'ADD'])).toMatch(/\[후발등록\] .*공통문구.*\[변경등록\] .*변경공통/);
  const oneSide = drawNotes([custom('직접문구'), inherit], ['NEW', 'ADD']);
  expect(oneSide).toMatch(/\[변경등록\] .*변경공통/);
  expect(oneSide).not.toContain('[후발등록]');
});
test('방식을 고르기 전에 발급한 견적서는 공통 비고와 물질별 문구를 함께', () => {
  expect(drawNotes([{ memo: '예전문구' }])).toMatch(/공통문구[^]*예전문구/);
});
test('예전 상품을 화면에 열면 공통 비고와 합쳐 직접 입력으로 보인다', () => {
  const common = { notes: '공통', notes_chg: '변경공통' };
  expect(quoteNotesOf({ quote_note: '물질문구', note_same_yn: 'Y' }, common)).toEqual({
    quote_note: '공통\n물질문구',
    quote_note_mode: 'cus',
    quote_note_chg: '변경공통\n물질문구',
    quote_note_chg_mode: 'cus'
  });
  expect(quoteNotesOf({}, common).quote_note_mode).toBe('inh');
  expect(
    quoteNotesOf({ quote_note_mode_cd: 'HIDE', quote_note_chg_mode_cd: 'CUSTOM', quote_note_chg: 'x' }, common)
  ).toMatchObject({ quote_note_mode: 'hide', quote_note_chg: 'x' });
});
