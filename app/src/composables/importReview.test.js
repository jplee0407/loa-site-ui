import { describe, expect, it } from 'vitest';
import { issueRows, joinDropdowns, pendingWarns, readConfirmed, withConfirmed } from './importReview';

const sheetOf = model => ({ dataValidations: { model } });
const list = { type: 'list', formulae: ['"KRW,EUR"'] };

describe('색칠된 엑셀의 드롭다운', () => {
  it('같은 열의 이어진 칸은 겹치지 않는 한 범위로 묶는다', () => {
    const model = {};
    for (let row = 18; row <= 120; row++) model['X' + row] = { ...list };
    model.X200 = { ...list };
    model.Y18 = { ...list };
    model.X121 = { type: 'whole' };
    const sheet = sheetOf(model);
    joinDropdowns(sheet);
    expect(Object.keys(sheet.dataValidations.model).sort()).toEqual(['X121:X121', 'X18:X120', 'X200:X200', 'Y18:Y18']);
  });
});

describe('"맞음"으로 확인한 주의', () => {
  const warn = { check: 'KE_BLANK', cell: 'ke_no', reason: 'KE 번호를 비움', change: 'KE 번호 없이 등록' };
  const row = { row_no: 19, cas_no: '71-43-2', name_ko: '벤젠', errors: [], warns: [warn] };
  const sheets = (mark, text = 'KE 번호를 비움: KE 번호 없이 등록') => [
    { name: '검증 결과', rows: [['주의', '19', '71-43-2', '벤젠', 'KE 번호', text, mark]] }
  ];
  const pending = marked => pendingWarns(withConfirmed([row], readConfirmed(marked))[0]).length;

  it('CAS와 주의 내용이 같을 때만 확인한 것으로 본다', () => {
    expect(pending(sheets('맞음'))).toBe(0);
    expect(pending(sheets(''))).toBe(1);
    expect(pending(sheets('맞음', 'KE 번호를 비움: 다른 내용'))).toBe(1);
  });
  it('확인한 주의는 화면에서 빠지고 엑셀에는 남는다', () => {
    const rows = withConfirmed([row], readConfirmed(sheets('맞음')));
    expect(issueRows(rows, [])).toEqual([]);
    expect(issueRows(rows, [], true)[0].ok).toBe(true);
  });
});
