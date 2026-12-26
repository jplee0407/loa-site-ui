// 견적 카트의 체크 규칙 (FR-16, FR-71). 가격이 없는 줄(error)은 견적서를 낼 수 없어 체크하지 않는다
const idOf = row => row.cart_item_id;
/** 견적서를 낼 수 있는 줄 */
export const quotableRows = rows => rows.filter(row => !row.error);

/** 카트를 열 때의 체크: 방금 담았거나 지난번에 체크해 둔 물질만. 없으면 아무것도 체크하지 않는다 */
export const firstSelection = (rows, rememberedIds) => checkedRows(rows, rememberedIds).map(idOf);

/** 찾은 목록에 보이면서 체크된 줄. 찾기로 가려진 줄은 체크가 남아 있어도 뺀다 */
export const checkedRows = (shownRows, selectedIds) =>
  quotableRows(shownRows).filter(row => selectedIds.includes(idOf(row)));

/** [전체 선택]: 찾은 목록만 켜거나 끄고, 가려진 줄의 체크는 그대로 둔다 */
export function toggleShown(shownRows, selectedIds, on) {
  const shown = quotableRows(shownRows).map(idOf),
    hidden = selectedIds.filter(id => !shown.includes(id));
  return on ? [...hidden, ...shown] : hidden;
}
