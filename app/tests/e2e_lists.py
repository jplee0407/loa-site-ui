# 목록 공통 기간 조회·수신메일·관리자 계정·구매요청 상태·로그인 안내 (2026-12-20 보완) 자동 테스트 (로컬 데이터 모드)
import asyncio, sys
from playwright.async_api import async_playwright
U = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/loa-site-ui/app/'
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
LONG = '포름알데히드' * 12
async def admin_login(pg, uid, check=None):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.last')")
    await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#alogin input[autocomplete=username]', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 700)
    if check: await check(pg)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1200)
async def member_login(pg):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.last')")
    await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900})
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")

        # 7. 관리자 로그인 2단계 안내: 간결한 두 부분
        async def chk(pg):
            sent = await pg.inner_text('.acode-sent'); rules = await pg.eval_on_selector_all('.acode-rules li', 'e => e.map(x => x.innerText)')
            ok('TC-A-01-L 인증코드 안내: "메일로 보냈습니다" + 가린 주소, 규칙 2줄', '인증코드를 메일로 보냈습니다' in sent and '***@' in sent and len(rules) == 2 and '5분' in rules[0] and '5회' in rules[1], [sent.replace('\n', ' '), rules])
        await admin_login(pg, 'lead', chk)

        # 준비: 비판매물질(71-43-2) 이름을 아주 길게 → 회원이 문의(업무 메일)
        await pg.goto(U + 'admin/products/3'); await W(pg, 1500); await pg.fill('#p-name', LONG); await pg.click('#c-prod .sec-save'); await W(pg, 1500)
        await member_login(pg)
        await pg.goto(U + 'search?q=71-43-2'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=ask]'); await W(pg, 1200)
        await admin_login(pg, 'lead')

        # 4. 수신메일: 업무 메일이 기본, 요청자, 시스템 메일 묶음
        await pg.goto(U + 'admin/mails'); await W(pg, 1200)
        rows = await pg.eval_on_selector_all('#g tbody tr', 'e => e.map(x => x.innerText)')
        ok('TC-A9-01 처음엔 업무 메일만(인증코드 없음)', rows and all('인증코드' not in r for r in rows) and any('문의' in r for r in rows), rows[:2])
        ok('TC-A9-02 요청자 = 메일을 일으킨 구매자', any('홍길동' in r and '문의' in r for r in rows), rows[:1])
        await pg.click('[data-grp=SYS]'); await W(pg, 300); srows = await pg.eval_on_selector_all('#g tbody tr', 'e => e.map(x => x.innerText)')
        ok('TC-A9-03 시스템 메일 묶음: 인증코드, 요청자 LOAHUB 시스템', srows and all('LOAHUB 시스템' in r for r in srows) and any('인증코드' in r for r in srows), srows[:1])
        n = await pg.inner_text('[data-grp=SYS] b'); ok('TC-A9-04 묶음마다 건수', int(n) == len(srows) or int(n) > 0, n)
        await pg.click('[data-grp=BIZ]'); await W(pg, 300)
        # 3. 긴 물질명: 목록은 한 줄(…), 메일 제목 물질명 30자 + CAS, 보기 창은 줄바꿈(가로 넘침 없음)
        subj = await pg.inner_text('#g tbody tr:has-text("문의") >> nth=0 >> .mail-subj')
        cell = await pg.eval_on_selector('#g tbody tr:has-text("문의") >> nth=0 >> .mail-subj', 'e => [e.scrollWidth > e.clientWidth, getComputedStyle(e).textOverflow, e.getBoundingClientRect().height]')
        ok('TC-A9-05 메일 제목 물질명 30자(…)·CAS 붙임', '…' in subj and '(71-43-2)' in subj and LONG not in subj, subj[:80])
        ok('TC-A9-06 목록의 긴 제목은 한 줄로 줄임', cell[1] == 'ellipsis' and cell[2] < 30, cell)
        ok('TC-A-gridw 목록이 화면 밖으로 넘치지 않음', await pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        await pg.click('#g tbody tr:has-text("문의") >> nth=0 >> .mail-subj'); await W(pg, 400)
        ov = await pg.evaluate("(() => { const m = document.querySelector('.modal'); return [m.scrollWidth <= m.clientWidth + 1, m.innerText.includes('" + LONG + "')]; })()")
        ok('TC-A9-07 메일 보기 창: 전체 물질명을 줄바꿈해 모두 보여 줌(가로 넘침 없음)', ov[0] and ov[1], ov)
        await pg.click('.modal footer .btn'); await W(pg, 300)
        # 5. 공통 기간 조회
        await pg.click('#g .dq button >> text=오늘'); await W(pg, 300); n1 = await pg.locator('#g tbody tr .mail-subj').count()
        await pg.fill('#g .d1', '2099-01-01'); await W(pg, 300)
        ok('TC-COM-01 기간 조회: [오늘]은 오늘 메일, 미래 시작일이면 없음', n1 >= 1 and '조건에 맞는 자료가 없습니다' in await pg.inner_text('#g'), n1)
        await pg.click('#g .dq button >> text=전체'); await W(pg, 300)
        ok('TC-COM-02 [전체]로 기간 해제', await pg.input_value('#g .d1') == '' and await pg.locator('#g tbody tr .mail-subj').count() >= 1)
        miss = []
        for path, sel in [('admin/dashboard', '#dash-mine'), ('admin/requests', '#g'), ('admin/quotes', '#g'), ('admin/inquiries', '#g'), ('admin/members', '#g'), ('admin/notices', '#g'), ('admin/products', '#g'), ('admin/fx', '#fx-hist'), ('admin/seller', '#s-hist'), ('admin/admins', '#g'), ('admin/audit', '#g')]:
            await pg.goto(U + path); await W(pg, 900)
            if await pg.locator(sel + ' .drange').count() != 1: miss.append(path)
        ok('TC-COM-03 날짜 칸이 있는 관리자 목록마다 같은 기간 조회', not miss, miss)
        await pg.goto(U + 'admin/members'); await W(pg, 900)
        ok('TC-COM-04 날짜 칸이 여럿이면 기준 선택(가입일/최근 로그인)', await pg.eval_on_selector_all('#g .drange .dk option', 'e => e.map(x => x.innerText)') == ['가입일', '최근 로그인'])
        await member_login(pg); miss = []
        for path, sel in [('cart', '#cart'), ('mypage', '#buy'), ('notices', '#ngrid')]:
            await pg.goto(U + path); await W(pg, 1000)
            if path == 'cart' and await pg.locator('#cart table').count() == 0: continue  # 견적 카트가 비면 표 대신 안내만
            if await pg.locator(sel + ' .drange').count() < 1: miss.append(path)
        ok('TC-COM-05 회원 화면 목록(견적 카트·마이페이지·공지사항)도 같은 기간 조회', not miss, miss)

        # 2. 구매요청 상태 3가지
        await admin_login(pg, 'lead'); await pg.goto(U + 'admin/requests'); await W(pg, 900)
        ok('TC-A2-ST 구매요청 상태: 접수완료 / 날인본 대기 / 취소', await pg.eval_on_selector_all('#f-st option', 'e => e.map(x => x.innerText)') == ['상태 전체', '접수완료', '날인본 대기', '취소'])

        # 1·6. 관리자 계정: 목록에 최초 등록일·최근 갱신일, 수정 창에서 잠금 / 잠금 해제
        await pg.goto(U + 'admin/admins'); await W(pg, 900)
        heads = await pg.eval_on_selector_all('#g thead th', 'e => e.map(x => x.innerText.trim())')
        ok('TC-A10-01 목록에 최초 등록일·최근 갱신일', '최초 등록일' in heads and '최근 갱신일' in heads, heads)
        await pg.click('[data-ed=lee]'); await W(pg, 400); await pg.select_option('#ad-st', 'LOCKED'); await pg.click('#ad-save'); await W(pg, 1200)
        row = await pg.inner_text('#g tbody tr:has([data-ed=lee])')
        cells = row.split('\t'); ok('TC-A10-02 수정 창에서 잠금 → 목록 잠금·최근 갱신일 표시', '잠금' in cells[7] and cells[9].startswith('20'), row.replace('\t', ' | '))
        await pg.click('[data-ed=lee]'); await W(pg, 400)
        note = await pg.inner_text('.ad-st-note'); await pg.select_option('#ad-st', 'ACTIVE'); await W(pg, 100); note2 = await pg.inner_text('.ad-st-note')
        await pg.click('#ad-save'); await W(pg, 1200); row = await pg.inner_text('#g tbody tr:has([data-ed=lee])')
        ok('TC-A10-03 수정 창에서 잠금 해제(안내 문구) → 사용', '잠긴 계정' in note and '잠금이 풀리' in note2 and '사용' in row and '잠금' not in row, [note, note2])
        await pg.click('[data-ed=lead]'); await W(pg, 400); await pg.select_option('#ad-st', 'LOCKED'); await pg.click('#ad-save'); await W(pg, 1200)
        ok('TC-A10-04 본인 계정은 잠글 수 없음', '본인 계정은 잠글 수 없습니다' in await pg.inner_text('body')); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.goto(U + 'admin/audit'); await W(pg, 900)
        ok('TC-A10-05 잠금·해제는 감사로그에 남음', '잠금 해제' in await pg.inner_text('#g') and '· 잠금' in await pg.inner_text('#g'))
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
