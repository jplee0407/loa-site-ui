# 단계 ① 화면 자동 테스트 (로컬 데이터 모드). 실행: npm run build && npx vite preview --port 4173 → python3 tests/e2e_phase1.py
import asyncio, json, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''):
    R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def admin_login(pg, uid):
    await pg.goto(U + 'admin/login'); await pg.wait_for_timeout(500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await pg.wait_for_timeout(700)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await pg.wait_for_url(lambda u: 'login' not in u); await pg.wait_for_timeout(500)
async def member_login(pg):
    await pg.goto(U + 'login'); await pg.wait_for_timeout(500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await pg.wait_for_timeout(900)
async def detail_text(pg, q):
    await pg.goto(U + 'search?q=' + q); await pg.wait_for_timeout(700); await pg.click('#results tbody tr >> nth=0 >> .btn'); await pg.wait_for_timeout(800); return await pg.inner_text('.modal')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900})
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local')}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await pg.wait_for_timeout(500)
        await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loa.notice')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(900)
        # 공지 팝업은 게시 기간(시험 데이터 12-10~12-21) 안에서만 뜬다 → 날짜를 고정한 따로 창에서 확인 (오늘 날짜에 따라 결과가 바뀌지 않게, 12-22)
        c2 = await b.new_context(viewport={'width': 1400, 'height': 900}); await c2.add_init_script("try{localStorage.setItem('loa.datamode','local')}catch(e){}")
        p2 = await c2.new_page(); await p2.clock.set_fixed_time('2026-12-20T10:00:00'); await p2.goto(U); await p2.wait_for_timeout(1200)
        ok('TC-P-10 공지 팝업 (게시 기간 안)', len(await p2.query_selector_all('#notice-layer .notice')) >= 1); await c2.close()
        ok('로고', await pg.query_selector('#site-head .brand-icon') is not None)
        await pg.goto(U + 'search?q=' + '7440-02-0; 108-88-3; 7664-93-9'); await pg.wait_for_timeout(800)
        ok('TC-P-01', len(await pg.query_selector_all('#results tbody tr .btn')) == 2 and '검색 결과 없음' in await pg.inner_text('#results'))
        await pg.click('#results tbody tr >> nth=0 >> .btn'); await pg.wait_for_timeout(600)
        ok('TC-P-03', '회원만 볼 수 있습니다' in await pg.inner_text('.modal .mbody'))
        await member_login(pg); ok('TC-A-01', '홍길동 님' in await pg.inner_text('.head-nav'))
        t = await detail_text(pg, '7440-02-0'); ok('TC-P-04', '합계' in t and '100,000' in t, '(수입인지 100,000원 포함)')
        await pg.goto(U + 'admin/seller'); await pg.wait_for_timeout(600); ok('TC-A-03', '/admin/login' in pg.url)
        await admin_login(pg, 'kim'); ok('TC-A-04', '/admin' in pg.url and 'login' not in pg.url)
        await pg.goto(U + 'admin/seller'); await pg.wait_for_timeout(800); ok('TC-A-06', await pg.is_disabled('#sform .btn.primary'))
        await pg.click('.a-head a'); await pg.wait_for_timeout(500)
        await admin_login(pg, 'lead'); await pg.goto(U + 'admin/seller'); await pg.wait_for_timeout(800)
        await pg.fill('#s-tel', '02-6005-1201'); await pg.click('#sform .btn.primary'); await pg.wait_for_timeout(1000)
        ok('TC-A-07', '대표 전화' in await pg.inner_text('#s-hist'))
        await pg.goto(U + 'admin/quote-setting'); await pg.wait_for_timeout(800)
        await pg.fill('#q-st-MEDIUM', '120000'); await pg.click('#qform .btn.primary'); await pg.wait_for_timeout(1000)
        await pg.goto(U + ''); await pg.wait_for_timeout(900); ok('TC-P-09', 'Tel. 02-6005-1201' in await pg.inner_text('#site-foot'))
        await member_login(pg); t = await detail_text(pg, '7440-02-0'); ok('TC-P-07', '120,000' in t)
        audit = json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_audit_log')"))['rows']; mails = json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_mail_log')"))['rows']
        ok('TC-00-06', any(r['action_cd'] == 'LOGIN' for r in audit) and any(r['action_cd'] == 'UPDATE' for r in audit), f'({len(audit)}건)')
        ok('TC-A-04 메일 기록', any(m['mail_kind_cd'] == 'AUTH_CODE' for m in mails))
        ok('페이지 오류 없음', not errs, errs[:2]); await b.close()
    bad = [t for t, s in R if not s]; print('결과:', len(R) - len(bad), '/', len(R), '통과'); sys.exit(1 if bad else 0)
asyncio.run(main())
