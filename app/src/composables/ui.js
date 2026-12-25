// 알림·확인 공통 (화면 전역)
import { reactive } from 'vue';
import { withTeamMail } from './teamMail';
export const ui = reactive({ toast: null, toastErr: false });
let timer;
export function toast(msg, err = false) {
  ui.toast = msg;
  ui.toastErr = err;
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      ui.toast = null;
    },
    err ? 4500 : 2800
  );
}
// 업무 오류(BizError·서버가 보낸 안내, code 있음)는 그 문구를, 예상하지 못한 오류(통신 장애 등)는 공통 안내 문구를 보여 준다. 자세한 내용은 개발자 도구(콘솔)에
const SYS_ERR =
  '일시적인 오류로 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 {대표이메일} 로 문의해 주세요.';
export function errMsg(e) {
  if (e && e.code && e.message) return e.message;
  console.error(e);
  return withTeamMail(SYS_ERR);
}
export async function run(fn, okMsg) {
  try {
    const r = await fn();
    if (okMsg) toast(okMsg);
    return r;
  } catch (e) {
    toast(errMsg(e), true);
    throw e;
  }
}
