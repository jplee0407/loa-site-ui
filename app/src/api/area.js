// 지금 화면이 관리자 칸인지 회원 칸인지 (NFR-12). 한 브라우저에서 관리자와 회원 로그인을 따로 유지한다
/** @param {string} path 라우터 주소(/admin/...) @returns {'ADMIN' | 'MEMBER'} */
export const areaOf = path => (/^\/admin(\/|$)/.test(path) ? 'ADMIN' : 'MEMBER');

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
let area = areaOf(location.pathname.slice(base.length));

export const loginArea = () => area;
/** 화면을 옮길 때 라우터가 부른다. @param {string} path */
export const setLoginArea = path => {
  area = areaOf(path);
};
