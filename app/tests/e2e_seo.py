# 검색 노출(SEO·GEO, NFR-01) + 검색 차단(NFR-05) 자동 테스트. 실행: npm run build && npx vite preview --port 4173 → python tests/e2e_seo.py
import asyncio, sys, json, re, urllib.request, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(name, cond, info=''):
    R.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f'  {info}'))

async def meta(pg, sel):
    el = await pg.query_selector(sel); return await el.get_attribute('content') if el else None

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); ctx = await br.new_context()
        await ctx.add_init_script("localStorage.setItem('loa.datamode','local')")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await pg.wait_for_timeout(800)
        ok('TC-SEO-01 첫 화면 제목·설명', await pg.title() == 'LOAHUB | LOA 참조권 구매' and '참조권' in (await meta(pg, 'meta[name="description"]') or ''), await pg.title())
        lds = [json.loads(x) for x in await pg.eval_on_selector_all('script[type="application/ld+json"]', 'els => els.map(e => e.textContent)')]
        ok('TC-SEO-02 첫 화면 구조화 데이터(WebSite·Organization)', {l['@type'] for l in lds} >= {'WebSite', 'Organization'}, lds)
        ok('TC-SEO-03 테스트 사이트는 noindex', (await meta(pg, 'meta[name="robots"]')) == 'noindex,nofollow')
        await pg.click('a.guide-link'); await pg.wait_for_timeout(600)
        ok('TC-SEO-04 이용 안내 의미 있는 주소·제목', pg.url.endswith('/guide/loa') and 'LOA 참조권이란?' in await pg.title() and 'Letter of Access' in await pg.inner_text('main'), pg.url)
        await pg.goto(U + 'guide/faq'); await pg.wait_for_timeout(700)
        lds = [json.loads(x) for x in await pg.eval_on_selector_all('script[type="application/ld+json"]', 'els => els.map(e => e.textContent)')]
        ok('TC-SEO-05 자주 묻는 질문 FAQPage 구조화 데이터', lds and lds[0]['@type'] == 'FAQPage' and len(lds[0]['mainEntity']) >= 5, lds)
        await pg.goto(U + 'notices/10'); await pg.wait_for_timeout(700)
        ok('TC-SEO-06 공지 상세: 공지 제목이 페이지 제목', (await pg.title()).startswith('연말 견적·구매신청 처리 일정 안내'), await pg.title())
        await pg.goto(U + '#/notices'); await pg.wait_for_timeout(700)
        ok('TC-SEO-07 예전 # 주소는 새 주소로 바뀜', pg.url.endswith('/notices') and '#' not in pg.url, pg.url)
        await pg.goto(U + 'no-such-page'); await pg.wait_for_timeout(600)
        ok('TC-SEO-08 없는 주소 → 안내 화면', '페이지를 찾을 수 없습니다' in await pg.inner_text('main'))
        # 검색 차단 (NFR-05): 비회원(=검색 로봇)에게 회원·관리자 화면과 가격이 보이지 않는다
        await pg.goto(U + 'mypage'); await pg.wait_for_timeout(600)
        ok('TC-SEO-09 비회원 마이페이지 → 로그인 화면', '/login' in pg.url, pg.url)
        await pg.goto(U + 'admin/members'); await pg.wait_for_timeout(600)
        ok('TC-SEO-10 비회원 관리자 화면 → 관리자 로그인', '/admin/login' in pg.url, pg.url)
        ok('TC-SEO-11 로그인 화면은 noindex', (await meta(pg, 'meta[name="robots"]')) == 'noindex,nofollow')
        await pg.goto(U + 'search?q=7440-02-0'); await pg.wait_for_timeout(800)
        txt = await pg.inner_text('main')
        ok('TC-SEO-12 비회원 검색 결과에 금액 없음', '7440-02-0' in txt and not re.search(r'\d{1,3}(,\d{3})+\s*원|€|\$', txt), txt[:200])
        await pg.click('#results tbody tr >> nth=0 >> .btn'); await pg.wait_for_timeout(700)
        mt = await pg.inner_text('.modal')
        ok('TC-SEO-13 비회원 물질 상세: 금액 대신 로그인 안내', '로그인' in mt and not re.search(r'\d{1,3}(,\d{3})+\s*원', mt), mt[:200])
        rb = urllib.request.urlopen(U + 'robots.txt').read().decode()
        ok('TC-SEO-14 테스트 사이트 robots.txt 전체 차단', 'Disallow: /' in rb, rb)
        llms = urllib.request.urlopen(U + 'llms.txt').read().decode()
        ok('TC-SEO-15 AI 검색용 llms.txt', 'LOA' in llms and 'guide/faq' in llms and not re.search(r'\d[\d,]*\s*원', llms))
        ok('TC-SEO-16 화면 오류 없음', not errs, errs)
        await br.close()
    n = sum(1 for _, c in R if c); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
