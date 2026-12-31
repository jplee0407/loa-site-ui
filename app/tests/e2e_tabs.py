# 관리자 대시보드(FR-76)·탭·새로고침(FR-77) 자동 테스트 (로컬 데이터 모드)
import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, ROW_JS, ROWS_JS, HEADS_JS, save_app, pdf_down
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
async def admin_login(pg, uid):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 700)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1200)
async def member_login(pg):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
async def detail(pg, q):
    await pg.goto(U + 'search?q=' + q); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900)
TABS = "() => [...document.querySelectorAll('#atabs .a-tab')].map(t => t.dataset.path.replace(/^.*\\/admin\\//, ''))"
async def menu(pg, text): await pg.click(f'#anav .a-sub a >> text="{text}"', force=True); await W(pg, 900)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        dialogs = []
        async def on_dialog(d):
            if d.type == 'beforeunload': dialogs.append('beforeunload'); await d.accept(); return  # 숨은 탭의 저장 안 한 양식도 창을 떠날 때 지켜 줌
            dialogs.append(d.message); await d.dismiss()
        pg.on('dialog', lambda d: asyncio.ensure_future(on_dialog(d)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")

        # ── 준비: 견적 발급 + 문의 + 구매신청 접수(7440-02-0, 실무 담당자 김담당)
        await member_login(pg)
        await detail(pg, '7440-02-0'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await detail(pg, '71-43-2'); await pg.click('.modal [data-act=ask]'); await W(pg, 300); await pg.click('.modal [data-act=ask-send]'); await W(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        await save_app(pg); await W(pg, 1200)
        async with pg.expect_download(timeout=90000) as d: await pdf_down(pg)
        await d.value; await W(pg, 800); await pg.click('[data-act=upnow]'); await W(pg, 500)
        await pg.set_input_files('#upf', {'name': 'signed.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 signed'}); await pg.click('.modal footer .btn.primary'); await W(pg, 1500)
        ok('준비: 구매신청 접수', '업로드 완료' in await pg.inner_text('body'))

        # ── 대시보드 (FR-76)
        await admin_login(pg, 'kim')
        ok('TC-A-15-01 로그인 후 첫 화면 = 대시보드', '/admin/dashboard' in pg.url and await pg.locator('#dash-cards .dash-card').count() == 3, pg.url)
        nums = {k: (await pg.inner_text(f'#dc-{k} .dc-month')) for k in ('buy', 'quote', 'inquiry')}
        ok('TC-A-15-02 이력 카드 3개: 이번 달 건수', all(int(v) >= 1 for v in nums.values()), nums)
        ok('TC-A-15-03 카드는 견적·구매·문의 순서, 12주 추이 그래프(견적은 시스템·수기 두 선)', await pg.eval_on_selector_all('#dash-cards .dash-card', "e => e.map(c => c.id + c.querySelectorAll('polyline').length).join()") == 'dc-quote2,dc-buy1,dc-inquiry1' and len((await pg.get_attribute('#dc-buy polyline', 'points')).split()) == 12)
        await pg.hover('#dc-quote .dc-chart', position={'x': 300, 'y': 30}); await W(pg, 200)
        tip = await pg.locator('#dc-quote .dc-tip').inner_text() if await pg.locator('#dc-quote .dc-tip').count() else ''
        ok('TC-A-15-04 그래프에 마우스: 주 기간·건수', '~' in tip and '건' in tip and '시스템' in tip and '수기' in tip, tip)
        rows = await pg.eval_on_selector_all('#dash-mine .ag-row', ROWS_JS)
        ok('TC-A-15-05 내 담당 구매요청(김담당)', len(rows) == 1 and 'A-' in rows[0] and '접수완료' in rows[0], rows)
        await pg.click('#dash-mine [data-st=CANCELED]'); await W(pg, 200)
        ok('TC-A-15-06 상태 칩으로 거르기', '담당 중인 구매요청이 없습니다' in await pg.inner_text('#dash-mine'))
        await pg.click('#dash-mine [data-st=""]'); await W(pg, 200); await pg.click('#dash-mine .ag-row >> nth=0 >> a'); await W(pg, 1200)
        ok('TC-A-15-07 줄을 누르면 구매요청 상세(새 탭, 탭 이름에 문서번호)', '/admin/requests/' in pg.url and await pg.locator('#owner').count() == 1 and 'A-' in await pg.inner_text('#atabs .a-tab.on'), await pg.inner_text('#atabs .a-tab.on'))
        await pg.click('#atabs .a-tab-go >> text=대시보드'); await W(pg, 600); await pg.click('#dc-inquiry'); await W(pg, 900)
        ok('TC-A-15-08 카드를 누르면 해당 메뉴', '/admin/inquiries' in pg.url)
        await admin_login(pg, 'lee'); rows = await pg.eval_on_selector_all('#dash-mine .ag-row', ROWS_JS)
        ok('TC-A-15-09 다른 담당자(이담당)에게는 안 보임 · 위 숫자는 같음', not rows and '담당 중인 구매요청이 없습니다' in await pg.inner_text('#dash-mine') and await pg.inner_text('#dc-buy .dc-month') == nums['buy'], rows)
        ok('TC-A-00-01 다른 관리자로 로그인하면 빈 탭에서 시작', await pg.evaluate(TABS) == ['dashboard'], await pg.evaluate(TABS))

        # ── 탭 (FR-77)
        await menu(pg, '상품 목록'); await pg.select_option('#f-k', 'N'); await pg.fill('.gq', '니켈'); await W(pg, 200)
        await menu(pg, '회원 목록'); await pg.evaluate('window.scrollTo(0, 0)')
        await pg.click('#atabs .a-tab-go >> text=상품 목록'); await W(pg, 600)
        ok('TC-A-00-02 탭으로 돌아오면 보던 상태(검색 조건) 유지', await pg.input_value('#f-k') == 'N' and await pg.input_value('.gq') == '니켈')
        await menu(pg, '회원 목록'); await menu(pg, '상품 목록')
        ok('TC-A-00-03 왼쪽 메뉴로 돌아와도 상태 유지', await pg.input_value('#f-k') == 'N')
        await pg.click('#arefresh'); await W(pg, 900)
        ok('TC-A-00-04 [새로고침]: 지금 화면만 새로 읽음', await pg.input_value('#f-k') == '' and await pg.input_value('.gq') == '')
        await pg.select_option('#f-k', 'N'); await W(pg, 200)
        await pg.click('#g .ag-row >> nth=0 >> a'); await W(pg, 1200)  # 화면 안 링크 → 상품 수정
        cas = await pg.input_value('#p-cas'); name = await pg.input_value('#p-name'); tab = (await pg.inner_text('#atabs .a-tab.on .a-tab-go')).strip(); tip = await pg.get_attribute('#atabs .a-tab.on', 'title')
        ok('TC-A-00-16 상품 수정 탭은 상품 + CAS 번호, 마우스를 올리면 전체 물질명', tab == '상품 ' + cas and name in tip and cas in tip, [tab, tip])
        # 실무 담당자에게는 잠긴 칸이므로 입력하지 않고 보이는 글자만 9자리로 바꿔 너비를 잰다
        FILL = "v => [...document.querySelectorAll('#ref-price table input')].map((e, i) => { const old = e.value; e.value = Array.isArray(v) ? v[i] : v; return old })"
        shown = await pg.evaluate(FILL, '999,999,999')
        bad = []
        for w in (1920, 1600, 1481, 1480, 1280, 1000):  # 1480: 나란한 상자가 위아래로 바뀌는 경계
            await pg.set_viewport_size({'width': w, 'height': 900})
            r = await pg.evaluate("() => { const w = [...document.querySelectorAll('#ref-price thead th:not(.sign)')].slice(1).map(e => e.getBoundingClientRect().width); return { same: Math.max(...w.slice(0, 3)) - Math.min(...w.slice(0, 3)) < 1, sum: w[3] > w[2], cut: [...document.querySelectorAll('#ref-price table input')].some(e => e.scrollWidth > e.clientWidth) } }")
            if not r['same'] or not r['sum'] or r['cut']: bad.append([w, r])
        ok('TC-A-04-1 협의체 참조권 ①②③ 칸은 같은 너비, 합계는 더 길게, 9자리가 잘리지 않음', not bad, bad)
        await pg.set_viewport_size({'width': 1400, 'height': 900})
        await pg.evaluate(FILL, shown)
        await pg.click('.btns a.btn >> text=목록') if await pg.locator('.btns a.btn >> text=목록').count() else await pg.goto(U + 'admin/products')
        await W(pg, 900)
        # 상품 목록 탭이 이미 있는데 화면 안 링크로 오면 새로 읽음(저장 직후 최신 내용) — 목록 링크가 없으면 주소 이동으로 확인
        ok('TC-A-00-05 화면 안 링크로 오면 새로 읽음', await pg.input_value('#f-k') == '')
        # 7개 넘기기: 가장 먼저 연 탭(대시보드)이 닫힘
        for t in ['견적발급 이력', '문의 이력', '공지 관리', '환율 관리', '감사로그']: await menu(pg, t)
        tabs = await pg.evaluate(TABS)
        ok('TC-A-00-06 탭은 7개까지, 넘으면 가장 먼저 연 탭 자동 닫기 + 안내', len(tabs) == 7 and 'dashboard' not in tabs and tabs[-1] == 'audit', tabs)
        # 저장하지 않은 내용이 있는 탭은 자동으로 닫지 않음 · 탭 전환은 확인 없이
        await menu(pg, '참조권 신청서 양식관리'); await W(pg, 1200)
        await pg.fill('.fe-text >> nth=0', '탭 시험 문단'); await W(pg, 300); first = await pg.input_value('.fe-text >> nth=0')
        n0 = len(dialogs)
        await pg.click('#atabs .a-tab-go >> text=감사로그'); await W(pg, 600)
        ok('TC-A-00-07 저장 안 한 양식에서 탭을 옮겨도 확인 창 없음', len(dialogs) == n0 and '/admin/audit' in pg.url, dialogs[n0:])
        await pg.keyboard.press('Control+z'); await W(pg, 200)
        for t in ['회원 목록', '판매자 정보 관리', '업무메일 이력', '관리자 계정 관리', '견적서 양식 관리', '엑셀 일괄 등록', '개별 상품등록']: await menu(pg, t)
        tabs = await pg.evaluate(TABS)
        ok('TC-A-00-08 저장 안 한 탭(양식관리)은 자동으로 닫지 않음', len(tabs) == 7 and 'forms' in tabs, tabs)
        await pg.click('#atabs .a-tab-go >> text=참조권 신청서 양식관리') if await pg.locator('#atabs .a-tab-go >> text=참조권 신청서 양식관리').count() else await menu(pg, '참조권 신청서 양식관리')
        await W(pg, 600)
        ok('TC-A-00-09 다른 탭의 Ctrl+Z가 양식을 되돌리지 않음 · 입력 내용 유지', await pg.input_value('.fe-text >> nth=0') == first == '탭 시험 문단', first)
        n0 = len(dialogs); await pg.click('#arefresh'); await W(pg, 500)
        ok('TC-A-00-10 저장 안 한 내용이 있으면 [새로고침] 전에 확인(취소하면 그대로)', len(dialogs) == n0 + 1 and await pg.input_value('.fe-text >> nth=0') == '탭 시험 문단')
        n0 = len(dialogs); await pg.click('#atabs .a-tab.on .a-tab-x'); await W(pg, 500)
        ok('TC-A-00-11 저장 안 한 탭을 닫을 때 확인(취소하면 그대로)', len(dialogs) == n0 + 1 and 'forms' in await pg.evaluate(TABS))
        # 닫기: 저장할 것 없는 탭은 바로 닫히고 옆 탭으로
        before = await pg.evaluate(TABS); await pg.click('#atabs .a-tab >> nth=1 >> .a-tab-x'); await W(pg, 500)
        ok('TC-A-00-12 [×]로 탭 닫기', len(await pg.evaluate(TABS)) == len(before) - 1)
        # F5 뒤에도 탭 줄 유지
        before = await pg.evaluate(TABS); n0 = len(dialogs); await pg.reload(); await W(pg, 1500)
        ok('TC-A-00-13 브라우저 새로 고침: 숨은 탭의 저장 안 한 내용도 확인, 새로 고친 뒤 탭 줄 유지', 'beforeunload' in dialogs[n0:] and await pg.evaluate(TABS) == before, before)
        # 좁은 창: 탭 줄 가로 스크롤, 화면 가로 넘침 없음
        await pg.set_viewport_size({'width': 900, 'height': 800}); await W(pg, 400)
        sw = await pg.evaluate("[document.documentElement.scrollWidth, document.querySelector('.a-tabs-in').scrollWidth > document.querySelector('.a-tabs-in').clientWidth]")
        ok('TC-A-00-14 좁은 창: 탭 줄만 가로로 밀어 봄(화면 넘침 없음)', sw[0] <= 900 and sw[1], sw)
        await pg.set_viewport_size({'width': 1400, 'height': 900})
        # 로그아웃하면 탭 비움
        await pg.click('.a-head a >> text=로그아웃'); await W(pg, 800)
        ok('TC-A-00-15 로그아웃하면 탭 목록 비움', await pg.evaluate("sessionStorage.getItem('loa.admin.tabs')") is None)
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
