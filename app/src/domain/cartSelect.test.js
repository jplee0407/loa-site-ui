import { describe, expect, it } from 'vitest';
import { checkedRows, firstSelection, toggleShown } from './cartSelect';

const nickel = { cart_item_id: 1 },
  toluene = { cart_item_id: 2 },
  noPrice = { cart_item_id: 3, error: '별도 문의' },
  rows = [noPrice, toluene, nickel];

describe('견적 카트의 체크', () => {
  it('처음에는 방금 담은 물질만 체크', () => {
    expect(firstSelection(rows, [2])).toEqual([2]);
  });
  it('방금 담은 물질이 별도 문의면 다른 물질을 대신 체크하지 않음', () => {
    expect(firstSelection(rows, [3])).toEqual([]);
  });
  it('방금 담은 물질이 없거나 카트에서 빠졌으면 아무것도 체크하지 않음', () => {
    expect(firstSelection(rows, [])).toEqual([]);
    expect(firstSelection(rows, [99])).toEqual([]);
  });
  it('찾기로 가려진 물질은 견적서에 넣지 않음', () => {
    expect(checkedRows([nickel], [1, 2])).toEqual([nickel]);
    expect(checkedRows([], [1, 2])).toEqual([]);
  });
  it('전체 선택은 찾은 목록만 바꾸고 가려진 체크는 그대로', () => {
    expect(toggleShown([nickel], [2], true)).toEqual([2, 1]);
    expect(toggleShown([nickel, noPrice], [1, 2], false)).toEqual([2]);
  });
});
