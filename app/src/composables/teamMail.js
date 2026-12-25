// 대표 이메일 (FR-73): 판매자 정보에 저장된 값을 화면 문구(이용 안내, 오류 안내)에 함께 쓴다.
// 처음 값은 판매자 정보를 아직 못 읽었을 때만 쓴다. 대표 이메일을 바꾸면 이 값과 service-down.html, seo-files.mjs도 고친다(docs/todo.md).
import { ref } from 'vue';
export const teamMail = ref('kreach@to21.co.kr');
export function keepTeamMail(seller) {
  if (seller && seller.email) teamMail.value = seller.email;
  return seller;
}
// 문구 안의 {대표이메일}을 실제 주소로 바꾼다
export const withTeamMail = text => text.replaceAll('{대표이메일}', teamMail.value);
