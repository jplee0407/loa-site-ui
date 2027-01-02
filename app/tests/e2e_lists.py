# 목록 공통 기간 조회·수신메일·관리자 계정·구매요청 상태·로그인 안내 (2026-12-20 보완) 자동 테스트 (로컬 데이터 모드)
import re, asyncio, datetime, sys, io, openpyxl, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, ROW_JS, ROWS_JS, HEADS_JS, save_app, pdf_down, settle
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await settle(pg, ms)
async def saved(pg, ms): await pg.wait_for_timeout(ms)  # 저장·삭제 뒤: 화면이 멈춰도 뒤에서 자료를 쓰는 중이라 정해진 시간을 기다린다
LONG = '포름알데히드' * 12
async def admin_login(pg, uid, check=None):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await pg.wait_for_selector('.tcode')
    if check: await check(pg)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await pg.wait_for_selector('#dash-cards'); await W(pg, 1200)
async def member_login(pg):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await pg.wait_for_selector('#login-form', state='detached'); await W(pg, 900)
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
        await pg.goto(U + 'admin/products/3'); await W(pg, 1500); await pg.fill('#p-name', LONG); await pg.click('#c-prod .sec-save'); await saved(pg, 1500)
        await member_login(pg)
        await pg.goto(U + 'search?q=71-43-2'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=ask]'); await W(pg, 300); await pg.click('.modal [data-act=ask-send]'); await saved(pg, 1200)
        await admin_login(pg, 'lead')

        # 4. 메일 이력 (12-21): 업무메일 이력(판매 관리) / 시스템 메일 이력(시스템 관리)로 나눔
        await pg.goto(U + 'admin/mails'); await W(pg, 1200)
        rows = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS)
        ok('TC-A9-01 업무메일 이력: 업무 메일만(인증코드 없음)', rows and all('인증코드' not in r for r in rows) and any('문의' in r for r in rows) and await pg.inner_text('h1') == '업무메일 이력', rows[:2])
        ok('TC-A9-02 요청자 = 메일을 일으킨 구매자', any('홍길동' in r and '문의' in r for r in rows), rows[:1])
        await pg.goto(U + 'admin/sys-mails'); await W(pg, 1200); srows = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS)
        ok('TC-A9-03 시스템 메일 화면: 인증코드, 요청자 LOAHUB 시스템, 업무 메일 없음', srows and all('LOAHUB 시스템' in r for r in srows) and any('인증코드' in r for r in srows) and not any('문의' in r.split('\t')[2] for r in srows), srows[:1])
        menus = await pg.evaluate("[...document.querySelectorAll('#anav .a-grp')].map(g => [g.querySelector('.a-lbl').innerText.trim(), [...g.querySelectorAll('.a-sub a')].map(a => a.innerText.trim())])")
        mm = dict(menus); ok('TC-A9-04 메뉴: 판매 관리는 업무 순서이고 맨 아래 업무메일 이력, 시스템 관리에 시스템 메일 이력(보관정보 삭제는 시스템관리자만)', list(mm) == ['대시보드', '기준정보 관리', '상품 관리', '판매 관리', '고객 관리', '시스템 관리', '관리자 매뉴얼'] and mm['판매 관리'] == ['판매문의 이력', '견적서 발급이력', '신청서 접수이력', '견적·신청서 수기발급', '업무메일 이력'] and mm['시스템 관리'] == ['관리자 계정', '시스템 메일 이력', '감사로그'], menus)
        await pg.goto(U + 'admin/mails'); await W(pg, 1000)
        # 3. 긴 물질명: 목록은 한 줄(…), 메일 제목 물질명 30자 + CAS, 보기 창은 줄바꿈(가로 넘침 없음)
        subj = await pg.inner_text('#g .ag-row:has-text("문의") >> nth=0 >> .mail-subj')
        cell = await pg.eval_on_selector('#g .ag-row:has-text("문의") >> nth=0 >> .mail-subj', 'e => [e.scrollWidth > e.clientWidth, getComputedStyle(e).textOverflow, e.getBoundingClientRect().height]')
        ok('TC-A9-05 메일 제목 물질명 30자(…)·CAS 붙임', '…' in subj and '(71-43-2)' in subj and LONG not in subj, subj[:80])
        ok('TC-A9-06 목록의 긴 제목은 한 줄로 줄임', cell[1] == 'ellipsis' and cell[2] < 30, cell)
        ok('TC-A-gridw 목록이 화면 밖으로 넘치지 않음', await pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        await pg.click('#g .ag-row:has-text("문의") >> nth=0 >> .mail-subj'); await W(pg, 400)
        ov = await pg.evaluate("(() => { const m = document.querySelector('.modal'); return [m.scrollWidth <= m.clientWidth + 1, !m.innerText.includes('" + LONG + "')]; })()")
        ok('TC-A9-07 메일 보기 창: 본문의 긴 물질명도 줄임(가로 넘침 없음)', ov[0] and ov[1], ov)
        await pg.click('.modal footer .btn'); await W(pg, 300)
        # 5. 공통 기간 조회
        qb = await pg.eval_on_selector_all('#g .dq button', 'e => e.map(x => x.innerText.trim())')
        await pg.click('#g .dq button >> text=오늘'); await W(pg, 300); day = [await pg.input_value('#g .d1'), await pg.input_value('#g .d2')]
        await pg.click('#g .dq button >> text=7일'); await W(pg, 300); week = [await pg.input_value('#g .d1'), await pg.input_value('#g .d2')]
        gap = lambda v: (datetime.date.fromisoformat(v[1]) - datetime.date.fromisoformat(v[0])).days
        n1 = await pg.locator('#g .ag-row .mail-subj').count()
        await pg.fill('#g .d1', '2099-01-01'); await W(pg, 300)
        ok('TC-COM-01 기간 조회: 빠른 버튼은 오늘·7일·전체, [오늘]은 하루, [7일]은 오늘 포함 7일의 최근 메일, 미래 시작일이면 없음', qb == ['오늘', '7일', '전체'] and gap(day) == 0 and gap(week) == 6 and day[1] == week[1] and n1 >= 1 and '조건에 맞는 자료가 없습니다' in await pg.inner_text('#g'), [qb, day, week, n1])
        await pg.click('#g .dq button >> text=전체'); await W(pg, 300)
        ok('TC-COM-02 [전체]로 기간 해제', await pg.input_value('#g .d1') == '' and await pg.locator('#g .ag-row .mail-subj').count() >= 1)
        miss = []
        for path, sel in [('admin/dashboard', '#dash-mine'), ('admin/requests', '#g'), ('admin/quotes', '#g'), ('admin/inquiries', '#g'), ('admin/members', '#g'), ('admin/notices', '#g'), ('admin/products', '#g'), ('admin/fx', '#fx-hist'), ('admin/seller', '#s-hist'), ('admin/admins', '#g'), ('admin/audit', '#g')]:
            await pg.goto(U + path); await W(pg, 900)
            if await pg.locator(sel + ' .drange').count() != 1: miss.append(path)
        ok('TC-COM-03 날짜 칸이 있는 관리자 목록마다 같은 기간 조회', not miss, miss)
        await pg.goto(U + 'admin/members'); await W(pg, 900)
        ok('TC-COM-04 날짜 칸이 여럿이면 기준 선택(가입일/최근 로그인)', await pg.eval_on_selector_all('#g .drange .dk option', 'e => e.map(x => x.innerText)') == ['가입일', '최근 로그인'])
        await member_login(pg); miss = []
        for path, sel in [('mypage', '#buy'), ('notices', '#ngrid')]:
            await pg.goto(U + path); await W(pg, 1000)
            if await pg.locator(sel + ' .drange').count() < 1: miss.append(path)
        ok('TC-COM-05 회원 화면 목록(마이페이지·공지사항)도 같은 기간 조회', not miss, miss)
        # TC-M5-02 견적 카트 머리글 정렬·페이지 크기 (카트 23줄을 브라우저 저장소에 직접 넣어 시험, 끝나면 지움)
        await pg.evaluate("""() => { const rows = []; for (let i = 0; i < 23; i++) { const d = new Date(Date.now() - i * 3600e3), z = x => ('0' + x).slice(-2);
            rows.push({ cart_item_id: 9000 + i, member_id: 1, product_id: (i % 8) + 1, band_no: 1, opt_doc_yn: 'N', opt_exp_yn: 'N', done_yn: 'N', reg_dt: `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}` }); }
            localStorage.setItem('loadb:tb_cart_item', JSON.stringify({ table: 'tb_cart_item', next_id: 9100, rows })); }""")
        await pg.goto(U + 'cart'); await W(pg, 1200)
        async def pinfo(): return (await pg.locator('#cart tbody tr').count(), (await pg.inner_text('#cart .prange')).strip(), (await pg.inner_text('#cart .ptotal')).strip())
        p20 = await pinfo(); await pg.select_option('#cart .psize', '10'); await W(pg, 300); p10 = await pinfo()
        await pg.click('#cart .pnav button[aria-label=마지막]'); await W(pg, 300); plast = await pinfo()
        await pg.select_option('#cart .psize', '50'); await W(pg, 300); p50 = await pinfo()
        ok('TC-M5-02a 견적 카트 페이지 크기: 기본 20줄(2쪽) → 10줄(3쪽, 마지막 쪽 3줄) → 50줄(1쪽)', p20 == (20, '1 ~ 20 / 23', '2') and p10 == (10, '1 ~ 10 / 23', '3') and plast == (3, '21 ~ 23 / 23', '3') and p50 == (23, '1 ~ 23 / 23', '1'), [p20, p10, plast, p50])
        def won(x): return int(re.sub(r'\D', '', x) or 0)
        async def col(i): return [x.strip() for x in await pg.eval_on_selector_all(f'#cart tbody tr td:nth-child({i + 1})', 'e => e.map(x => x.innerText)')]
        await pg.click('#cart thead th[data-sort="2"]'); await W(pg, 300); up = await col(2); cls1 = await pg.get_attribute('#cart thead th[data-sort="2"]', 'class') or ''
        await pg.click('#cart thead th[data-sort="2"]'); await W(pg, 300); down = await col(2); cls2 = await pg.get_attribute('#cart thead th[data-sort="2"]', 'class') or ''
        ok('TC-M5-02b 머리글(물질명) 누르면 오름차순, 한 번 더 누르면 내림차순', len(up) == 23 and up == sorted(up) and down == sorted(up, reverse=True) and 'asc' in cls1 and 'desc' in cls2, [up[:3], down[:3]])
        await pg.click('#cart thead th[data-sort="6"]'); await W(pg, 300); t1 = [won(x) for x in await col(6)]
        await pg.click('#cart thead th[data-sort="6"]'); await W(pg, 300); t2 = [won(x) for x in await col(6)]
        ok('TC-M5-02c 머리글(견적금액) 정렬: 낮은 순 ↔ 높은 순', t1 == sorted(t1) and t2 == sorted(t1, reverse=True) and t1 != t2, [t1[0], t2[0]])
        await pg.evaluate("localStorage.removeItem('loadb:tb_cart_item')")

        # 2. 구매요청 상태 3가지
        await admin_login(pg, 'lead'); await pg.goto(U + 'admin/requests'); await W(pg, 900)
        ok('TC-A2-ST 구매요청 상태: 접수완료 / 날인본 대기 / 취소', await pg.eval_on_selector_all('#f-st option', 'e => e.map(x => x.innerText)') == ['상태 전체', '접수완료', '날인본 대기', '취소'])

        # 1·6. 관리자 계정: 목록에 최초 등록일·최근 갱신일, 수정 창에서 잠금 / 잠금 해제
        await pg.goto(U + 'admin/admins'); await W(pg, 900)
        heads = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS)
        ok('TC-A10-01 목록에 최초 등록일·최근 갱신일', '최초 등록일' in heads and '최근 갱신일' in heads, heads)
        await pg.click('[data-ed=lee]'); await W(pg, 400); await pg.select_option('#ad-st', 'LOCKED'); await pg.click('#ad-save'); await saved(pg, 1200)
        row = await pg.eval_on_selector('#g .ag-row:has([data-ed=lee])', ROW_JS)
        cells = row.split('\t'); ok('TC-A10-02 수정 창에서 잠금 → 목록 잠금·최근 갱신일 표시', '잠금' in cells[7] and cells[9].startswith('20'), row.replace('\t', ' | '))
        await pg.click('[data-ed=lee]'); await W(pg, 400)
        note = await pg.inner_text('.ad-st-note'); await pg.select_option('#ad-st', 'ACTIVE'); await W(pg, 100); note2 = await pg.inner_text('.ad-st-note')
        await pg.click('#ad-save'); await saved(pg, 1200); row = await pg.eval_on_selector('#g .ag-row:has([data-ed=lee])', ROW_JS)
        ok('TC-A10-03 수정 창에서 잠금 해제(안내 문구) → 사용', '잠긴 계정' in note and '잠금이 풀리' in note2 and '사용' in row and '잠금' not in row, [note, note2])
        await pg.click('[data-ed=lead]'); await W(pg, 400); await pg.select_option('#ad-st', 'LOCKED'); await pg.click('#ad-save'); await saved(pg, 1200)
        ok('TC-A10-04 본인 계정은 잠글 수 없음', '본인 계정은 잠글 수 없습니다' in await pg.inner_text('body')); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.goto(U + 'admin/audit'); await W(pg, 900)
        ok('TC-A10-05 잠금·해제는 감사로그에 남음', '잠금 해제' in await pg.inner_text('#g') and '· 잠금' in await pg.inner_text('#g'))
        # 1. 상품 목록 틀 고정: 물질명·CAS No. 칸과 머리글 줄
        await pg.set_viewport_size({'width': 1100, 'height': 800}); await pg.goto(U + 'admin/products'); await W(pg, 1200)
        fz = await pg.evaluate("""(() => { const g = document.querySelector('#g .ag-root'); const hv = g.querySelector('.ag-body-horizontal-scroll-viewport'), bv = g.querySelector('.ag-grid-viewport') || g.querySelector('.ag-body-vertical-scroll-viewport');
          const H = id => g.querySelector('.ag-header-row-column .ag-header-cell[col-id=' + id + ']'); const pin = ['c0', 'c1'].map(H); const cen = [H('c2')];
          const L = e => e.getBoundingClientRect().left; const p0 = pin.map(L), c0 = L(cen[0]), h0 = g.querySelector('.ag-header').getBoundingClientRect().top;
          hv.scrollLeft = 400; hv.dispatchEvent(new Event('scroll')); bv.scrollTop = 120; bv.dispatchEvent(new Event('scroll'));
          return new Promise(res => setTimeout(() => res({ cols: pin.map(t => t.innerText.trim()), fixed: pin.every((t, i) => Math.abs(L(t) - p0[i]) < 1), moved: c0 - L(cen[0]) > 100,
            headTop: Math.round(Math.abs(g.querySelector('.ag-header').getBoundingClientRect().top - h0)), scrolled: bv.scrollTop > 0 }), 300)); })()""")
        ok('TC-A4-FZ 상품 목록 틀 고정: CAS No.·물질명 칸 고정, 나머지 칸만 가로로 움직임, 머리글 줄 고정', fz['fixed'] and fz['moved'] and fz['headTop'] <= 1 and fz['cols'] == ['CAS No.', '물질명'], fz)
        await pg.set_viewport_size({'width': 1400, 'height': 900})

        # 2·3·4. 날인본 대기: PDF를 내려받으면 날인본 대기 → 업로드 전 취소는 대기에서만 빠짐 → 업로드 뒤 취소만 '취소'
        async def dash(uid='kim'):
            await admin_login(pg, uid); await W(pg, 600)
            return {c: int(await pg.inner_text(f'#dash-mine [data-st="{c}"] b')) for c in ('', 'RECEIVED', 'UPLOAD_WAIT', 'CANCELED')}
        await member_login(pg)
        await pg.goto(U + 'search?q=7440-02-0'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await saved(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await saved(pg, 1500); await save_app(pg); await saved(pg, 1200)
        d0 = await dash()
        ok('TC-A15-W0 신청서 저장만 하고 PDF를 안 받으면 구매요청 아님', d0[''] == 0, d0)
        # 카트에서 다시 [작성]: 작성 중인 신청서를 이어서 염(새로 만들지 않음)
        await member_login(pg); await pg.goto(U + 'cart'); await W(pg, 1200); btn = await pg.inner_text('#cart tbody tr >> nth=0 >> a.btn')
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await saved(pg, 1500); cont = pg.url
        await save_app(pg); await saved(pg, 1200)
        await pg.goto(U + 'mypage'); await W(pg, 1200); nrow = await pg.locator('#buy tbody tr').count()
        ok('TC-M5-26 카트 버튼 이름은 그대로, 작성 중인 신청서가 있으면 같은 건을 엶(구매목록 1건)', btn.strip() == '신청서 작성' and 'app=' in cont and nrow == 1, [btn, cont[-12:], nrow])
        upb = await pg.locator('#buy tbody tr >> nth=0 >> [data-upl]').count()
        await pg.click('#buy tbody tr >> nth=0 >> [data-upl]'); await W(pg, 500); await pg.set_input_files('#upf', {'name': 's.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 x'}); await pg.click('.modal footer .btn.primary'); await saved(pg, 1200)
        em = await pg.inner_text('.modal'); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        ok('TC-M7-NP PDF를 안 받은 건도 [날인본 업로드] 표시, 올리면 "PDF를 먼저 내려받아" 안내', upb == 1 and 'PDF를 먼저 내려받아' in em, em.replace('\n', ' ')[-80:])
        await pg.click('#buy tbody tr >> nth=0 >> a.btn'); await W(pg, 1200); app_url = pg.url
        await pg.goto(app_url.replace('/mypage/', '/application?app=')); await W(pg, 1500); await save_app(pg); await W(pg, 900)
        async with pg.expect_download(timeout=90000) as d: await pdf_down(pg)
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        d1 = await dash()
        ok('TC-A15-W1 PDF를 내려받으면 대시보드 날인본 대기 1', d1['UPLOAD_WAIT'] == 1 and d1['CANCELED'] == 0, d1)
        await pg.goto(U + 'admin/requests'); await W(pg, 900); await pg.select_option('#f-st', 'UPLOAD_WAIT'); await W(pg, 300)
        r = await pg.eval_on_selector('#g .ag-row >> nth=0', ROW_JS)
        ok('TC-A2-W 신청서 접수이력에도 날인본 대기(업로드일 -)', '날인본 대기' in r and r.startswith('-\t'), r.replace('\t', ' | '))
        hd = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS); await pg.click('#g .dq button >> text=7일'); await W(pg, 300)
        wait_in = await pg.locator('#g .ag-row:has-text("날인본 대기")').count()
        top = await pg.evaluate("(() => { const b = document.querySelector('#xls'); return !!b && b.innerText.trim() === '정산 보고서' && !!b.closest('#g .grid-tools') && b.previousElementSibling.classList.contains('gq'); })()")
        ok('TC-A2-D 구매요청: 기간은 업로드일만(기준 선택 없음), 신청서 발행일 칸 없음, 대기 건은 기간과 관계없이 보임, [정산 보고서]는 표 안에서 찾기 오른쪽', await pg.locator('#g .drange .dk').count() == 0 and '신청서 발행일' not in hd and wait_in >= 1 and top, [hd, wait_in, top])
        await pg.click('#g .dq button >> text=전체'); await W(pg, 300)
        await pg.click('#g .ag-row >> nth=0 >> a'); await W(pg, 1200)
        ok('TC-A2-1W 날인본 대기 상세: 신청서는 보이고 날인본은 "아직 올리지 않았습니다"', 'A-' in await pg.inner_text('#doc') and await pg.locator('#no-up').count() == 1)
        await member_login(pg); await pg.goto(app_url); await W(pg, 1200)
        ok('TC-M7-CW 날인본 올리기 전에도 [구매신청 취소] 보임', await pg.locator('#cancel').count() == 1)
        await pg.click('#cancel'); await W(pg, 300); msg = await pg.inner_text('.modal'); await pg.click('.modal [data-ok]'); await saved(pg, 1200)
        ok('TC-M7-CW2 업로드 전 취소: 담당자에게 알리지 않는다는 안내, 상태 취소', '담당자에게는 알리지 않습니다' in msg and '취소' in await pg.inner_text('#pinfo'))
        d2 = await dash()
        ok('TC-A15-W2 업로드 전 취소: 날인본 대기에서만 빠지고 취소 수에 안 들어감', d2['UPLOAD_WAIT'] == 0 and d2['CANCELED'] == 0 and d2[''] == 0, d2)
        await pg.goto(U + 'admin/mails'); await W(pg, 900)
        ok('TC-A9-CW 업로드 전 취소는 취소 메일 없음', '구매신청 취소' not in await pg.inner_text('#g'))
        # 다시 작성 → 새 구매건 → PDF → 업로드 → 취소: 이것만 '취소'로 셈
        await member_login(pg); await pg.goto(app_url); await W(pg, 1200); await pg.click('.btns a:has-text("새 구매건")'); await saved(pg, 1500)
        note = await pg.locator('#canceled-note').count(); old_q = pg.url
        await save_app(pg); await saved(pg, 1500)
        ok('TC-M7-RN 취소 건 다시 작성: 안내 후 저장하면 새 구매건(주소의 번호가 바뀜)', note == 1 and pg.url != old_q and 'app=' in pg.url, [old_q[-8:], pg.url[-8:]])
        app_url2 = U + 'mypage/' + pg.url.split('app=')[1]
        async with pg.expect_download(timeout=90000) as d: await pdf_down(pg)
        await d.value; await W(pg, 800); await pg.click('[data-act=upnow]'); await saved(pg, 500)
        await pg.set_input_files('#upf', {'name': 'signed.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 signed'}); await pg.click('.modal footer .btn.primary'); await saved(pg, 1500)
        d3 = await dash()
        ok('TC-A15-W3 업로드하면 접수완료(대기 0)', d3['RECEIVED'] == 1 and d3['UPLOAD_WAIT'] == 0, d3)
        # 0. 정산 보고서 엑셀: 금액 = 접수된 신청서 금액, 보고서 형식
        await pg.goto(U + 'admin/requests'); await W(pg, 1000); amt = (await pg.eval_on_selector('#g .ag-row:has-text("접수완료") >> nth=0', ROW_JS)).split('\t')[5]
        await pg.click('#xls'); await W(pg, 300); note = await pg.inner_text('#xls-note')
        await pg.check('input[name=xm][value=custom]'); await pg.fill('#xls-d1', '2024-01-01'); await pg.click('#xls-go'); await saved(pg, 500)
        ok('TC-A2-XL4 정산 보고서 기간이 1년을 넘으면 내려받지 않고 안내', '최대 1년까지' in await pg.inner_text('body') and await pg.locator('#xls-go').count() == 1)
        await pg.check('input[name=xm][value=screen]')
        async with pg.expect_download(timeout=60000) as d: await pg.click('#xls-go')
        dl = await d.value; wb = openpyxl.load_workbook(io.BytesIO(open(await dl.path(), 'rb').read()))
        ws = wb['정산 보고서']; vals = [[c.value for c in r] for r in ws.iter_rows()]
        tot = [r for r in vals if isinstance(r[0], str) and r[0].startswith('합계')]
        want = int(amt.replace(',', '').replace('원', '').strip())
        ok('TC-A2-XL 정산 보고서: 제목·요약·소계·합계, 합계 = 접수된 신청서 금액, 건별 합계 시트', vals[0][0] == '구매요청 정산 보고서' and tot and tot[0][12] == want and '건별 합계' in wb.sheetnames and ws.freeze_panes is not None, [dl.suggested_filename, tot[0][12] if tot else None, want])
        ok('TC-A2-XL2 안내: 금액·환율은 기준 견적서 값', '기준 견적서 값' in note, note[:60])
        await member_login(pg); await pg.goto(app_url2); await W(pg, 1200); await pg.click('#cancel'); await W(pg, 300); await pg.click('.modal [data-ok]'); await saved(pg, 1200)
        h = await pg.inner_text('#hist')
        ok('TC-M7-H 업로드 뒤 취소 이력: "구매자 취소 · 취소 메일 발송"만, "업로드 전" 줄 없음', '취소 메일 발송' in h and '업로드 전' not in h, h.split('\n')[:3])
        d4 = await dash()
        ok('TC-A15-W4 업로드 뒤 취소는 취소 1', d4['CANCELED'] == 1 and d4['RECEIVED'] == 0, d4)
        await pg.goto(U + 'admin/mails'); await W(pg, 900)
        ok('TC-A9-C 업로드 뒤 취소는 취소 메일', '구매신청 취소' in await pg.inner_text('#g'))
        # 업로드 뒤 취소한 건을 다시 작성해도 예전 건은 '취소'로 남음
        await member_login(pg); await pg.goto(app_url2); await W(pg, 1200); await pg.click('.btns a:has-text("새 구매건")'); await saved(pg, 1500)
        await save_app(pg); await saved(pg, 1500)
        async with pg.expect_download(timeout=90000) as d: await pdf_down(pg)
        await d.value; await W(pg, 800); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
        await pg.goto(U + 'mypage'); await W(pg, 1200); sts = await pg.eval_on_selector_all('#buy tbody tr td:nth-child(6)', 'e => e.map(x => x.innerText.trim())')
        d5 = await dash()
        ok('TC-A15-W5 다시 작성해도 예전 건은 취소로 남고(취소 1), 새 건은 날인본 대기 1', d5['CANCELED'] == 1 and d5['UPLOAD_WAIT'] == 1, d5)
        ok('TC-M7-RN2 구매목록: 취소 2건(업로드 전·뒤) + 새 건 1건', sorted(sts) == sorted(['취소', '취소', '날인본 업로드']), sts)
        # 10. 상품 목록 엑셀(보고서 형식): 범위를 묻는 창 — 전체(기본) / 기간 선택 (12-21)
        await admin_login(pg, 'lead'); await pg.goto(U + 'admin/products'); await W(pg, 1200); await pg.select_option('#f-k', 'Y'); await W(pg, 300)
        await pg.click('#p-xls'); await W(pg, 400); dflt = await pg.eval_on_selector('input[name=pm][value=all]', 'e => e.checked')
        n = int((await pg.inner_text('.xl-opt:has(input[value=all]) b')).replace('개', ''))
        await pg.check('input[name=pm][value=range]'); await pg.fill('#px-d1', '2099-01-01'); await W(pg, 200); c0 = await pg.inner_text('#px-cnt'); await pg.click('#px-go'); await saved(pg, 500); none = await pg.inner_text('body')
        await pg.fill('#px-d1', '2026-12-18'); await pg.fill('#px-d2', '2026-12-18'); await pg.select_option('#px-k', 'reg_dt'); await W(pg, 200); c1 = await pg.inner_text('#px-cnt')
        ok('TC-A4-XL5 상품 엑셀 범위 창: 전체가 기본, 기간 선택(기준 날짜) 건수, 없으면 안내', dflt and c0 == '0개' and '조건에 맞는 상품이 없습니다' in none and int(c1.replace('개', '')) >= 1, [dflt, c0, c1, n])
        await pg.check('input[name=pm][value=all]')
        async with pg.expect_download(timeout=60000) as d: await pg.click('#px-go')
        dl = await d.value; wb = openpyxl.load_workbook(io.BytesIO(open(await dl.path(), 'rb').read())); ws = wb.active
        hdr = [c.value for c in next(r for r in ws.iter_rows() if r[0].value == 'No')]; body = [r for r in ws.iter_rows(values_only=True) if isinstance(r[0], int)]
        ok('TC-A4-XL 상품 목록 엑셀: 제목·조건(전체)·머리글 고정, 전체 상품 수 그대로(화면 필터와 따로)', ws['A1'].value == '상품 목록 (항목별 가격 포함)' and ws['A2'].value.startswith('조건: 전체') and 'CAS No.' in hdr and len(body) == n and ws.freeze_panes is not None and dl.suggested_filename.startswith('상품목록_'), [dl.suggested_filename, len(body), n])
        ni = next(r for r in body if r[3] == '7440-02-0'); ci = {h: k for k, h in enumerate(hdr)}
        grp = [c.value for c in next(r for r in ws.iter_rows() if r[0].value == '기본 정보') if c.value]
        ok('TC-A4-XL3 상품 엑셀: 견적 담당자·[별지 2] 항목별 가격(묶음 머리글, 판매 안 하는 구간 -)·항목별 가격 시트', '견적 담당자' in ci and ni[ci['견적 담당자']] == '최팀장' and isinstance(ni[ci['협의체 운영비용']], (int, float)) and grp[:2] == ['기본 정보', '참조권 구매비용 (부가세 별도)'] and '항목별 가격' in wb.sheetnames and wb['항목별 가격'].max_row > 9 and '최초 등록일' in ci, [ni[ci['견적 담당자']], grp])
        fd = next(r for r in body if r[ci['최대 톤수']] != '1,000톤 이상')
        ok('TC-A4-XL4 최대 톤수보다 큰 구간 가격은 "-"', fd[ci['시험자료 참조권\n1,000톤 이상']] == '-', fd[3])
        # 12-21 2차 화면 정리: 칸 순서·안내 한 줄·가격 이력 표·회원 검색·수입인지 쉼표·공통 비고 안내
        H = lambda: pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS)
        # 날짜는 시간까지, 문의 이력은 문의 일시가 첫 칸 (12-26 상무)
        TIMED = lambda col: pg.eval_on_selector_all(f'#g .ag-row .ag-cell[col-id={col}]', 'e => e.map(x => x.innerText.trim()).filter(t => t && t !== "-")')
        await pg.goto(U + 'admin/inquiries'); await W(pg, 1000); hq = await H(); shown = {'inquiries': await TIMED('c0')}
        for path, col in (('requests', 'c0'), ('quotes', 'c0'), ('products', 'c7'), ('notices', 'c4'), ('admins', 'c8')):
            await pg.goto(U + 'admin/' + path); await W(pg, 1000); shown[path] = await TIMED(col)
        ok('TC-A-DT 관리자 목록의 날짜를 시간까지', all(shown[k] for k in shown if k != 'inquiries') and all(re.fullmatch(r'\d{4}-\d\d-\d\d \d\d:\d\d', t) for v in shown.values() for t in v), {k: v[:1] for k, v in shown.items()})
        ok('TC-A5-C 문의 이력 칸 순서: 문의 일시부터', hq == ['문의 일시', '물질', 'CAS', '회사명', '문의자', '톤수', '문의 내용'], hq)
        await pg.goto(U + 'admin/requests'); await W(pg, 1000); h2 = await H(); gl = await pg.eval_on_selector('#req-guide', 'e => e.getBoundingClientRect().height < 26')
        ok('TC-A2-C 구매요청 칸 순서·안내 한 줄', h2 == ['업로드일', '구매업체', 'CAS', '물질명', '등록 구분·톤수·용도', '금액', '상태', '실무 담당자', '문서번호'] and gl, h2)
        await pg.goto(U + 'admin/quotes'); await W(pg, 1000); h3 = await H()
        ok('TC-A3-C 견적서 발급이력 칸 순서(견적번호는 맨 끝)', h3 == ['발행일', '업체명', '담당자', 'CAS', '물질명', '등록 구분·톤수·용도', '금액', '견적번호'], h3)
        await pg.goto(U + 'admin/products'); await W(pg, 1000); h4 = await H()
        ok('TC-A4-C 상품 목록 칸 순서, 최초 등록일은 화면에 없음', h4 == ['CAS No.', '물질명', 'KE 번호', '판매 구분', '실무 담당자', '담당팀', '최대 톤수', '최종 수정일', '가격 이력', ''] and await pg.eval_on_selector_all('#g .drange .dk option', 'e => e.map(x => x.innerText)') == ['최종 수정일', '최초 등록일'], h4)
        await pg.goto(U + 'admin/products/2'); await W(pg, 1200); await pg.locator('#prices input[data-item]').first.fill('7,000,000'); await pg.click('[data-sec=가격]'); await saved(pg, 1200)
        await pg.locator('#prices input[data-item]').first.fill('7,500,000'); await pg.click('[data-sec=가격]'); await saved(pg, 1200)
        await pg.goto(U + 'admin/products'); await W(pg, 1000); await pg.click('[data-hist="2"]'); await W(pg, 1000)
        mh = await pg.eval_on_selector_all('#ph-matrix thead th', 'e => e.map(x => x.innerText.replace(/\\s+/g, " ").trim())')
        op = await pg.eval_on_selector_all('#ph-matrix tr[data-item=OP] td', 'e => e.map(x => [x.innerText.replace(/\\s+/g, " "), x.className])')
        ok('TC-A4-3 가격 변동 이력: 항목 × 시점 표(최초 등록 → 1차 → 2차·현재), 바뀐 칸 색·증감', len(mh) == 4 and mh[1].startswith('최초 등록') and '현재' in mh[3] and '7,000,000' in op[1][0] and 'chg' in op[1][1] and '7,500,000' in op[2][0] and '▲ 500,000' in op[2][0] and await pg.locator('#ph-log tbody tr').count() == 2, [mh, op])
        await pg.click('.modal footer a.btn:has-text("상품 수정")'); await W(pg, 1200); gone = await pg.locator('.modal').count() == 0 and '/admin/products/2' in pg.url
        await pg.goto(U + 'admin/products'); await W(pg, 900)
        ok('TC-A4-3b 이력 창 [상품 수정]: 창이 닫히고 수정 화면으로, 목록에 돌아와도 창 없음', gone and await pg.locator('.modal').count() == 0, pg.url)
        await pg.goto(U + 'admin/products/2'); await W(pg, 1200)
        sf = await pg.evaluate("[...document.querySelectorAll('section.panel.cat')].map(sc => { const b = sc.querySelector('.sec-save'), h = b && b.closest('h2'); return !!h && b.getBoundingClientRect().right > sc.getBoundingClientRect().right - 40; })")
        ok('TC-A4-1-SV 구분 저장 버튼: 4개 구분 모두 제목 줄 오른쪽', len(sf) == 4 and all(sf), sf)
        await pg.goto(U + 'admin/mails'); await W(pg, 1000); hm = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS)
        ok('TC-A9-08 업무메일 이력 칸 순서: 보낸 일시·결과·구분·요청자·받는 사람·제목', hm[:6] == ['보낸 일시', '결과', '구분', '요청자', '받는 사람', '제목'], hm)
        await pg.goto(U + 'admin/requests'); await W(pg, 1000); await pg.click('#g .dq button >> text=7일'); await W(pg, 300); d1 = await pg.input_value('#g .d1')
        await pg.click('#xls'); await W(pg, 400); scr = await pg.inner_text('#xls-screen'); dis = await pg.is_disabled('#xls-d1'); await pg.check('input[name=xm][value=custom]'); await W(pg, 200); en = not await pg.is_disabled('#xls-d1')
        await pg.fill('#xls-d1', '2026-12-20'); await pg.fill('#xls-d2', '2026-12-01'); await pg.click('#xls-go'); await saved(pg, 500); bad = '시작일이 종료일보다 늦습니다' in await pg.inner_text('body')
        ok('TC-A2-XL3 정산 보고서 창: 기본 = 화면 조회 기간(7일), 직접 입력 선택 시 날짜 입력, 앞뒤가 바뀐 기간은 안내', d1 and scr.startswith(d1) and dis and en and bad, [scr, d1])
        await pg.click('.modal footer .btn.ghost'); await W(pg, 300); await pg.click('#g .dq button >> text=전체'); await W(pg, 300)
        await pg.goto(U + 'admin/members'); await W(pg, 1000); await pg.fill('#f-co', '예시'); await W(pg, 300); n1 = await pg.locator('#g .ag-row:has([data-ed])').count()
        await pg.fill('#f-co', '없는회사'); await W(pg, 300); n2 = await pg.locator('#g .ag-row:has([data-ed])').count(); await pg.fill('#f-co', ''); await pg.fill('#f-nm', '홍길'); await W(pg, 300); r3 = await pg.eval_on_selector_all('#g .ag-row:has([data-ed])', 'e => e.map(x => x.innerText)')
        ok('TC-A6-S 회원 목록 회사명·회원명 검색', n1 >= 1 and n2 == 0 and r3 and all('홍길' in x for x in r3), [n1, n2, len(r3)])
        await pg.goto(U + 'admin/quote-setting'); await W(pg, 1000); await pg.fill('#q-st-LARGE', '1234567'); v = await pg.input_value('#q-st-LARGE'); await pg.fill('#q-st-LARGE', '200000')
        ok('TC-A12-01 정부수입인지 3자리 쉼표·공통 비고 안내', v == '1,234,567' and await pg.input_value('#q-st-LARGE') == '200,000' and '견적서 비고에 들어갑니다' in await pg.inner_text('#q-notes-help'), v)
        # 5-S. 관리자 목록 위 검색 조건(칸 필터 말고 위쪽 도구 줄): 조건을 넣으면 화면의 모든 줄이 조건에 맞고, 풀면 원래 건수로 돌아옴 (12-22)
        # 여기서부터는 새 탭에서 이어 본다 (12-26)
        old = pg; pg = await c.new_page(); await old.close(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept())); await pg.goto(U)
        await admin_login(pg, 'lead')
        async def grid():
            if await pg.locator('#g .psize').count(): await pg.select_option('#g .psize', '1000'); await W(pg, 300)
            hd = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS)
            return hd, [r.split('\t') for r in await pg.eval_on_selector_all('#g .ag-row', ROWS_JS)]
        async def srch(tc, path, act, col, pred, undo, need=True):
            await pg.goto(U + path); await W(pg, 1200); hd, r0 = await grid(); await act(); await W(pg, 400); _, r1 = await grid()
            i = hd.index(col); bad = [r[i] for r in r1 if not pred(r[i])][:3]; await undo(); await W(pg, 400); _, r2 = await grid()
            ok(tc, not bad and len(r1) <= len(r0) and len(r2) == len(r0) and (len(r1) > 0 or not need), {'전체': len(r0), '걸러짐': len(r1), '푼 뒤': len(r2), '안 맞는 줄': bad})
        async def first_cell(path, col):
            await pg.goto(U + path); await W(pg, 1200); hd, r = await grid(); return r[0][hd.index(col)] if r and r[0][0] else ''
        cas = await first_cell('admin/requests', 'CAS')
        await srch('TC-S-01 구매요청: CAS 번호 검색', 'admin/requests', lambda: pg.fill('#f-cas', cas), 'CAS', lambda v: cas in v, lambda: pg.fill('#f-cas', ''))
        await srch('TC-S-02 구매요청: 상태(취소)', 'admin/requests', lambda: pg.select_option('#f-st', 'CANCELED'), '상태', lambda v: v == '취소', lambda: pg.select_option('#f-st', ''))
        mine_res = []  # 실무 담당자 kim·lee 로 각각 로그인해 [내 담당만] 건수 = 담당자 칸이 나인 줄 수
        for uid, nm in (('kim', '김담당'), ('lee', '이담당')):
            await admin_login(pg, uid); await pg.goto(U + 'admin/requests'); await W(pg, 1200); await grid()
            own = await pg.eval_on_selector_all('#g .ag-row .ag-cell[col-id=c7]', 'e => e.map(x => x.innerText.trim())')
            await pg.check('.mine'); await W(pg, 400); n_mine = await pg.locator('#g .ag-row').count(); await pg.uncheck('.mine'); await W(pg, 400); n_all = await pg.locator('#g .ag-row').count()
            mine_res.append((uid, n_all, n_mine, sum(1 for t in own if nm in t), len(own)))
        ok('TC-S-03 구매요청: 내 담당만 = 실무 담당자 칸이 나인 줄 수(김담당·이담당 각각, 적어도 한 명은 1건 이상)', all(a == o and m == e for _, a, m, e, o in mine_res) and any(m > 0 for _, _, m, _, _ in mine_res), mine_res)
        await admin_login(pg, 'lead')
        qcas = await first_cell('admin/quotes', 'CAS')
        await srch('TC-S-04 견적서 발급이력: CAS 번호 검색', 'admin/quotes', lambda: pg.fill('#f-cas', qcas), 'CAS', lambda v: qcas in v, lambda: pg.fill('#f-cas', ''), need=bool(qcas))
        # 견적발급·문의 [내 담당만]: 담당자 = 물질(상품)의 담당자. 상품 목록에서 담당자별 CAS를 읽어 기대 건수를 셈. 이담당 물질(67-56-1)로 문의 1건을 더 만듦
        await pg.goto(U + 'admin/products'); await W(pg, 1200); own_cas = {}; pr = await pg.eval_on_selector_all('#g .ag-row', "e => e.map(r => [r.querySelector('.owner-sel').selectedOptions[0].text, r.querySelector('.ag-cell[col-id=c0]').innerText.trim()])")
        for nm, cas_no in pr: own_cas.setdefault(nm, set()).add(cas_no)
        await member_login(pg); await pg.goto(U + 'search?q=67-56-1'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=ask]'); await W(pg, 300); await pg.click('.modal [data-act=ask-send]'); await saved(pg, 1200)
        res = {'quotes': [], 'inquiries': []}
        for uid, nm in (('kim', '김담당'), ('lee', '이담당')):
            await admin_login(pg, uid)
            for path in res:
                await pg.goto(U + 'admin/' + path); await W(pg, 1200); hd, r0 = await grid(); ci = hd.index('CAS')
                exp = sum(1 for r in r0 if r[0] and set(r[ci].split()) & own_cas.get(nm, set()))
                await pg.check('.mine'); await W(pg, 400); _, r1 = await grid(); n1 = len([r for r in r1 if r[0]]); await pg.uncheck('.mine'); await W(pg, 400); _, r2 = await grid()
                res[path].append((uid, len(r0), n1, exp, len(r2)))
        own_rows = []  # 상품 목록 [내 담당만]: 처음에는 꺼짐, 켜면 담당자 칸이 나인 줄만
        for uid, nm in (('kim', '김담당'), ('lee', '이담당')):
            await admin_login(pg, uid); await pg.goto(U + 'admin/products'); await W(pg, 1200); names = lambda: pg.eval_on_selector_all('#g .ag-row .owner-sel', 'e => e.map(x => x.selectedOptions[0].text)')
            off, every = not await pg.is_checked('.mine'), await names(); await pg.check('.mine'); await W(pg, 400); own = await names(); await pg.uncheck('.mine'); await W(pg, 400)
            own_rows.append(off and len(own) > 0 and own == [n for n in every if n == nm] and await names() == every)
        ok('TC-S-11 상품 목록: 내 담당만(처음에는 꺼짐, 김담당·이담당 각각), 풀면 원래대로', own_rows == [True, True], own_rows)
        for tc, path in (('TC-S-05 견적서 발급이력', 'quotes'), ('TC-S-06 문의 이력', 'inquiries')):
            v = res[path]; ok(tc + ': 내 담당만 = 내 담당 물질의 줄 수(김담당·이담당 각각, 적어도 한 명은 1건 이상), 풀면 원래대로', all(n1 == e and a == b for _, a, n1, e, b in v) and any(n1 > 0 for _, _, n1, _, _ in v), v)
        await admin_login(pg, 'lead')
        await pg.goto(U + 'admin/mails'); await W(pg, 1000); mk = await pg.eval_on_selector('#f-k', 'e => [...e.options].filter(o => o.value).map(o => [o.value, o.text])[0] || ["", ""]')
        await srch('TC-S-07 업무메일 이력: 구분(' + mk[1] + ')', 'admin/mails', lambda: pg.select_option('#f-k', mk[0]), '구분', lambda v: v == mk[1], lambda: pg.select_option('#f-k', ''), need=bool(mk[0]))
        await srch('TC-S-08 상품 목록: 판매 구분(판매)', 'admin/products', lambda: pg.select_option('#f-k', 'Y'), '판매 구분', lambda v: v == '판매', lambda: pg.select_option('#f-k', ''))
        await pg.goto(U + 'admin/products'); await W(pg, 1200); await pg.select_option('#f-c', 'Y'); await W(pg, 500); kc = sorted(await pg.eval_on_selector_all('#g .ag-row .ag-cell[col-id=c0]', 'e => e.map(x => x.innerText.trim())'))
        want = await pg.evaluate("() => JSON.parse(localStorage.getItem('loadb:tb_product')).rows.filter(p => p.del_yn !== 'Y' && p.status_cd === 'ON_SALE' && p.sale_yn === 'Y' && p.kcia_yn === 'Y').map(p => p.cas_no).sort()"); ok('TC-S-09 상품 목록: 화산협 구분(화산협)', kc == sorted(want) and len(kc) > 0, (kc, want))
        STOP = "s => JSON.parse(localStorage.getItem('loadb:tb_product')).rows.filter(p => p.del_yn !== 'Y' && p.status_cd === s).map(p => p.cas_no).sort()"; CAS = lambda: pg.eval_on_selector_all('#g .ag-row .ag-cell[col-id=c0]', 'e => e.map(x => x.innerText.trim()).sort()')
        await pg.goto(U + 'admin/products'); await W(pg, 1200); sale = await CAS(); note = await pg.inner_text('#p-sale'); ys = [(await pg.locator(x).first.bounding_box())['y'] for x in ('#g .d1', '#g .gq')]; await pg.click('#p-stopped'); await W(pg, 500); stop = await CAS(); await pg.click('#p-stopped'); await W(pg, 500); back = await CAS()
        ok('TC-S-10 상품 목록: 판매중만 안내와 함께 보이고, 판매중지는 따로 본다. 찾기 칸은 기간과 같은 줄', sale == back == await pg.evaluate(STOP, 'ON_SALE') and stop == await pg.evaluate(STOP, 'STOPPED') and len(stop) > 0 and '판매중인 상품만' in note and abs(ys[0] - ys[1]) < 8, [sale, stop, ys])
        await srch('TC-S-12 회원 목록: 상태(정상)', 'admin/members', lambda: pg.select_option('#f-s', 'ACTIVE'), '상태', lambda v: v == '정상', lambda: pg.select_option('#f-s', ''))
        await srch('TC-S-13 감사로그: 구분(로그인)', 'admin/audit', lambda: pg.select_option('#f-a', 'LOGIN'), '구분', lambda v: v == '로그인', lambda: pg.select_option('#f-a', ''))
        await srch('TC-S-14 감사로그: 사용자 구분(관리자)', 'admin/audit', lambda: pg.select_option('#f-t', 'ADMIN'), '사용자 구분', lambda v: v == '관리자', lambda: pg.select_option('#f-t', ''))
        await srch('TC-S-15 상품 목록: 표 안에서 찾기(니켈)', 'admin/products', lambda: pg.fill('#g .gq', '니켈'), '물질명', lambda v: '니켈' in v, lambda: pg.fill('#g .gq', ''))

        # 6. 관리자 내 정보
        await admin_login(pg, 'kim'); await pg.click('#a-me'); await W(pg, 1000)
        acct = await pg.inner_text('#me-acct')
        await pg.fill('#me-form input >> nth=1', '자동직책'); await pg.click('#me-form .btn.primary'); await saved(pg, 1000); await pg.reload(); await W(pg, 1200)
        ok('TC-A16-01 내 정보: 오른쪽 위 이름으로 열림, 아이디·권한 표시, 직책 저장', 'kim' in acct and '실무 담당자' in acct and await pg.input_value('#me-form input >> nth=1') == '자동직책', acct.replace('\n', ' ')[:60])
        await pg.fill('#me-form input[type=email]', 'kim-new@example.com'); await W(pg, 200); await pg.click('#me-form .btn.primary'); await saved(pg, 800); e1 = await pg.inner_text('#me-err')
        await pg.fill('#me-cur', 'test1234!'); await pg.click('#me-form .btn.primary'); await saved(pg, 1000)
        ok('TC-A16-02 이메일 변경은 현재 비밀번호가 있어야 저장', '현재 비밀번호' in e1 and await pg.input_value('#me-form input[type=email]') == 'kim-new@example.com' and await pg.locator('#me-cur').count() == 0, e1)
        pws = pg.locator('#me-pw input'); await pws.nth(0).fill('wrong999!'); await pws.nth(1).fill('Newpass12!'); await pws.nth(2).fill('Newpass12!'); await pg.click('#me-pw .btn.primary'); await saved(pg, 800); e2 = await pg.inner_text('#me-pw-err')
        await pws.nth(0).fill('test1234!'); await pg.click('#me-pw .btn.primary'); await saved(pg, 1200); e3 = await pg.inner_text('#me-pw-err')
        await pg.click('header a:has-text("로그아웃")'); await saved(pg, 800); await pg.goto(U + 'admin/login'); await W(pg, 600); await pg.fill('#aid', 'kim'); await pg.fill('#apw', 'Newpass12!'); await pg.click('#alogin .btn.primary'); await saved(pg, 1200)
        ok('TC-A16-03 비밀번호 변경: 현재 비밀번호가 틀리면 안 됨, 맞으면 바뀌고 새 비밀번호로 로그인', '일치하지 않습니다' in e2 and not e3 and await pg.locator('.acode-sent').count() == 1, [e2, e3])
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
