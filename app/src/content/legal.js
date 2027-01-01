// 이용약관과 개인정보처리방침. 원본은 views/static 의 파일 두 개뿐이며
// 바닥글에서 여는 화면과 가입 화면이 같은 원본을 쓴다 (FR-11)
import termsPage from '@/views/static/terms.html?raw';
import privacyPage from '@/views/static/privacy.html?raw';

/**
 * 전문에서 조항과 시행일만 꺼낸다(인쇄 단추, 제목, 목차는 뺌). 가입 화면의 작은 상자에 쓴다
 * @param {string} page 전문 HTML
 * @returns {string}
 */
export function articlesOnly(page) {
  const articles = page.match(/<section class="lg-art"[\s\S]*?<\/section>/g) || [];
  const dates = page.match(/<p class="lg-date">[\s\S]*?<\/p>/g) || [];
  return [...articles, ...dates]
    .join('')
    .replace(/ id="[^"]*"/g, '') // 가입 화면의 다른 id 와 겹치지 않게
    .replace(/class="lg-art"/g, 'class="tb-art"')
    .replace(/<(\/?)h[34]>/g, '<$1h5>') // 상자 안의 제목은 두 단계 작게
    .replace(/<(\/?)h2>/g, '<$1h4>');
}

export { termsPage, privacyPage };
export const termsArticles = articlesOnly(termsPage);
export const privacyArticles = articlesOnly(privacyPage);
