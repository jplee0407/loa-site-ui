// 화면을 여는 동안 마우스를 도는 모양으로 (FR-77): 화면을 옮기거나 [새로고침]을 누른 때부터 자료를 모두 받을 때까지
// 입력하는 중의 확인이나 저장처럼 화면을 여는 일이 아닌 요청에는 바꾸지 않는다
const BUSY_CLASS = 'is-busy';
const AT_LEAST = 300; // 너무 빨리 끝나 깜빡이지 않게 두는 시간(ms)
let opening = false, // 화면을 여는 중
  moving = false, // 라우터가 화면을 옮기는 중
  waiting = 0, // 아직 답을 받지 못한 요청 수
  startedAt = 0,
  timer;

/** 여는 일이 끝났으면 원래 모양으로. 받은 자료로 이어서 요청하는 화면이 있어 잠깐 뒤에 한 번 더 본다 */
function settle() {
  clearTimeout(timer);
  if (!opening || moving || waiting) return;
  timer = setTimeout(
    () => {
      opening = false;
      document.documentElement.classList.remove(BUSY_CLASS);
    },
    Math.max(60, startedAt + AT_LEAST - Date.now())
  );
}
/** 화면을 새로 열기 시작함 */
export function startOpening() {
  opening = true;
  startedAt = Date.now();
  document.documentElement.classList.add(BUSY_CLASS);
  settle();
}
/** 자료 요청을 센다. 실패해도 끝난 것으로 본다 @template T @param {Promise<T>} request @returns {Promise<T>} */
export async function countRequest(request) {
  waiting++;
  clearTimeout(timer);
  try {
    return await request;
  } finally {
    waiting--;
    settle();
  }
}
/** 다른 화면으로 옮길 때마다. 같은 화면에서 찾기 조건만 바뀌는 것은 빼고 센다 @param {import('vue-router').Router} router */
export function useBusyCursor(router) {
  const arrived = () => {
    moving = false;
    settle();
  };
  router.beforeEach((to, from) => {
    if (from.matched.length && to.path === from.path) return;
    moving = true;
    startOpening();
  });
  router.afterEach(arrived);
  router.onError(arrived);
}
