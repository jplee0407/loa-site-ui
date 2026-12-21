// 휴대폰 판단 (NFR-03: 관리자 화면은 PC 전용). 운영 서버도 같은 규칙으로 막는다 — docs/dev/security.md 12-1
// 화면 폭이 아니라 기기 정보로 판단한다: PC에서 창을 줄여도 휴대폰으로 보지 않게. 태블릿(아이패드, Mobile 없는 안드로이드)은 막지 않는다.
export const PHONE_UA = /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry/i;
export function isPhone(ua, uaData) {
  if (uaData && uaData.mobile === true) return true; // 브라우저가 직접 휴대폰이라고 알려 줌 (Sec-CH-UA-Mobile: ?1)
  return PHONE_UA.test(ua || '');
}
// 지금 브라우저가 휴대폰인지
export const browserIsPhone = () =>
  typeof navigator !== 'undefined' && isPhone(navigator.userAgent, /** @type {any} */ (navigator).userAgentData);
