/** 로그인 뒤 돌아갈 주소. 이 사이트 안의 주소(/로 시작)만 받고, //다른사이트 같은 주소는 home으로 바꾼다 */
export function safeNext(next, home = '/') {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : home;
}
