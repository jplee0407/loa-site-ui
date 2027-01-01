// 빌드 뒤 검색 노출 파일 만들기 (npm run build 가 자동 실행, NFR-01·NFR-05)
//   robots.txt  : 운영 주소(VITE_SITE_URL)가 있으면 공개 화면만 허용, 없으면(테스트) 전체 차단
//   sitemap.xml : 공개 화면 + 이용 안내 + 공지(전체 공개만) — 운영 주소가 있을 때만
//   llms.txt    : AI 검색(GEO)용 사이트 요약
//   404.html    : GitHub Pages 에서 /notices/3 같은 주소로 바로 들어와도 앱이 뜨도록 (운영 서버는 rewrite 설정)
//   .prerender-routes.json : 미리 만들 화면 목록 (scripts/prerender.py 가 읽고 지움)
// 운영(Spring)에서는 같은 규칙으로 서버가 robots.txt·sitemap.xml 을 만든다 (docs/dev/seo.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from '../src/content/guide.js';
const here = path.dirname(fileURLToPath(import.meta.url)),
  dist = path.join(here, '..', process.env.LOA_OUT_DIR || 'dist');
// 개발서버(VITE_DEV_SITE=on)는 운영 주소가 있어도 검색을 모두 막는다
const DEV = process.env.VITE_DEV_SITE === 'on';
const SITE = DEV ? '' : (process.env.VITE_SITE_URL || '').replace(/\/+$/, '');
const BASE = process.env.VITE_BASE || '/loa-site-ui/app/';
const abs = p => SITE + BASE.replace(/\/$/, '') + p;

// 공지: 테스트 DB(../../loa-site-data)가 있으면 그것, 없으면 초기 데이터(../../data)
// 운영에는 시험 공지 주소를 넣지 않는다. 운영 공지는 서버가 만드는 sitemap 에서 더한다 (docs/dev/seo.md)
function notices() {
  if (SITE || DEV) return [];
  for (const d of [path.join(here, '..', '..', '..', 'loa-site-data'), path.join(here, '..', '..', 'data')]) {
    const f = path.join(d, 'tb_notice.json');
    if (fs.existsSync(f))
      return JSON.parse(fs.readFileSync(f, 'utf8')).rows.filter(n => n.del_yn === 'N' && n.target_cd === 'ALL');
  }
  return [];
}
const today = new Date().toISOString().slice(0, 10);
const routes = [
  { p: '/', pri: '1.0', freq: 'weekly' },
  ...GUIDES.map(g => ({ p: '/guide/' + g.slug, pri: '0.8', freq: 'monthly' })),
  { p: '/notices', pri: '0.6', freq: 'weekly' },
  ...notices().map(n => ({
    p: '/notices/' + n.notice_id,
    pri: '0.5',
    freq: 'monthly',
    mod: String(n.upd_dt || n.reg_dt || '').slice(0, 10)
  })),
  { p: '/terms', pri: '0.2', freq: 'yearly' },
  { p: '/privacy', pri: '0.2', freq: 'yearly' }
];
// 검색 차단 경로 (회원·관리자·로그인·검색 결과) — 화면에도 noindex 가 들어 있다
const PRIVATE = [
  'admin',
  'login',
  'signup',
  'find',
  'cart',
  'application',
  'mypage',
  'myinfo',
  'connect',
  'search',
  'todo'
];

const out = (name, text) => fs.writeFileSync(path.join(dist, name), text);
if (!fs.existsSync(dist)) {
  console.error('dist 가 없습니다. 먼저 vite build');
  process.exit(1);
}
if (SITE) {
  out(
    'robots.txt',
    [
      'User-agent: *',
      'Allow: ' + BASE,
      ...PRIVATE.map(p => 'Disallow: ' + BASE + p),
      '',
      'Sitemap: ' + abs('/sitemap.xml'),
      ''
    ].join('\n')
  );
  out(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      routes
        .map(
          r =>
            `  <url><loc>${abs(r.p)}</loc><lastmod>${r.mod || today}</lastmod><changefreq>${r.freq}</changefreq><priority>${r.pri}</priority></url>`
        )
        .join('\n') +
      '\n</urlset>\n'
  );
} else {
  out('robots.txt', 'User-agent: *\nDisallow: /\n'); // 테스트 사이트: 검색 차단
  fs.rmSync(path.join(dist, 'sitemap.xml'), { force: true });
}
const link = p => (SITE ? abs(p) : BASE.replace(/\/$/, '') + p);
out(
  'llms.txt',
  [
    '# LOAHUB — LOA 참조권 구매',
    '',
    '> 화평법(K-REACH) 공동제출 등록신청자료의 LOA(Letter of Access) 참조권을 물질별로 검색하고, 온라인으로 견적서를 받아 구매 신청하는 사이트입니다. 운영: ㈜티오이십일(TO21, https://www.to21.co.kr/), 문의 kreach@to21.co.kr',
    '',
    '- 물질 검색(CAS 번호·국문/영문 물질명)은 누구나 가능, 금액 확인·견적서 발급·구매신청은 회원 전용입니다.',
    '- 가격 정보와 회원 정보는 공개하지 않습니다.',
    '',
    '## 이용 안내',
    ...GUIDES.map(g => `- [${g.title}](${link('/guide/' + g.slug)}): ${g.desc}`),
    '',
    '## 기타',
    `- [공지사항](${link('/notices')})`,
    `- [이용약관](${link('/terms')})`,
    `- [개인정보처리방침](${link('/privacy')})`,
    ''
  ].join('\n')
);
fs.copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
out('.prerender-routes.json', JSON.stringify(routes.map(r => r.p)));
console.log(
  `검색 노출 파일: robots.txt${SITE ? ', sitemap.xml(' + routes.length + '개 주소)' : ' (테스트: 전체 차단)'}, llms.txt, 404.html`
);
