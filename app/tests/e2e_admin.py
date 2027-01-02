# 관리자 화면 자동 테스트 (로컬 데이터 모드): 권한별 동작 + 관리자 설정이 구매자 화면에 반영되는지
import asyncio, sys, os
GH = os.environ.get('GH_LAG')  # 값이 있으면 GitHub 저장소 흉내(읽기 지연 초)로 실행
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, expire_quotes, ROW_JS, ROWS_JS, HEADS_JS, save_app, pdf_down, idle, IDLE_JS
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await idle(pg, ms)
# 로그아웃은 로그인 정보만 지운다 (sessionStorage 전체를 지우면 GitHub 저장 지연 대비 기록 loa.recent 까지 지워짐)
async def admin_login(pg, uid, pw='test1234!'):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', pw); await pg.click('#alogin .btn.primary'); await W(pg, 700)
    if await pg.query_selector('.tcode'):
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await pg.wait_for_url('**/admin/dashboard'); await W(pg, 900)
async def member_login(pg):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
async def detail(pg, q):
    await pg.goto(U + 'search?q=' + q); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); return await pg.inner_text('.modal')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        if GH:
            sys.path.insert(0, os.path.dirname(__file__)); from fakegh import FakeGH; g = FakeGH(os.environ.get('GH_DATA', '../data'), float(GH)); await c.route('https://api.github.com/**', g.handle); await c.route('https://raw.githubusercontent.com/**', g.handle_raw)
        await c.add_init_script(("try{localStorage.setItem('loa.ghtoken','fake');localStorage.removeItem('loa.datamode');" if GH else "try{localStorage.setItem('loa.datamode','local');") + "Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        await c.add_init_script(IDLE_JS)
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")

        # ── 준비: 회원이 구매신청(날인본 업로드)까지 진행 + 비판매 문의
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

        # ── 실무 담당자(STAFF) 권한
        await admin_login(pg, 'kim'); ok('TC-A-01 실무 담당자 로그인(2단계 인증) → 대시보드', '/admin/dashboard' in pg.url, pg.url)
        await pg.goto(U + 'admin/requests'); await W(pg, 600); n = len(await pg.query_selector_all('#g .ag-row'))
        ok('TC-A-02 구매요청 목록 표시', n >= 1, n)
        await pg.goto(U + 'admin/products'); await W(pg, 900); ok('TC-A-02 STAFF 담당자 변경 불가', await pg.locator('#g .ag-row .owner-sel').count() >= 1 and await pg.is_disabled('#g .ag-row .owner-sel >> nth=0'))
        # 환율 설정 (FR-75): 맨 위 표시, 실무 담당자도 입력, 이력에 입력자
        ok('TC-A-14 맨 위 환율 표시', '환율 ' in await pg.inner_text('#fx-chip') and 'USD' in await pg.inner_text('#fx-chip'), await pg.inner_text('#fx-chip'))
        await pg.click('#fx-chip'); await W(pg); await pg.fill('#fx-in-usd', '1388.5'); await pg.fill('#fx-in-eur', '1450'); await pg.fill('#fx-in-src', '한국수출입은행'); await pg.fill('#fx-memo', '자동 시험'); await pg.click('#fx-save'); await W(pg, 1500)
        h0 = await pg.eval_on_selector('#fx-hist .ag-row >> nth=0', ROW_JS)
        ok('TC-A-14 STAFF 환율 입력 · 이력에 입력자', 'USD 1,439' in await pg.inner_text('#fx-chip') and '1,388.5' in h0 and '김담당' in h0 and '자동 시험' in h0, h0.replace('\t', ' | '))
        await pg.fill('#fx-in-usd', '1350'); await pg.fill('#fx-in-eur', '1450'); await pg.fill('#fx-in-src', '한국수출입은행'); await pg.fill('#fx-memo', ''); await pg.click('#fx-save'); await W(pg, 1500)  # 원래 값으로 (뒤 시험의 금액 유지)
        await pg.goto(U + 'admin/seller'); await W(pg); ok('TC-A-13 STAFF 판매자 정보 저장 불가', await pg.is_disabled('#sform .btn.primary'))
        await pg.goto(U + 'admin/admins'); await W(pg); ok('TC-A-10 STAFF 계정 추가 불가', await pg.is_disabled('#new') and await pg.query_selector('#lead-note') is not None)
        await pg.goto(U + 'admin/inquiries'); await W(pg); ok('TC-A-05 문의 이력', '71-43-2' in await pg.inner_text('#g'))
        await pg.goto(U + 'admin/quotes'); await W(pg); ok('TC-A-03 견적서 발급이력', 'Q-' in await pg.inner_text('#g'))

        # ── 본부장/팀장(LEAD) 권한
        await pg.goto(U + 'admin/products/1'); await W(pg, 1200); ok('TC-A-02-2 실무 담당자는 상품의 담당자를 바꿀 수 없음', await pg.is_disabled('#p-owner') and '본부장·팀장만' in await pg.inner_text('#owner-hint'))
        await admin_login(pg, 'lead')
        await pg.goto(U + 'admin/products'); await W(pg); ok('TC-A-02 LEAD 담당자 변경 가능', not await pg.is_disabled('#g .ag-row .owner-sel >> nth=0'))
        await pg.goto(U + 'admin/requests'); await W(pg); await pg.click('#g .ag-row >> nth=0 >> a'); await W(pg, 1200); ok('TC-A-02-1 구매요청 상세', 'A-' in await pg.inner_text('main') and '/admin/requests/' in pg.url, pg.url)
        await pg.goto(U + 'admin/products/1'); await W(pg, 1200); opts = await pg.eval_on_selector_all('#p-owner option', 'o=>o.map(x=>x.value)'); cur = await pg.eval_on_selector('#p-owner', 'e=>e.value')
        nxt = [v for v in opts if v and v != cur][0]; await pg.select_option('#p-owner', nxt); await pg.click('.sec-save[data-sec="상품"]'); await W(pg, 1500)
        await pg.goto(U + 'admin/mails'); await W(pg); ok('TC-A-09 담당자 지정 메일 기록', '담당자' in await pg.inner_text('#g'))

        # 상품: 가격 변경 → 구매자 상세 반영, 가격 이력
        await pg.goto(U + 'admin/products/1'); await W(pg, 1200)
        await pg.check('input[name=mode-p-memo][value=inh]'); cn = pg.locator('#i-p-memo'); ok('TC-A4-05 견적서 비고 공통 + 개별: 공통 비고 전부 표시(수정 불가), 개별 문구 칸', '부가세는 별도' in await cn.inner_text() and await cn.locator('textarea, input').count() == 0 and await pg.is_editable('#p-memo'))
        inp = pg.locator('#prices input[data-item]').first; await inp.fill('12ab34'); v1 = await inp.input_value(); await inp.fill('1234567'); v2 = await inp.input_value()
        ok('TC-A4-06 가격 입력: 숫자만·3자리 쉼표', v1 == '1,234' and v2 == '1,234,567', (v1, v2))
        await pg.click('#c-price .btn.primary, button:has-text("가격 저장") >> nth=0'); await W(pg, 1200)
        await pg.goto(U + 'admin/products'); await W(pg); await pg.click('[data-hist="1"]'); await W(pg, 800); ok('TC-A-04 가격 변경 이력', '1,234,567' in await pg.inner_text('.modal'))
        await pg.click('.modal footer .btn >> nth=-1'); await W(pg, 300)
        # 판매중지 → 구매자 검색에서 판매중지 표시
        await pg.goto(U + 'admin/products/2'); await W(pg, 1200); await pg.click('#p-toggle'); await W(pg, 1200); ok('TC-A-04-1 판매중지 전환', '판매중지' in await pg.inner_text('#p-st'))

        # 공지: 회원 대상 팝업 등록 → 비회원 목록엔 없음, 회원은 팝업
        await pg.goto(U + 'admin/notices'); await W(pg); await pg.click('#new'); await W(pg, 400)
        await pg.fill('#n-title', '[테스트] 회원 전용 팝업 공지'); await pg.fill('#n-content', '회원에게만 보이는 공지입니다.'); await pg.select_option('#n-target', 'MEMBER'); await pg.check('#npop'); await pg.set_input_files('#nfiles', [{'name': '팝업 첨부 안내문.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 notice'}, {'name': '두 번째 첨부.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 second'}]); await pg.click('#n-save'); await W(pg, 1200)
        ok('TC-A-07 공지 등록', '회원 전용 팝업' in await pg.inner_text('#g'))

        # 견적서 양식: 담당자 이름 바꾸기 → 견적서 반영 (판매자 정보 수정 포함)
        await pg.goto(U + 'admin/seller'); await W(pg); ok('TC-A-13 LEAD 판매자 정보 저장 가능', not await pg.is_disabled('#sform .btn.primary'))
        old = await pg.input_value('#team-mail #s-email'); said = []
        for v in ('', 'kim@example.com', 'team2@example.com', old): await pg.fill('#s-email', v); await pg.click('#sform .btn.primary'); await W(pg, 1200); said.append(await pg.inner_text('.toast') if await pg.locator('.toast').count() else '')
        ok('TC-A-13-2 대표 이메일은 따로 상자에서: 비움·관리자 개인 메일은 거절, 그 밖은 저장', '입력해' in said[0] and '개인 메일' in said[1] and '저장했습니다' in said[2] and '저장했습니다' in said[3] and await pg.locator('#s-email').count() == 1, said)
        await pg.fill('#s-email', 'team2@example.com'); await pg.click('#sform .btn.primary'); await W(pg, 1200); await pg.goto(U + 'guide/faq'); await W(pg, 900); faq = await pg.inner_text('main'); ld = await pg.inner_text('script[type="application/ld+json"]')
        ok('TC-A-13-3 이용 안내의 문의 주소는 대표 이메일을 따라감', faq.count('team2@example.com') == 2 and 'team2@example.com' in ld and '{' not in faq and 'kreach@' not in faq, faq[-300:])
        await pg.goto(U + 'admin/seller'); await W(pg); await pg.fill('#s-email', old); await pg.click('#sform .btn.primary'); await W(pg, 1200)
        await pg.fill('#s-tel', '02-9999-0000'); await pg.fill('#s-addr2', '(서초동, 테스트빌딩)'); await pg.click('#sform .btn.primary'); await W(pg, 1200); ok('TC-A-13 판매자 정보 변경 이력', '전화' in await pg.inner_text('#s-hist'))
        ok('TC-A13-01 판매자 주소2 변경 이력', '주소2' in await pg.inner_text('#s-hist'))
        await pg.fill('#s-addr1', ''); await pg.click('#sform .btn.primary'); await W(pg, 900); ok('TC-A13-02 주소1 필수', '주소1' in await pg.inner_text('body'))

        # 관리자 계정: 추가 → 잠김 해제
        await pg.goto(U + 'admin/admins'); await W(pg); await pg.click('#new'); await W(pg, 400)
        await pg.fill('#ad-id', 'choi'); await pg.fill('#ad-name', '최실무'); await pg.fill('#ad-email', 'choi@test.co.kr')
        if await pg.query_selector('#ad-pw'): await pg.fill('#ad-pw', 'test1234!')
        await pg.click('#ad-save'); await W(pg, 1200); ok('TC-A-10 계정 추가', 'choi' in await pg.inner_text('#g'))
        await pg.click('[data-unlock="park"]'); await W(pg, 1200); ok('TC-A-10 잠김 해제', '잠김' not in (await pg.eval_on_selector('#g .ag-row:has-text("park")', ROW_JS)))

        # 양식: 새 버전 저장
        await pg.goto(U + 'admin/forms'); await W(pg, 1000); v1 = await pg.inner_text('#f-ver'); await pg.click('#f-save'); await W(pg, 1500); v2 = await pg.inner_text('#f-ver')
        ok('TC-A-08 양식 새 버전', v1 != v2, v1 + '→' + v2)
        # 양식 편집 (FR-49, 2026-12-20): 중간 끼워 넣기·여러 줄 붙여넣기·표 막기·되돌리기·[별지 2] 공통 문구·원본 보관
        acc = lambda d: asyncio.ensure_future(d.accept()); pg.on('dialog', acc)
        top = lambda s: pg.eval_on_selector(s, 'e => e.getBoundingClientRect().top'); use = lambda: pg.inner_text('#f-use'); above = await top('#ftabs') < await top('#fregs'); uses = [await use()]
        for tab in ('#fregs button >> nth=1', '#ftabs button >> nth=1', '#fregs button >> nth=0'): await pg.click(tab); await W(pg, 1000); uses.append(await use())
        ok('양식: 화산협·티오이십일이 위, 등록 구분이 아래이고 한쪽을 바꿔도 다른 쪽은 그대로', above and uses == ['화산협 물질 · 후발등록', '화산협 물질 · 변경등록', '비화산협 물질 · 변경등록', '비화산협 물질 · 후발등록'], uses)
        await pg.click('#ftabs button >> nth=1'); await W(pg, 1200)   # 티오이십일 양식
        TX = lambda k: pg.eval_on_selector_all(f'[data-sec="{k}"] .fe-text', 'els => els.map(e => e.value)')
        b0 = await TX('b1'); await pg.locator('[data-row="b1:1"]').scroll_into_view_if_needed(); await pg.hover('[data-row="b1:1"]'); await pg.click('[data-row="b1:1"] [data-act=ins-down]'); await W(pg, 300)
        await pg.fill('[data-fb="b1:2"]', '중간 문단 테스트'); await W(pg, 600); b1 = await TX('b1')
        ok('양식: 중간에 문단 끼워 넣기', b1[2] == '중간 문단 테스트' and b1[3] == b0[2] and '중간 문단 테스트' in await pg.inner_text('#f-live'))
        PASTE = "(a) => { const el = document.querySelector(a[0]); el.focus(); el.setSelectionRange(el.value.length, el.value.length); const dt = new DataTransfer(); dt.setData('text/plain', a[1]); if (a[2]) dt.setData('text/html', a[2]); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }"
        await pg.evaluate(PASTE, ['[data-fb="b1:2"]', '\n제9조 (붙임 시험)\n붙인 문단 하나\n\n붙인 문단 둘', '']); await W(pg, 400); b2 = await TX('b1')
        ty = await pg.input_value('[data-row="b1:3"] .fe-type')
        ok('양식: 여러 줄 붙여넣기 → 문단으로 나눔', b2[3:6] == ['제9조 (붙임 시험)', '붙인 문단 하나', '붙인 문단 둘'] and ty == 'h', b2[2:6])
        await pg.evaluate(PASTE, ['[data-fb="b1:0"]', 'a\tb', '<table><tr><td>a</td><td>b</td></tr></table>']); await W(pg, 300)
        ok('양식: 표 붙여넣기는 막고 안내', await TX('b1') == b2 and '표는 붙여 넣을 수 없습니다' in await pg.inner_text('body'))
        await pg.click('#f-undo'); await W(pg, 300); ok('양식: 되돌리기', len(await TX('b1')) == len(b1))
        # 다른 묶음으로 옮기기 (목록 상자가 열려야 함) · 자동 생성 안내 칸
        await pg.locator('[data-row="head:2"]').scroll_into_view_if_needed(); await pg.hover('[data-row="head:2"]'); sel = '[data-row="head:2"] select[data-act=to]'
        opens = await pg.evaluate("s => { const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return !e.defaultPrevented; }", sel)
        mv = await pg.input_value('[data-fb="head:2"]'); await pg.select_option(sel, 'b3'); await W(pg, 300); b3 = await TX('b3')
        ok('양식: 다른 묶음으로 옮기기(목록 열림)', opens and b3[-1] == mv, mv[:20])
        await pg.click('#f-undo'); await W(pg, 300)
        ok('양식: 자동 생성 안내 칸(구매 동의사항·[별지 2])', '구매 동의사항' in await pg.inner_text('#fe-auto-head') and '[별지 2]' in await pg.inner_text('#fe-auto-b1'))
        await pg.fill('#c-notes', '1. 공통 비고 시험 문구'); await W(pg, 300)
        await pg.click('#f-save'); await W(pg, 1500)
        ok('양식: 저장하면 본문·공통 문구 함께 새 버전', '중간 문단 테스트' in (await TX('b1'))[2] and await pg.input_value('#c-notes') == '1. 공통 비고 시험 문구' and await pg.locator('#f-dirty').count() == 0)
        await pg.set_input_files('#f-up', {'name': '시험 원본.docx', 'mimeType': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'buffer': b'PK\x03\x04' + b'0' * 40}); await W(pg, 1500)
        src = await pg.eval_on_selector_all('#f-src tbody tr', 'els => els.map(e => e.innerText)')
        ok('양식: 원본은 보관만(본문 그대로)·이력·내려받기', len(src) == 2 and '시험 원본.docx' in src[0] and await pg.locator('#f-src [data-srcdl]').count() == 1 and '중간 문단 테스트' in (await TX('b1'))[2] and '자동으로 바뀌지 않' in await pg.inner_text('body'))
        pg.remove_listener('dialog', acc)
        # 공통 따름 물질(비화산협 크실렌: 비고 공통 따름)의 신청서 미리보기에 새 공통 비고
        await pg.goto(U + 'admin/products/6'); await W(pg, 1500); await pg.fill('#a-foot', '* 가 줄 각주\n* 나 줄 각주'); await pg.click('#a-prev'); await W(pg, 1500)
        ok('신청서: 판매 범위 각주 줄바꿈 유지', '* 가 줄 각주<br>* 나 줄 각주' in await pg.inner_html('.modal'))
        ok('양식: [별지 2] 공통 비고 → 공통 따름 물질에 반영', '공통 비고 시험 문구' in await pg.inner_text('.modal')); await pg.locator('.modal footer .btn.ghost').click(); await W(pg, 300)

        # 엑셀 양식 내려받기
        async with pg.expect_download(timeout=30000) as d: await pg.goto(U + 'admin/product-excel'); await W(pg, 800); await pg.click('#xtpl')
        ok('TC-A-04-2 엑셀 양식', (await d.value).suggested_filename.endswith('.xlsx'))
        await pg.goto(U + 'admin/members'); await W(pg); ok('TC-A-06 회원 목록', 'hong01' in await pg.inner_text('#g'))
        async with c.expect_page(timeout=15000) as np: await pg.click('[data-biz=hong01]')
        pop = await np.value; ok('TC-A6-01 회원별 사업자등록증 보기', pop is not None); await pop.close()
        async with pg.expect_download(timeout=15000) as d: await pg.click('[data-dl=hong01]')
        dn = (await d.value).suggested_filename; ok('TC-A6-04 회원별 사업자등록증 내려받기', dn.startswith('사업자등록증_') and dn.endswith('.png'), dn)
        await pg.click('#m-view button >> nth=1'); await W(pg, 400); ok('TC-A6-02 회사별 보기(사업자번호로 묶음)', '123-45-67890' in await pg.inner_text('#gc') and await pg.query_selector('#gc [data-cbiz]') is not None)
        async with pg.expect_download(timeout=15000) as d: await pg.click('[data-cdl="123-45-67890"]')
        ok('TC-A6-04 회사별 최근 사업자등록증 내려받기', (await d.value).suggested_filename.startswith('사업자등록증_'))
        await pg.click('[data-co="123-45-67890"]'); await W(pg, 400); ok('TC-A6-02 회사 소속 회원', 'hong01' in await pg.inner_text('#co-members')); await pg.click('.modal footer .btn.ghost'); await W(pg, 200)
        await pg.click('#m-view button >> nth=0'); await W(pg, 300); await pg.click('[data-ed=hong01]'); await W(pg, 400)
        await pg.fill('#me-bizno', '123'); await pg.click('#me-save'); await W(pg, 600); ok('TC-A6-03 사업자번호 형식 검사', '형식' in await pg.inner_text('#me-err'))
        await pg.fill('#me-bizno', '999-88-77775'); await pg.click('#me-save'); await W(pg, 600); ok('TC-A6-04 번호를 바꿀 때 확인 숫자가 틀리면 저장 안 됨(FR-09)', '올바르지 않습니다' in await pg.inner_text('#me-err'))
        await pg.fill('#me-bizno', '999-88-77774'); await pg.fill('#me-co', '새회사(주)'); await pg.set_input_files('#me-bizfile', {'name': 'new-biz.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 new'})
        await pg.click('#me-save'); await W(pg, 1500); g = await pg.inner_text('#g'); ok('TC-A6-03 회사 변경(관리자 직접 수정·사업자등록증 교체)', '새회사(주)' in g and '999-88-77774' in g, g[:120])
        await pg.goto(U + 'admin/audit'); await W(pg); t = await pg.inner_text('main'); ok('TC-A11-05 감사로그: 회사 정보 수정한 사람 소속·이름, 전후 내용', '(주)티오이십일' in t and '사업자등록번호: 123-45-67890 → 999-88-77774' in t and '업체명: 없음 → 새회사(주)' in t, t[-600:]); await pg.fill('#g .gq', '실무 담당자'); await W(pg, 900); own = await pg.inner_text('#g .ag-box'); await pg.fill('#g .gq', '(PRODUCT)'); await W(pg, 900); prod = await pg.inner_text('#g .ag-box'); ok('TC-A-11 감사로그(담당자 변경·상품 수정)', '상품 니켈' in own and '→' in own and '(PRODUCT)' in prod, (own[-200:], prod[-200:]))

        # ── 견적서 [비고] 반영: 공통 비고(SCR-A-12) 와 상품의 직접 입력(SCR-A-04-1). 직접 입력이면 공통 비고 대신 그 문구만 (FR-85, 12-31)
        await pg.goto(U + 'admin/quote-setting'); await W(pg, 900); await pg.fill('#q-notes', '※ 공통비고-자동1\n※ 공통비고-자동2'); await pg.click('#qform .btn.primary'); await W(pg, 1200)
        await pg.goto(U + 'admin/products/1'); await W(pg, 1200); await pg.check('input[name=mode-p-memo][value=inh]'); ok('TC-A4-05 공통 비고 바꾸면 상품 화면에 바로 표시', '공통비고-자동1' in await pg.inner_text('#i-p-memo'))
        await pg.check('input[name=mode-p-memo][value=cus]'); await pg.fill('#p-memo', '※ 공용줄-자동\n※ 니켈비고-자동\n※ 중복줄-자동\n※ 중복줄-자동\n※ 공통비고-자동2'); await pg.click('[data-sec=견적]'); await W(pg, 1200)
        await pg.goto(U + 'admin/products/4'); await W(pg, 1200); await pg.check('input[name=mode-p-memo][value=inh]'); await pg.click('[data-sec=견적]'); await W(pg, 1200)
        await member_login(pg); await expire_quotes(pg)
        await detail(pg, '7440-02-0'); await pg.click('.modal [data-act=add]'); await pg.click('[data-dup=add]'); await W(pg, 900); await detail(pg, '50-00-0'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200)
        def pos(t, *ks): return [t.find(k) for k in ks]
        await pg.click('#cart tbody tr:has-text("7440-02-0") [data-quote-one]'); await W(pg, 2000)
        n1 = await pg.inner_text('.modal .qnotes'); p1 = pos(n1, '공용줄-자동', '니켈비고-자동', '공통비고-자동2')
        ok('TC-M5-12 물질별 [비고]: 직접 입력이면 공통 비고 없이 입력한 줄 그대로(같은 줄 2번도 2번)', -1 not in p1 and p1 == sorted(p1) and '공통비고-자동1' not in n1 and n1.count('중복줄-자동') == 2 and '부가세는 별도' not in n1, n1.replace('\n', ' / ')[:200])
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        while await pg.locator('.modal footer .btn.ghost').count(): await pg.locator('.modal footer .btn.ghost').first.click(); await W(pg, 300)
        await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 2200)
        n2 = await pg.inner_text('.modal .qnotes'); p2 = pos(n2, '공통비고-자동1', '공용줄-자동', '니켈비고-자동')
        ok('TC-M5-13 통합 [비고]: 공통을 따르는 물질이 있으면 공통 비고 한 번 → 직접 입력한 물질은 소제목과 그 문구, 공통과 같은 줄은 한 번 (FR-85)', -1 not in p2 and p2 == sorted(p2) and n2.count('공통비고-자동1') == 1 and n2.count('공용줄-자동') == 1 and n2.count('공통비고-자동2') == 1 and n2.count('중복줄-자동') == 2 and 'CAS No. 7440-02-0' in n2, n2.replace('\n', ' / ')[:260])
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)

        # ── 구매자 화면 반영 확인
        await member_login(pg)
        txt = await detail(pg, '7440-02-0'); ok('반영: 관리자 가격 → 구매자 상세 (협의체 참조권 합계에 포함)', ',567' in txt, txt[:300].replace('\n', ' '))
        await pg.goto(U + 'search?q=108-88-3'); await W(pg); ok('반영: 판매중지 상품은 검색 안 됨', len(await pg.query_selector_all('#results tbody tr .btn')) == 0)
        await pg.goto(U + ''); await W(pg, 1200); ok('반영: 회원 전용 팝업 공지', '회원 전용 팝업' in await pg.inner_text('body'))
        pop = pg.locator('#notice-layer .notice', has_text='회원 전용 팝업'); links = await pop.locator('.att a').all_inner_texts()
        async with pg.expect_download() as dl: await pop.locator('.att a').first.click()
        got = open(await (await dl.value).path(), 'rb').read()
        ok('TC-A7-02 공지 팝업에서 첨부파일 내려받기, 첨부 없는 팝업에는 표시 없음 (FR-08)', links == ['📎 팝업 첨부 안내문.pdf', '📎 두 번째 첨부.pdf'] and got == b'%PDF-1.4 notice' and await pg.locator('#notice-layer .att').count() == 1, (links, got))
        if os.environ.get('SHOT'):
            await pg.screenshot(path=os.environ['SHOT'] + '/pop-pc.png'); vs = pg.viewport_size; await pg.set_viewport_size({'width': 390, 'height': 800}); await pop.scroll_into_view_if_needed(); await pg.screenshot(path=os.environ['SHOT'] + '/pop-m.png'); await pg.set_viewport_size(vs)
        await pg.goto(U + 'terms'); await W(pg); ok('반영: 판매자 전화번호(바닥글)', '02-9999-0000' in await pg.inner_text('footer'))
        await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')"); await pg.goto(U + 'notices'); await W(pg); ok('반영: 비회원은 회원 공지 안 보임', '회원 전용 팝업' not in await pg.inner_text('main'))
        # 새로 추가한 관리자 로그인
        await admin_login(pg, 'choi'); ok('반영: 새 관리자 로그인', '/admin/dashboard' in pg.url, pg.url)

        # PC에서 창을 줄였을 때(폭 1100px 미만): 메뉴는 왼쪽 아이콘 막대, 누르면 옆에 펼침 (NFR-03)
        await pg.set_viewport_size({'width': 900, 'height': 800}); await pg.goto(U + 'admin/products'); await W(pg)
        nw = await pg.evaluate("document.getElementById('anav').getBoundingClientRect()")
        ok('좁은 창: 메뉴가 왼쪽 아이콘 막대', nw['width'] < 80 and nw['x'] == 0 and nw['height'] > 300, nw)
        await pg.click('#anav .a-grp:has-text("판매 관리") .a-top'); await W(pg, 300)
        ok('좁은 창: 아이콘을 누르면 메뉴 펼침', await pg.locator('#anav .a-grp.fly .a-sub a').first.is_visible())
        await pg.click('#anav .a-grp.fly .a-sub a >> text=견적서 발급이력'); await W(pg)
        ok('좁은 창: 펼친 메뉴로 이동·닫힘', '/admin/quotes' in pg.url and await pg.locator('#anav .a-grp.fly').count() == 0, pg.url)
        ok('좁은 창: 가로 넘침 없음', await pg.evaluate("document.documentElement.scrollWidth") <= 900)
        await pg.set_viewport_size({'width': 1400, 'height': 900})
        ok('화면 오류 없음', not errs, errs[:3])
        # 휴대폰으로 관리자 주소를 열면 안내만 (NFR-03, SCR-A-01-2)
        m = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
        await m.add_init_script("localStorage.setItem('loa.datamode', 'local')")  # 빠지면 GitHub에서 읽어 인터넷이 느릴 때 실패한다 (12-26)
        await m.add_init_script(IDLE_JS); mp = await m.new_page(); gone = []
        for path in ('admin/login', 'admin/requests', 'admin/find'):
            await mp.goto(U + path); await W(mp)
            if '/admin/mobile' not in mp.url or await mp.locator('#alogin').count(): gone.append(path)
        ok('휴대폰: 관리자 주소는 PC 이용 안내만', not gone and 'PC(노트북)에서 이용해 주세요' in await mp.inner_text('#amobile'), gone)
        await mp.goto(U); await W(mp); ok('휴대폰: 구매자 화면은 그대로', '/admin' not in mp.url and await mp.locator('.menu-btn').is_visible())
        await m.close()
        await b.close()
    f = [t for t, c in R if not c]; print(f'\n결과: {len(R) - len(f)} / {len(R)} 통과', f); sys.exit(1 if f else 0)
asyncio.run(main())
