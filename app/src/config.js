// 테스트 단계 설정. 운영에서는 DATA_MODE='rest' 와 API_BASE 만 바꾸면 된다 (NFR-11)
export const DATA_REPO = { owner: 'jplee0407', repo: 'loa-site-data', branch: 'main', dir: '' };
export const API_BASE = '/api'; // 운영 Spring Boot REST

const LS = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch (e) {
    return null;
  }
};
export const TOKEN_KEY = 'loa.ghtoken';
export const MODE_KEY = 'loa.datamode';
export function getToken() {
  return LS(TOKEN_KEY) || '';
}
export function setToken(t) {
  LS(TOKEN_KEY, t ? t.trim() : null);
}
// 데이터 모드: github(토큰으로 읽기·쓰기) / readonly(토큰 없음, 읽기만) / local(브라우저 저장, 개발·자동 테스트용) / rest(운영)
export function dataMode() {
  const forced =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_DATA_MODE) || LS(MODE_KEY);
  if (forced) return forced;
  return getToken() ? 'github' : 'readonly';
}
export function setDataMode(m) {
  LS(MODE_KEY, m || null);
}
/** 서버(REST)에 연결해 쓰는지 */
export const usesServer = () => dataMode() === 'rest';
// 테스트 버전 전용 안내(테스트 계정·메일 대신 보여 주는 인증코드·데이터 연결 등)를 보일지.
// 서버에 연결하면 숨기고, 노트북에서 띄울 때(.env.server)만 VITE_TEST_UI=on 으로 보인다
const TEST_UI = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_TEST_UI;
export const IS_TEST = usesServer() ? TEST_UI === 'on' : TEST_UI !== 'off';
