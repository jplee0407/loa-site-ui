# 관리자 화면 자동 테스트 (로컬 데이터 모드): 권한별 동작 + 관리자 설정이 구매자 화면에 반영되는지
import asyncio, sys, os
GH = os.environ.get('GH_LAG')  # 값이 있으면 GitHub 저장소 흉내(읽기 지연 초)로 실행
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/loa-site-ui/app/'
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
async def admin_login(pg, uid, pw='test1234!'):
    await pg.evaluate("sessionStorage.clear()")
    await pg.goto(U + '#/admin/login'); await W(pg, 500)
    await pg.fill('#alogin input[autocomplete=username]', uid); await pg.fill('#apw', pw); await pg.click('#alogin .btn.primary'); await W(pg, 700)
    if await pg.query_selector('.tcode'):
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 900)
async def member_login(pg):
    await pg.evaluate("sessionStorage.clear()")
    await pg.goto(U + '#/login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
async def detail(pg, q):
    await pg.goto(U + '#/search?q=' + q); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); return await pg.inner_text('.modal')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        if GH:
            sys.path.insert(0, os.path.dirname(__file__)); from fakegh import FakeGH; g = FakeGH(os.environ.get('GH_DATA', '../data'), float(GH)); await c.route('https://api.github.com/**', g.handle)
        await c.add_init_script(("try{localStorage.setItem('loa.ghtoken','fake');localStorage.removeItem('loa.datamode');" if GH else "try{localStorage.setItem('loa.datamode','local');") + "Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")

        # ── 준비: 회원이 구매신청(날인본 업로드)까지 진행 + 비판매 문의
        await member_login(pg)
        await detail(pg, '7440-02-0'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await detail(pg, '71-43-2'); await pg.click('.modal [data-act=ask]'); await W(pg, 900)
        await pg.goto(U + '#/cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1200)
        async with pg.expect_download(timeout=90000) as d: await pg.click('#pdf')
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.primary'); await W(pg, 500)
        await pg.set_input_files('#upf', {'name': 'signed.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 signed'}); await pg.click('.modal footer .btn.primary'); await W(pg, 1500)
        ok('준비: 구매신청 접수', '업로드 완료' in await pg.inner_text('body'))

        # ── 실무 담당자(STAFF) 권한
        await admin_login(pg, 'kim'); ok('TC-A-01 실무 담당자 로그인(2단계 인증)', '/admin/requests' in pg.url, pg.url)
        await W(pg, 600); n = len(await pg.query_selector_all('#g tbody tr .owner-sel'))
        ok('TC-A-02 구매요청 목록 표시', n >= 1, n)
        ok('TC-A-02 STAFF 담당자 변경 불가', n >= 1 and await pg.is_disabled('#g tbody tr .owner-sel >> nth=0'))
        await pg.goto(U + '#/admin/seller'); await W(pg); ok('TC-A-13 STAFF 판매자 정보 저장 불가', await pg.is_disabled('#sform .btn.primary'))
        await pg.goto(U + '#/admin/admins'); await W(pg); ok('TC-A-10 STAFF 계정 추가 불가', await pg.is_disabled('#new') and await pg.query_selector('#lead-note') is not None)
        await pg.goto(U + '#/admin/inquiries'); await W(pg); ok('TC-A-05 문의 이력', '71-43-2' in await pg.inner_text('#g'))
        await pg.goto(U + '#/admin/quotes'); await W(pg); ok('TC-A-03 견적발급 이력', 'Q-' in await pg.inner_text('#g'))

        # ── 본부장/팀장(LEAD) 권한
        await admin_login(pg, 'lead')
        await pg.goto(U + '#/admin/requests'); await W(pg); ok('TC-A-02 LEAD 담당자 변경 가능', not await pg.is_disabled('#g tbody tr .owner-sel >> nth=0'))
        await pg.click('#g tbody tr >> nth=0 >> a'); await W(pg, 1200); ok('TC-A-02-1 구매요청 상세', 'A-' in await pg.inner_text('main') and '/admin/requests/' in pg.url)
        opts = await pg.eval_on_selector_all('#owner option', 'o=>o.map(x=>x.value)'); cur = await pg.eval_on_selector('#owner', 'e=>e.value')
        nxt = [v for v in opts if v and v != cur][0]; await pg.select_option('#owner', nxt); await pg.click('#owner-save'); await W(pg, 1200)
        await pg.goto(U + '#/admin/mails'); await W(pg); ok('TC-A-09 담당자 지정 메일 기록', '담당자' in await pg.inner_text('#g'))

        # 상품: 가격 변경 → 구매자 상세 반영, 가격 이력
        await pg.goto(U + '#/admin/products/1'); await W(pg, 1200)
        inp = pg.locator('#prices input[data-item]').first; await inp.fill('1234567'); await pg.click('#c-price .btn.primary, button:has-text("가격 저장") >> nth=0'); await W(pg, 1200)
        await pg.goto(U + '#/admin/products'); await W(pg); await pg.click('[data-hist="1"]'); await W(pg, 800); ok('TC-A-04 가격 변경 이력', '1,234,567' in await pg.inner_text('.modal'))
        await pg.click('.modal footer .btn >> nth=-1'); await W(pg, 300)
        # 판매중지 → 구매자 검색에서 판매중지 표시
        await pg.goto(U + '#/admin/products/2'); await W(pg, 1200); await pg.click('#p-toggle'); await W(pg, 1200); ok('TC-A-04-1 판매중지 전환', '판매중지' in await pg.inner_text('#p-st'))

        # 공지: 회원 대상 팝업 등록 → 비회원 목록엔 없음, 회원은 팝업
        await pg.goto(U + '#/admin/notices'); await W(pg); await pg.click('#new'); await W(pg, 400)
        await pg.fill('#n-title', '[테스트] 회원 전용 팝업 공지'); await pg.fill('#n-content', '회원에게만 보이는 공지입니다.'); await pg.select_option('#n-target', 'MEMBER'); await pg.check('#npop'); await pg.click('#n-save'); await W(pg, 1200)
        ok('TC-A-07 공지 등록', '회원 전용 팝업' in await pg.inner_text('#g'))

        # 견적서 양식: 담당자 이름 바꾸기 → 견적서 반영 (판매자 정보 수정 포함)
        await pg.goto(U + '#/admin/seller'); await W(pg); ok('TC-A-13 LEAD 판매자 정보 저장 가능', not await pg.is_disabled('#sform .btn.primary'))
        await pg.fill('#s-tel', '02-9999-0000'); await pg.click('#sform .btn.primary'); await W(pg, 1200); ok('TC-A-13 판매자 정보 변경 이력', '전화' in await pg.inner_text('#s-hist'))

        # 관리자 계정: 추가 → 잠김 해제
        await pg.goto(U + '#/admin/admins'); await W(pg); await pg.click('#new'); await W(pg, 400)
        await pg.fill('#ad-id', 'choi'); await pg.fill('#ad-name', '최실무'); await pg.fill('#ad-email', 'choi@test.co.kr')
        if await pg.query_selector('#ad-pw'): await pg.fill('#ad-pw', 'test1234!')
        await pg.click('#ad-save'); await W(pg, 1200); ok('TC-A-10 계정 추가', 'choi' in await pg.inner_text('#g'))
        await pg.click('[data-unlock="park"]'); await W(pg, 1200); ok('TC-A-10 잠김 해제', '잠김' not in (await pg.inner_text('#g tbody tr:has-text("park")')))

        # 양식: 새 버전 저장
        await pg.goto(U + '#/admin/forms'); await W(pg, 1000); v1 = await pg.inner_text('#f-ver'); await pg.click('#f-save'); await W(pg, 1500); v2 = await pg.inner_text('#f-ver')
        ok('TC-A-08 양식 새 버전', v1 != v2, v1 + '→' + v2)

        # 엑셀 양식 내려받기
        async with pg.expect_download(timeout=30000) as d: await pg.goto(U + '#/admin/product-excel'); await W(pg, 800); await pg.click('#xtpl')
        ok('TC-A-04-2 엑셀 양식', (await d.value).suggested_filename.endswith('.xlsx'))
        await pg.goto(U + '#/admin/members'); await W(pg); ok('TC-A-06 회원 목록', 'hong01' in await pg.inner_text('#g'))
        await pg.goto(U + '#/admin/audit'); await W(pg); t = await pg.inner_text('main'); ok('TC-A-11 감사로그(담당자 변경·상품 수정)', '담당자' in t and ('상품' in t or '가격' in t))

        # ── 구매자 화면 반영 확인
        await member_login(pg)
        txt = await detail(pg, '7440-02-0'); ok('반영: 관리자 가격 → 구매자 상세', '1,234,567' in txt)
        await pg.goto(U + '#/search?q=108-88-3'); await W(pg); ok('반영: 판매중지 상품은 검색 안 됨', len(await pg.query_selector_all('#results tbody tr .btn')) == 0)
        await pg.goto(U + '#/'); await W(pg, 1200); ok('반영: 회원 전용 팝업 공지', '회원 전용 팝업' in await pg.inner_text('body'))
        await pg.goto(U + '#/terms'); await W(pg); ok('반영: 판매자 전화번호(바닥글)', '02-9999-0000' in await pg.inner_text('footer'))
        await pg.evaluate("sessionStorage.clear()"); await pg.goto(U + '#/notices'); await W(pg); ok('반영: 비회원은 회원 공지 안 보임', '회원 전용 팝업' not in await pg.inner_text('main'))
        # 새로 추가한 관리자 로그인
        await admin_login(pg, 'choi'); ok('반영: 새 관리자 로그인', '/admin/requests' in pg.url, pg.url)

        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    f = [t for t, c in R if not c]; print(f'\n{len(R) - len(f)}/{len(R)} 통과', f)
asyncio.run(main())
