# 목록 공통 기간 조회·수신메일·관리자 계정·구매요청 상태·로그인 안내 (2026-12-20 보완) 자동 테스트 (로컬 데이터 모드)
import asyncio, sys, io, openpyxl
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
            sent = await pg.inner_text('.acode-sent'); form = await pg.inner_text('#acode')
            ok('TC-A-01-L 인증코드 안내: "메일로 보냈습니다" + 가린 주소만(아래 규칙 문구 없음)', '인증코드를 메일로 보냈습니다' in sent and '***@' in sent and '5분 안에' not in form and '5회 틀리면' not in form, sent.replace('\n', ' '))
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
        qb = await pg.eval_on_selector_all('#g .dq button', 'e => e.map(x => x.innerText.trim())')
        await pg.click('#g .dq button >> text=1개월'); await W(pg, 300); n1 = await pg.locator('#g tbody tr .mail-subj').count()
        await pg.fill('#g .d1', '2099-01-01'); await W(pg, 300)
        ok('TC-COM-01 기간 조회: 빠른 버튼은 1개월·3개월·전체, [1개월]은 최근 메일, 미래 시작일이면 없음', qb == ['1개월', '3개월', '전체'] and n1 >= 1 and '조건에 맞는 자료가 없습니다' in await pg.inner_text('#g'), [qb, n1])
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
        # 1. 상품 목록 틀 고정: 물질명·CAS No. 칸과 머리글 줄
        await pg.set_viewport_size({'width': 1100, 'height': 800}); await pg.goto(U + 'admin/products'); await W(pg, 1200)
        fz = await pg.evaluate("""(() => { const w = document.querySelector('#g .grid-wrap'); const th = [...w.querySelectorAll('thead th')];
          const p0 = th.map(t => t.getBoundingClientRect().left); w.scrollLeft = 400; w.scrollTop = 120;
          const p1 = th.map(t => t.getBoundingClientRect().left); const top = th[0].getBoundingClientRect().top - w.getBoundingClientRect().top;
          return { cols: th.slice(0, 2).map(t => t.innerText.trim()), fixed: Math.abs(p0[0] - p1[0]) < 1 && Math.abs(p0[1] - p1[1]) < 1, moved: p0[2] - p1[2] > 100, headTop: Math.round(top), scrolled: w.scrollLeft > 0 }; })()""")
        ok('TC-A4-FZ 상품 목록 틀 고정: 물질명·CAS No. 칸 고정, 나머지 칸만 가로로 움직임, 머리글 줄 고정', fz['fixed'] and fz['moved'] and fz['headTop'] <= 1 and 'CAS' in fz['cols'][1], fz)
        await pg.set_viewport_size({'width': 1400, 'height': 900})

        # 2·3·4. 날인본 대기: PDF를 내려받으면 날인본 대기 → 업로드 전 취소는 대기에서만 빠짐 → 업로드 뒤 취소만 '취소'
        async def dash(uid='kim'):
            await admin_login(pg, uid); await W(pg, 600)
            return {c: int(await pg.inner_text(f'#dash-mine [data-st="{c}"] b')) for c in ('', 'RECEIVED', 'UPLOAD_WAIT', 'CANCELED')}
        await member_login(pg)
        await pg.goto(U + 'search?q=7440-02-0'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500); await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1200)
        d0 = await dash()
        ok('TC-A15-W0 신청서 저장만 하고 PDF를 안 받으면 구매요청 아님', d0[''] == 0, d0)
        # 카트에서 다시 [작성]: 작성 중인 신청서를 이어서 염(새로 만들지 않음)
        await member_login(pg); await pg.goto(U + 'cart'); await W(pg, 1200); btn = await pg.inner_text('#cart tbody tr >> nth=0 >> a.btn')
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500); cont = pg.url
        await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1200)
        await pg.goto(U + 'mypage'); await W(pg, 1200); nrow = await pg.locator('#buy tbody tr').count()
        ok('TC-M5-26 카트 버튼 이름은 그대로, 작성 중인 신청서가 있으면 같은 건을 엶(구매목록 1건)', btn.strip() == '참조권 구매신청서 작성' and 'app=' in cont and nrow == 1, [btn, cont[-12:], nrow])
        upb = await pg.locator('#buy tbody tr >> nth=0 >> [data-upl]').count()
        await pg.click('#buy tbody tr >> nth=0 >> [data-upl]'); await W(pg, 500); await pg.set_input_files('#upf', {'name': 's.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 x'}); await pg.click('.modal footer .btn.primary'); await W(pg, 1200)
        em = await pg.inner_text('.modal'); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        ok('TC-M7-NP PDF를 안 받은 건도 [날인본 업로드] 표시, 올리면 "PDF를 먼저 내려받아" 안내', upb == 1 and 'PDF를 먼저 내려받아' in em, em.replace('\n', ' ')[-80:])
        await pg.click('#buy tbody tr >> nth=0 >> a.btn'); await W(pg, 1200); app_url = pg.url
        await pg.goto(app_url.replace('/mypage/', '/application?app=')); await W(pg, 1500)
        async with pg.expect_download(timeout=90000) as d: await pg.click('#pdf')
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        d1 = await dash()
        ok('TC-A15-W1 PDF를 내려받으면 대시보드 날인본 대기 1', d1['UPLOAD_WAIT'] == 1 and d1['CANCELED'] == 0, d1)
        await pg.goto(U + 'admin/requests'); await W(pg, 900); await pg.select_option('#f-st', 'UPLOAD_WAIT'); await W(pg, 300)
        r = await pg.inner_text('#g tbody tr >> nth=0')
        ok('TC-A2-W 구매요청 관리에도 날인본 대기(업로드일 -)', '날인본 대기' in r and '\t-\t' in r, r.replace('\t', ' | '))
        hd = await pg.eval_on_selector_all('#g thead th', 'e => e.map(x => x.innerText.trim())'); await pg.click('#g .dq button >> text=1개월'); await W(pg, 300)
        wait_in = await pg.locator('#g tbody tr:has-text("날인본 대기")').count()
        top = await pg.evaluate("(() => { const b = document.querySelector('#xls'); return !!b && !b.closest('#g') && !!b.closest('.page-head'); })()")
        ok('TC-A2-D 구매요청: 기간은 업로드일만(기준 선택 없음), 신청서 발행일 칸 없음, 대기 건은 기간과 관계없이 보임, 정산 버튼은 맨 위', await pg.locator('#g .drange .dk').count() == 0 and '신청서 발행일' not in hd and wait_in >= 1 and top, [hd, wait_in, top])
        await pg.click('#g .dq button >> text=전체'); await W(pg, 300)
        await pg.click('#g tbody tr >> nth=0 >> a'); await W(pg, 1200)
        ok('TC-A2-1W 날인본 대기 상세: 신청서는 보이고 날인본은 "아직 올리지 않았습니다"', 'A-' in await pg.inner_text('#doc') and await pg.locator('#no-up').count() == 1)
        await member_login(pg); await pg.goto(app_url); await W(pg, 1200)
        ok('TC-M7-CW 날인본 올리기 전에도 [구매신청 취소] 보임', await pg.locator('#cancel').count() == 1)
        await pg.click('#cancel'); await W(pg, 300); msg = await pg.inner_text('.modal'); await pg.click('.modal [data-ok]'); await W(pg, 1200)
        ok('TC-M7-CW2 업로드 전 취소: 담당자에게 알리지 않는다는 안내, 상태 취소', '알리지 않습니다' in msg and '취소' in await pg.inner_text('#pinfo'))
        d2 = await dash()
        ok('TC-A15-W2 업로드 전 취소: 날인본 대기에서만 빠지고 취소 수에 안 들어감', d2['UPLOAD_WAIT'] == 0 and d2['CANCELED'] == 0 and d2[''] == 0, d2)
        await pg.goto(U + 'admin/mails'); await W(pg, 900)
        ok('TC-A9-CW 업로드 전 취소는 취소 메일 없음', '구매신청 취소' not in await pg.inner_text('#g'))
        # 다시 작성 → 새 구매건 → PDF → 업로드 → 취소: 이것만 '취소'로 셈
        await member_login(pg); await pg.goto(app_url); await W(pg, 1200); await pg.click('.btns a:has-text("새 구매건")'); await W(pg, 1500)
        note = await pg.locator('#canceled-note').count(); old_q = pg.url
        await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1500)
        ok('TC-M7-RN 취소 건 다시 작성: 안내 후 저장하면 새 구매건(주소의 번호가 바뀜)', note == 1 and pg.url != old_q and 'app=' in pg.url, [old_q[-8:], pg.url[-8:]])
        app_url2 = U + 'mypage/' + pg.url.split('app=')[1]
        async with pg.expect_download(timeout=90000) as d: await pg.click('#pdf')
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.primary'); await W(pg, 500)
        await pg.set_input_files('#upf', {'name': 'signed.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 signed'}); await pg.click('.modal footer .btn.primary'); await W(pg, 1500)
        d3 = await dash()
        ok('TC-A15-W3 업로드하면 접수완료(대기 0)', d3['RECEIVED'] == 1 and d3['UPLOAD_WAIT'] == 0, d3)
        # 0. 정산 보고서 엑셀: 금액 = 접수된 신청서 금액, 보고서 형식
        await pg.goto(U + 'admin/requests'); await W(pg, 1000); amt = (await pg.inner_text('#g tbody tr:has-text("접수완료") >> nth=0')).split('\t')[5]
        await pg.click('#xls'); await W(pg, 300); note = await pg.inner_text('#xls-note')
        async with pg.expect_download(timeout=60000) as d: await pg.click('#xls-go')
        dl = await d.value; wb = openpyxl.load_workbook(io.BytesIO(open(await dl.path(), 'rb').read()))
        ws = wb['정산 보고서']; vals = [[c.value for c in r] for r in ws.iter_rows()]
        tot = [r for r in vals if isinstance(r[0], str) and r[0].startswith('합계')]
        want = int(amt.replace(',', '').replace('원', '').strip())
        ok('TC-A2-XL 정산 보고서: 제목·요약·소계·합계, 합계 = 접수된 신청서 금액, 건별 합계 시트', vals[0][0] == '구매요청 정산 보고서' and tot and tot[0][12] == want and '건별 합계' in wb.sheetnames and ws.freeze_panes is not None, [dl.suggested_filename, tot[0][12] if tot else None, want])
        ok('TC-A2-XL2 안내: 금액·환율은 날인본으로 올라온 신청서 그대로', '신청서에 적힌 값 그대로' in note, note[:60])
        await member_login(pg); await pg.goto(app_url2); await W(pg, 1200); await pg.click('#cancel'); await W(pg, 300); await pg.click('.modal [data-ok]'); await W(pg, 1200)
        h = await pg.inner_text('#hist')
        ok('TC-M7-H 업로드 뒤 취소 이력: "구매자 취소 · 취소 메일 발송"만, "업로드 전" 줄 없음', '취소 메일 발송' in h and '업로드 전' not in h, h.split('\n')[:3])
        d4 = await dash()
        ok('TC-A15-W4 업로드 뒤 취소는 취소 1', d4['CANCELED'] == 1 and d4['RECEIVED'] == 0, d4)
        await pg.goto(U + 'admin/mails'); await W(pg, 900)
        ok('TC-A9-C 업로드 뒤 취소는 취소 메일', '구매신청 취소' in await pg.inner_text('#g'))
        # 업로드 뒤 취소한 건을 다시 작성해도 예전 건은 '취소'로 남음
        await member_login(pg); await pg.goto(app_url2); await W(pg, 1200); await pg.click('.btns a:has-text("새 구매건")'); await W(pg, 1500)
        await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1500)
        async with pg.expect_download(timeout=90000) as d: await pg.click('#pdf')
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.goto(U + 'mypage'); await W(pg, 1200); sts = await pg.eval_on_selector_all('#buy tbody tr td:nth-child(7)', 'e => e.map(x => x.innerText.trim())')
        d5 = await dash()
        ok('TC-A15-W5 다시 작성해도 예전 건은 취소로 남고(취소 1), 새 건은 날인본 대기 1', d5['CANCELED'] == 1 and d5['UPLOAD_WAIT'] == 1, d5)
        ok('TC-M7-RN2 구매목록: 취소 2건(업로드 전·뒤) + 새 건 1건', sorted(sts) == sorted(['취소', '취소', '업로드 대기']), sts)
        # 10. 상품 목록 엑셀(보고서 형식): 화면에 보이는 목록 그대로
        await admin_login(pg, 'lead'); await pg.goto(U + 'admin/products'); await W(pg, 1200); await pg.select_option('#f-k', 'Y'); await W(pg, 300)
        n = int((await pg.inner_text('#g .pager-bar')).split('/')[1].split()[0]) if await pg.locator('#g .pager-bar').count() else await pg.locator('#g tbody tr').count()
        async with pg.expect_download(timeout=60000) as d: await pg.click('#p-xls')
        dl = await d.value; wb = openpyxl.load_workbook(io.BytesIO(open(await dl.path(), 'rb').read())); ws = wb.active
        hdr = [c.value for c in next(r for r in ws.iter_rows() if r[0].value == 'No')]; body = [r for r in ws.iter_rows(values_only=True) if isinstance(r[0], int)]
        ok('TC-A4-XL 상품 목록 엑셀: 제목·조건·머리글 고정, 화면 줄 수 그대로', ws['A1'].value == '상품 목록' and '판매' in ws['A2'].value and 'CAS No.' in hdr and len(body) == n and ws.freeze_panes is not None and dl.suggested_filename.startswith('상품목록_'), [dl.suggested_filename, len(body), n])
        # 6. 관리자 내 정보
        await admin_login(pg, 'kim'); await pg.click('#a-me'); await W(pg, 1000)
        acct = await pg.inner_text('#me-acct')
        await pg.fill('#me-form input >> nth=1', '자동직책'); await pg.click('#me-form .btn.primary'); await W(pg, 1000); await pg.reload(); await W(pg, 1200)
        ok('TC-A16-01 내 정보: 오른쪽 위 이름으로 열림, 아이디·권한 표시, 직책 저장', 'kim' in acct and '실무 담당자' in acct and await pg.input_value('#me-form input >> nth=1') == '자동직책', acct.replace('\n', ' ')[:60])
        await pg.fill('#me-form input[type=email]', 'kim-new@example.com'); await W(pg, 200); await pg.click('#me-form .btn.primary'); await W(pg, 800); e1 = await pg.inner_text('#me-err')
        await pg.fill('#me-cur', 'test1234!'); await pg.click('#me-form .btn.primary'); await W(pg, 1000)
        ok('TC-A16-02 이메일 변경은 현재 비밀번호가 있어야 저장', '현재 비밀번호' in e1 and await pg.input_value('#me-form input[type=email]') == 'kim-new@example.com' and await pg.locator('#me-cur').count() == 0, e1)
        pws = pg.locator('#me-pw input'); await pws.nth(0).fill('wrong999!'); await pws.nth(1).fill('Newpass12!'); await pws.nth(2).fill('Newpass12!'); await pg.click('#me-pw .btn.primary'); await W(pg, 800); e2 = await pg.inner_text('#me-pw-err')
        await pws.nth(0).fill('test1234!'); await pg.click('#me-pw .btn.primary'); await W(pg, 1200); e3 = await pg.inner_text('#me-pw-err')
        await pg.click('header a:has-text("로그아웃")'); await W(pg, 800); await pg.goto(U + 'admin/login'); await W(pg, 600); await pg.fill('#alogin input[autocomplete=username]', 'kim'); await pg.fill('#apw', 'Newpass12!'); await pg.click('#alogin .btn.primary'); await W(pg, 1200)
        ok('TC-A16-03 비밀번호 변경: 현재 비밀번호가 틀리면 안 됨, 맞으면 바뀌고 새 비밀번호로 로그인', '일치하지 않습니다' in e2 and not e3 and await pg.locator('.acode-sent').count() == 1, [e2, e3])
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
