// 견적 카트의 체크 기억 (FR-16): 방금 담은 물질을 체크하고, 카트를 연 뒤에는 사용자가 바꾼 대로 둔다. 이 브라우저 탭에서만 기억한다
const KEY = 'loa.cart.added';
const EMPTY = { ids: [], opened: false };
const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || EMPTY;
  } catch (e) {
    return EMPTY;
  }
};
const write = v => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch (e) {} // 저장할 수 없으면 아무것도 체크되지 않는다
};
/** 카트를 연 뒤에 담으면 그 물질만, 그 전까지 이어서 담은 것은 모두 체크한다 */
export function rememberAdded(id) {
  const v = read();
  write({ ids: v.opened ? [id] : [...v.ids, id], opened: false });
}
/** 카트를 열 때 체크할 줄의 번호 */
export const rememberedChecks = () => read().ids;
/** 카트 화면의 지금 체크를 그대로 기억한다 */
export const rememberChecks = ids => write({ ids: [...ids], opened: true });
/** 로그인할 때: 앞사람이나 지난번 로그인의 체크를 지운다 */
export const forgetChecks = () => write(EMPTY);
