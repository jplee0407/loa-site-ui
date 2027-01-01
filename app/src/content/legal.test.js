import { describe, it, expect } from 'vitest';
import { termsPage, privacyPage, termsArticles, privacyArticles } from './legal';

const textOf = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
const articleCount = (html, cls) => html.split(`class="${cls}"`).length - 1;

describe('약관 원본은 하나 (FR-11)', () => {
  it.each([
    ['이용약관', termsPage, termsArticles, 25],
    ['개인정보처리방침', privacyPage, privacyArticles, 15]
  ])('%s: 가입 화면의 조항이 전문과 글자까지 같다', (_name, page, articles, count) => {
    expect(articleCount(page, 'lg-art')).toBe(count);
    expect(articleCount(articles, 'tb-art')).toBe(count);
    const articlesInPage = page
      .slice(page.indexOf('<section class="lg-art"'))
      .replace(/<p class="lg-mask">.*?<\/p>/s, '');
    expect(textOf(articles)).toBe(textOf(articlesInPage));
  });
  it('가입 화면에는 인쇄 단추, 목차, id 를 넣지 않는다', () => {
    for (const articles of [termsArticles, privacyArticles]) {
      expect(articles).not.toMatch(/<button|lg-toc|<h1| id="/);
    }
  });
});
