// 신청서 미리보기에서 고르는 6가지: 화산협·비화산협 × 후발등록·톤수 상향·용도 추가 (FR-49, FR-63)
import { regFullNm } from './order';

/** @param {boolean} kcia @param {string} reg @returns {string} */
export const caseValue = (kcia, reg) => (kcia ? 'KCIA' : 'TO21') + ':' + reg;
/** @param {string} value @returns {{kcia: boolean, reg: 'NEW' | 'UP' | 'ADD'}} */
export function previewCase(value) {
  const [org, reg] = value.split(':');
  return { kcia: org === 'KCIA', reg: /** @type {'NEW' | 'UP' | 'ADD'} */ (reg) };
}
export const PREVIEW_CASES = [
  { title: '화산협 양식', kcia: true },
  { title: '비화산협(티오이십일) 양식', kcia: false }
].map(({ title, kcia }) => ({
  title,
  cases: ['NEW', 'UP', 'ADD'].map(reg => ({
    value: caseValue(kcia, reg),
    reg,
    label: (kcia ? '화산협 · ' : '비화산협 · ') + regFullNm(reg)
  }))
}));
