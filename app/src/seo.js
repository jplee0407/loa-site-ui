// 검색 노출(SEO·GEO, NFR-01) — 화면마다 제목·설명·대표 주소·로봇 규칙·구조화 데이터를 넣는다
// - 공개 화면(meta.public)만 검색에 노출. 회원·관리자·로그인·검색 결과 화면은 noindex (NFR-05)
// - 운영 주소(VITE_SITE_URL)가 없으면 = 테스트 사이트 → 모든 화면 noindex (테스트 사이트가 검색에 잡히지 않게)
// - 운영(Spring 등)에서도 같은 값(제목·설명·JSON-LD)을 서버가 HTML에 넣어 주면 된다 (docs/dev/seo.md)
export const SITE_NAME = 'LOAHUB';
export const SITE_TITLE = 'LOAHUB | LOA 참조권 구매';
export const SITE_DESC =
  '화평법(K-REACH) 공동제출 등록신청자료의 LOA 참조권을 물질별로 검색하고, 온라인으로 견적서를 받아 구매 신청하는 ㈜티오이십일의 LOA 참조권 구매 사이트입니다.';
export const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, '');
export const INDEXABLE = !!SITE_URL;
const BASE = import.meta.env.BASE_URL || '/';

function meta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (content == null) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}
function link(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}
function jsonLd(list) {
  document.head.querySelectorAll('script[data-seo]').forEach(s => s.remove());
  (list || []).filter(Boolean).forEach(o => {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.setAttribute('data-seo', '');
    s.textContent = JSON.stringify(o).replace(/</g, '\\u003c');
    document.head.appendChild(s);
  });
}
// 앱 안 경로('/guide/loa') → 운영 전체 주소
export function absUrl(path) {
  const p = path === '/' ? '/' : String(path).replace(/\/+$/, '');
  return SITE_URL ? SITE_URL + BASE.replace(/\/$/, '') + p : '';
}

export const ORG_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: '㈜티오이십일 (TO21)',
  alternateName: ['티오이십일', 'TO21'],
  url: 'https://www.to21.co.kr/',
  description: '화학물질 규제 대응(화평법·REACH) 컨설팅 전문 기업'
};
export function siteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'LOA 참조권 구매',
    url: absUrl('/') || undefined,
    inLanguage: 'ko-KR',
    description: SITE_DESC,
    publisher: { '@type': 'Organization', name: '㈜티오이십일' },
    potentialAction: SITE_URL
      ? {
          '@type': 'SearchAction',
          target: absUrl('/search') + '?q={search_term_string}',
          'query-input': 'required name=search_term_string'
        }
      : undefined
  };
}

// 화면이 바뀔 때마다(router.afterEach) 기본값을 넣고, 화면이 자세한 값을 알면 setPageSeo 로 덮어쓴다
export function applyRouteSeo(to) {
  const m = to.meta || {};
  setPageSeo({
    title: m.seoTitle || m.title,
    description: m.desc,
    index: !!m.public,
    path: to.path,
    jsonld: to.name === 'home' ? [siteLd(), ORG_LD] : []
  });
}
export function setPageSeo({ title, description, index, path, jsonld, type }) {
  const full = title && title !== SITE_TITLE ? `${title} | ${SITE_NAME}` : SITE_TITLE;
  document.title = full;
  const desc = description || SITE_DESC;
  meta('name', 'description', desc);
  const robots = INDEXABLE && index !== false && index !== undefined ? 'index,follow' : 'noindex,nofollow';
  if (index !== undefined) meta('name', 'robots', robots);
  const url = index && path ? absUrl(path) : '';
  link('canonical', url);
  meta('property', 'og:site_name', SITE_NAME);
  meta('property', 'og:locale', 'ko_KR');
  meta('property', 'og:type', type || 'website');
  meta('property', 'og:title', full);
  meta('property', 'og:description', desc);
  meta('property', 'og:url', url || null);
  if (jsonld !== undefined) jsonLd(jsonld);
}
