// 방금 담은 물질 기억 (FR-16): 견적 카트를 열면 이것만 선택해 둔다. 이 브라우저 탭에서만 기억한다
const KEY = 'loa.cart.added';
const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || { ids: [], opened: false };
  } catch (e) {
    return { ids: [], opened: false };
  }
};
const write = v => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch (e) {} // 저장할 수 없으면 아무것도 체크되지 않는다
};
// 카트를 연 뒤에 담으면 새 묶음으로 시작하고, 그 전까지 이어서 담은 것은 한 묶음
export function rememberAdded(id) {
  const v = read();
  write({ ids: v.opened ? [id] : [...v.ids, id], opened: false });
}
// 카트를 열 때: 방금 담은 묶음의 번호. 새로고침해도 같은 선택이 나오게 지우지 않는다
export function justAddedIds() {
  const v = read();
  write({ ...v, opened: true });
  return v.ids;
}
