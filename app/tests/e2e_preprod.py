# '운영 전 확인' 항목 자동 테스트 (2026-12-21): 예전에는 사람이 확인하던 12건
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_preprod.py
# 앞부분은 로컬 데이터 모드, 마지막(읽기 전용·동시 저장)은 GitHub 저장소 흉내(fakegh)로 실행
import asyncio, base64, json, os, sys, datetime
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__)); from fakegh import FakeGH
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, expire_quotes, ROW_JS, ROWS_JS, HEADS_JS, save_app, pdf_down
U = target(); R = []
def until(n):  # 오늘 + n개월, 달 끝은 그달 마지막 날 (domain/quoteValid.js 와 같은 규칙)
    import calendar; t = datetime.date.today(); y, m = t.year + (t.month - 1 + n) // 12, (t.month - 1 + n) % 12 + 1
    return datetime.date(y, m, min(t.day, calendar.monthrange(y, m)[1])).isoformat()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
DATA = os.path.join(os.path.dirname(__file__), '..', '..', 'data')
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
def seed(t): return json.load(open(os.path.join(DATA, t + '.json'), encoding='utf-8'))
async def patch(pg, table, js):  # 저장소 표를 직접 바꿈(다른 사람이 바꾼 것과 같음, 로컬 데이터)
    await pg.evaluate("([k, seed, js]) => { let t = JSON.parse(localStorage.getItem(k) || 'null') || seed; (new Function('t', js))(t); localStorage.setItem(k, JSON.stringify(t)); }", ['loadb:' + table, seed(table), js]); await W(pg, 3300)
async def logout(pg): await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
async def admin_login(pg, uid):
    await logout(pg); await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 900)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1200)
async def member_login(pg):
    await logout(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
async def add_cart(pg, cas):
    await pg.goto(U + 'search?q=' + cas); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    while await pg.locator('.modal').count(): await pg.locator('.modal footer .btn.ghost, .modal footer .btn').first.click(); await W(pg, 300)
async def close_modals(pg):
    while await pg.locator('.modal footer .btn.ghost').count(): await pg.locator('.modal footer .btn.ghost').first.click(); await W(pg, 300)
async def quote_text(pg, cas):  # 견적 카트에서 그 물질의 물질별 견적서 → 본문
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click(f'#cart tbody tr:has-text("{cas}") [data-quote-one]'); await W(pg, 2200)
    t = await pg.inner_text('.modal .qdoc'); await close_modals(pg); return t
async def admin_seller_tel(pg, tel):
    await pg.goto(U + 'admin/seller'); await W(pg); await pg.fill('#s-tel', tel); await pg.click('#sform .btn.primary'); await W(pg, 1200)

async def local_part(b):
    c = await b.new_context(viewport={'width': 1400, 'height': 1000}, accept_downloads=True)
    await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
    pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")

    # ── TC-A7-02 새 공지는 3일간 New: 오늘·2일 전은 New, 3일 전은 New 아님
    d = lambda n: (datetime.date.today() - datetime.timedelta(days=n)).isoformat() + 'T09:00:00'
    ids = [n['notice_id'] for n in seed('tb_notice')['rows'] if n['del_yn'] == 'N' and n['target_cd'] == 'ALL'][:3]
    await patch(pg, 'tb_notice', "const d = %s; t.rows.filter(n => %s.includes(n.notice_id)).forEach((n, i) => { n.reg_dt = d[i]; n.title = '[New시험' + i + '] ' + n.title; }); t.rows.forEach(n => { if (!%s.includes(n.notice_id)) n.reg_dt = '2026-01-01T09:00:00'; })" % (json.dumps([d(0), d(2), d(3)]), json.dumps(ids), json.dumps(ids)))
    await pg.goto(U + 'notices'); await W(pg, 1200)
    nw = [await pg.locator(f'#ngrid tbody tr:has-text("[New시험{i}]") .new-badge').count() for i in range(3)]
    ok('TC-A7-02 공지 New: 오늘·2일 전 등록은 New, 3일 전은 없음', nw == [1, 1, 0], nw)
    ok('TC-A7-02 맨 위 메뉴 공지사항에도 New', await pg.locator('.notice-link .new-badge').count() >= 1)

    # ── TC-M2-03 회원가입 인증코드 5분 경과 → 다시 받기 안내
    await pg.goto(U + 'signup'); await W(pg); await pg.check('#agree-all'); await pg.click('.step >> nth=0 >> .btn.primary'); await W(pg, 300)
    await pg.fill('#bizno', '111-22-39995'); await pg.click('#biz-check'); await W(pg, 600)
    await pg.fill('#company', '만료시험(주)'); await pg.fill('#ceo', '이대표'); await pg.select_option('#csize', 'LARGE')
    await pg.click('#addr-btn'); await W(pg, 300); await pg.click('#aq .btn'); await pg.click('#ares li >> nth=0 >> button'); await W(pg, 200); await pg.fill('#addr2', '5층')
    await pg.set_input_files('#bizfile', {'name': 'biz.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 test'})
    await pg.click('.step >> nth=1 >> .btn.primary'); await W(pg, 400)
    await pg.fill('#email', 'expire9@test.co.kr'); await pg.click('#code-send'); await W(pg, 900); code = (await pg.inner_text('#ecode-test .tcode')).strip()
    await patch(pg, 'tb_auth_code', "t.rows.filter(r => r.auth_code === %r).forEach(r => { r.expire_dt = '2026-01-01T00:00:00'; })" % code)
    await pg.fill('#ecode', code); await pg.click('#code-ok'); await W(pg, 700); msg = await pg.inner_text('#ecode-msg')
    ok('TC-M2-03 인증코드 5분 경과: 유효시간 지남 + [다시 받기] 안내, 인증 안 됨', '유효시간' in msg and '지났습니다' in msg and '다시 받기' in msg, msg)
    ok('TC-M2-03 [다시 받기] 버튼 안내(1분 뒤 다시 받을 수 있음)', '다시 받기' in await pg.inner_text('#code-send'), await pg.inner_text('#code-send'))

    # ── 관리자(LEAD): 견적유효기간·견적 담당자·판매 재개·삭제·신청서 개별 문구
    await admin_login(pg, 'lead')
    await pg.goto(U + 'admin/quote-setting'); await W(pg, 900); V = '#q-valid-kcia '; ex0 = await pg.inner_text(V + '.ex'); await pg.fill(V + '.n', '0'); bad = not await pg.eval_on_selector(V + '.n', 'e => e.checkValidity()')
    ok('TC-A-09b 견적유효기간 입력: 발급일로부터 N개월(숫자), 예시 날짜 표시, 0개월은 저장 안 됨', await pg.get_attribute(V + '.n', 'type') == 'number' and await pg.locator('#q-valid-other .n').count() == 1 and until(1) in ex0 and bad, ex0)
    day = until(3); picked = lambda: pg.eval_on_selector_all(V + 'select', "e => e.map(x => x.value.padStart(2, '0')).join('-')")
    async def pick(ymd):  # 년 → 월 → 일 순서로 고른다
        for part, v in zip('ymd', ymd.split('-')): await pg.select_option(V + f'[data-part={part}]', str(int(v)))
    await pg.check(V + 'input[value=D]'); last = f'{datetime.date.today().year + 1}-12-31'; await pick(last); await pg.click('#qform .btn.primary'); await W(pg, 900); late = (last <= until(12) or '12개월' in await pg.inner_text('body')) and (last <= until(12) or await pg.evaluate("((JSON.parse(localStorage.getItem('loadb:tb_quote_setting') || 'null') || { rows: [{}] }).rows[0].valid_until_dt) ?? null") is None); await pick(day); exd = await pg.inner_text(V + '.ex'); await pg.click('#qform .btn.primary'); await W(pg, 1200)
    await pg.click('#arefresh'); await W(pg, 1200); ok('TC-A-09c 견적유효기간을 마지막 날짜로: 12개월 안만, 저장한 날짜가 그대로 보임', late and day + '까지' in exd and await picked() == day and await pg.is_checked(V + 'input[value=D]') and await pg.is_disabled(V + '.n') and not await pg.locator('#valid-chip').count(), exd)
    await pg.evaluate("() => { const k = 'loadb:tb_quote_setting', t = JSON.parse(localStorage.getItem(k)); t.rows[0].valid_until_dt = '2026-01-02'; localStorage.setItem(k, JSON.stringify(t)); }"); await pg.reload(); await W(pg, 1500); chip = await pg.inner_text('#valid-chip') if await pg.locator('#valid-chip').count() else ''
    ok('TC-A-09d 정한 날짜가 지나면 개월로 돌아가고 맨 위와 화면에 알림', '1개월로 돌아감' in chip.replace('1 개월', '1개월') and '2026-01-02' in await pg.inner_text(V + '.passed') and await pg.is_checked(V + 'input[value=M]'), chip)
    await pg.fill(V + '.n', '2'); await pg.click('#qform .btn.primary'); await W(pg, 1200); ok('TC-A-09d 다시 저장하면 알림이 사라짐', not await pg.locator('#valid-chip, .vp .passed').count())
    await pg.goto(U + 'admin/products/1'); await W(pg, 1200); await pg.select_option('#q-name', '3'); await W(pg, 300)
    qa = {k: await pg.input_value('#q-' + k) for k in ('title', 'tel', 'mail')}
    ok('TC-A4-04 견적 담당자를 고르면 직책·전화·이메일 자동', all(qa.values()) and '@' in qa['mail'], qa)
    await pg.click('[data-sec=상품]'); await W(pg, 1200); await pg.reload(); await W(pg, 1200); ok('TC-A4-04 견적 담당자는 [상품 저장]으로 저장', await pg.input_value('#q-name') == '3')
    await pg.fill('[data-item=OP]', '12345678901'); ok('TC-A4-63 가격은 9자리까지만 적힘', await pg.input_value('[data-item=OP]') == '123,456,789', await pg.input_value('[data-item=OP]'))
    # 판매중지 → 판매 재개 (상품 2 톨루엔), 삭제 (상품 8 염화수소)
    await pg.goto(U + 'admin/products/2'); await W(pg, 1200); await pg.click('#p-toggle'); await W(pg, 1200); s1 = await pg.inner_text('#p-st')
    await pg.click('#p-toggle'); await W(pg, 1200); s2 = await pg.inner_text('#p-st')
    await pg.goto(U + 'admin/products'); await W(pg, 1000); r2 = await pg.eval_on_selector('#g .ag-row:has-text("108-88-3")', ROW_JS)
    ok('TC-A4-03 판매중지 → 판매 재개: 상태·목록 판매중', '판매중지' in s1 and '판매중' in s2 and '판매중지' not in s2 and '108-88-3' in r2, [s1, s2])
    await pg.goto(U + 'admin/products/8'); await W(pg, 1200); await pg.click('#p-del'); await W(pg, 300); await pg.click('.modal [data-ok]'); await W(pg, 1500)
    await pg.goto(U + 'admin/products'); await W(pg, 1000)
    ok('TC-A4-03 상품 삭제: 목록에서 빠짐', '/admin/products' in pg.url and '7647-01-0' not in await pg.inner_text('#g'))
    # 신청서 비고 '직접 입력'·각주 '표시 안 함' (상품 6 크실렌, 비화산협) — 저장 전 미리보기·PDF (FR-67, FR-68)
    await pg.goto(U + 'admin/products/6'); await W(pg, 1500)
    await pg.fill('#a-foot', '* 지울 각주'); await pg.fill('#a-foot', '')
    await pg.check('input[name=mode-a-notes][value=cus]'); await pg.fill('#a-notes', '1. 개별비고-자동 첫째\n2. 개별비고-자동 둘째'); await W(pg, 300)
    await pg.click('#a-prev'); await W(pg, 1500)
    pv = await pg.inner_text('.modal'); pvt = await pg.inner_text('.modal header, .modal .modal-head, .modal h2, .modal h3 >> nth=0') if await pg.locator('.modal h2, .modal header').count() else pv[:80]
    bg = await pg.eval_on_selector('.modal .a4doc', 'e => getComputedStyle(e).backgroundImage')
    ok('TC-A4-06 저장 전 [신청서 미리보기]: 입력 중인 비고(직접 입력)로 표시, 비운 각주는 넣지 않음', '개별비고-자동 첫째' in pv and '개별비고-자동 둘째' in pv and '지울 각주' not in pv)
    ok('TC-M6-03 비화산협 물질: 티오이십일 양식 + 워터마크(A4)', '협약당사자' in pv and '규약당사자' not in pv and bg.startswith('url('), [pvt[:60], bg[:30]])
    async with pg.expect_download(timeout=90000) as dl: await pg.click('.modal [data-apdf]')
    ok('TC-A4-06 미리보기에서 PDF 내려받기', (await dl.value).suggested_filename.endswith('.pdf'), (await dl.value).suggested_filename)
    await close_modals(pg)
    await pg.click('[data-sec="참조권 구매신청서"]'); await W(pg, 1500)
    await pg.goto(U + 'admin/products/6'); await pg.wait_for_selector('#a-notes'); r6 = await pg.input_value('#a-notes')
    ok('TC-A4-05 저장하고 다시 열면 직접 입력한 비고 그대로', '개별비고-자동 첫째' in r6 and await pg.is_checked('input[name=mode-a-notes][value=cus]'), r6)

    # ── 구매자: 견적서에 유효기간·담당자 반영, 판매 재개·삭제 반영
    await member_login(pg)
    await pg.goto(U + 'search?q=108-88-3'); await W(pg); ok('TC-A4-03 판매 재개한 물질은 다시 검색됨', await pg.locator('#results tbody tr .btn').count() >= 1)
    await pg.goto(U + 'search?q=7647-01-0'); await W(pg); ok('TC-A4-03 삭제한 물질은 검색 안 됨', await pg.locator('#results tbody tr .btn').count() == 0)
    await add_cart(pg, '7440-02-0')
    q1 = await quote_text(pg, '7440-02-0')
    ok('TC-A-09 견적유효기간 2개월 → 다음 견적서에 날짜(YYYY-MM-DD까지)로 표시', (until(2) + '까지') in q1 and '2개월' not in q1, until(2))
    ok('TC-A4-04 견적 담당자 변경 → 견적서에 이름·전화·이메일', '김담당' in q1 and qa['tel'] in q1 and qa['mail'] in q1, qa)

    # ── TC-M5-04 발급 문서 저장본: 견적 발급 → 판매자 대표 전화 변경 → 관리자 견적 이력에서 다시 열면 옛 전화
    await admin_login(pg, 'lead'); await pg.goto(U + 'admin/quotes'); await W(pg, 1000)
    qno = (await pg.inner_text('#g .ag-row >> nth=0 >> .qno')).strip()
    await pg.click('#g .ag-row >> nth=0 >> .qno'); await W(pg, 1800); before = await pg.inner_text('.modal .qdoc'); await close_modals(pg)
    await admin_seller_tel(pg, '02-7777-1234')
    await pg.goto(U + 'admin/quotes'); await W(pg, 1000); await pg.click(f'#g [data-qno="{qno}"]'); await W(pg, 1800); again = await pg.inner_text('.modal .qdoc'); await close_modals(pg)
    ok('TC-M5-04 판매자 전화 바꾼 뒤 옛 견적서 다시 열기: 발급 당시 값 그대로', again == before and '02-7777-1234' not in again, qno)
    await member_login(pg); await expire_quotes(pg); q2 = await quote_text(pg, '7440-02-0')
    ok('TC-M5-04 새로 발급하는 견적서는 바뀐 전화번호', '02-7777-1234' in q2)

    # ── TC-M6-03 비화산협 물질 신청서(구매자): 티오이십일 양식·워터마크, 개별 비고 반영
    await add_cart(pg, '1330-20-7'); await pg.goto(U + 'cart'); await W(pg, 1200)
    await pg.click('#cart tbody tr:has-text("1330-20-7") [data-quote-one]'); await W(pg, 2200); await close_modals(pg)
    await pg.click('#cart tbody tr:has-text("1330-20-7") a.btn'); await W(pg, 1500)
    await save_app(pg); await W(pg, 1200)
    await pg.click('#pdf'); await W(pg, 1500); pv = await pg.inner_text('.modal'); bg = await pg.eval_on_selector('.modal .a4doc', 'e => getComputedStyle(e).backgroundImage'); await close_modals(pg)
    ok('TC-M6-03 비화산협 신청서: 티오이십일 양식·워터마크 티오이십일', '협약당사자' in pv and '규약당사자' not in pv and bg.startswith('url('), pv[:120])
    ok('TC-A4-05 구매자 신청서 미리보기에 개별 비고, 각주 없음', '개별비고-자동 첫째' in pv and '지울 각주' not in pv)
    async with pg.expect_download(timeout=90000) as dl: await pdf_down(pg)
    await dl.value; await W(pg, 800); dm = await pg.inner_text('.modal'); await close_modals(pg); hist = await pg.inner_text('main')
    ok('TC-M6-03 신청서 PDF: 안내에 문서번호, 발급 이력에 티오이십일 양식', '문서번호 A-' in dm and '다운로드 · 티오이십일 양식' in hist, dm.replace('\n', ' ')[:120])

    # ── TC-M5-05 물질 22개 통합 견적서 PDF: 행 단위로 쪽 나눔·머리글 반복
    P = seed('tb_product')['rows']; base = [p for p in P if p['product_id'] == 1][0]
    extra = [dict(base, product_id=200 + i, cas_no='9%03d-00-%d' % (i, i % 10), name_ko='시험물질%02d' % i, name_en='Test %02d' % i) for i in range(1, 23)]
    await patch(pg, 'tb_product', 't.rows.push(...%s)' % json.dumps(extra, ensure_ascii=False))
    await patch(pg, 'tb_product_price', 'const b = t.rows.filter(r => r.product_id === 1); for (let i = 1; i <= 22; i++) b.forEach(r => t.rows.push({ ...r, product_id: 200 + i }));')
    await patch(pg, 'tb_cart_item', "t.rows = t.rows.filter(r => r.member_id !== 1); for (let i = 1; i <= 22; i++) t.rows.push({ cart_item_id: 900 + i, member_id: 1, product_id: 200 + i, band_no: 1, opt_doc_yn: 'N', opt_exp_yn: 'N', done_yn: 'N', reg_dt: '2026-12-21T09:00:00' }); t.next_id = 950;")
    await pg.goto(U + 'mypage'); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1500)
    if not await pg.locator('#chk-all').is_checked(): await pg.click('#chk-all'); await W(pg, 200)
    await pg.click('[data-quote=all]'); await W(pg, 3000)
    nrow = await pg.locator('.modal .q2tab tbody tr').count()
    # PDF용 사본(.pdf-stage)은 저장이 끝나면 지워지므로, pdfmode를 떼기 직전에 쪽 나눔 결과를 잰다
    await pg.evaluate("""() => { window.__pg = null; window.__an = doc => { const mm = doc.offsetWidth / 210, H = (297 - 28) * mm, top = n => n.getBoundingClientRect().top - doc.getBoundingClientRect().top, bot = n => n.getBoundingClientRect().bottom - doc.getBoundingClientRect().top;
        const tabs = [...doc.querySelectorAll('table.q2tab')]; const rows = tabs.flatMap(t => [...t.querySelectorAll(':scope > tbody > tr')]);
        return { tables: tabs.length, heads: tabs.filter(t => t.tHead && t.tHead.innerText.includes('CAS')).length, rows: rows.length, cross: rows.filter(r => Math.floor(top(r) / H) !== Math.floor((bot(r) - 1) / H)).length,
          pages: Math.floor((bot(doc) - 1) / H) + 1, startPages: tabs.map(t => Math.floor(top(t) / H)) }; }; }""")
    await pg.evaluate("""() => { const o = DOMTokenList.prototype.remove; DOMTokenList.prototype.remove = function (...a) {
        if (a.includes('pdfmode') && !window.__pg) { const st = document.querySelector('.pdf-stage .qdoc'); if (st) window.__pg = window.__an(st); } return o.apply(this, a); }; }""")
    async with pg.expect_download(timeout=180000) as dl: await pg.click('.modal footer .btn.primary')
    path = await (await dl.value).path(); an = await pg.evaluate('window.__pg')
    try:
        import pymupdf; npg = pymupdf.open(path).page_count
    except ImportError: npg = an and an['pages']  # pymupdf가 없으면 화면에서 잰 쪽 수로 대신
    ok('TC-M5-05 물질 22개 통합 견적서: 22줄', nrow >= 22, nrow)
    ok('TC-M5-05 PDF 쪽 나눔: 표가 쪽마다 나뉘고 쪽마다 머리글 반복, 쪽 경계에 걸친 줄 없음', an and an['tables'] >= 2 and an['heads'] == an['tables'] and an['cross'] == 0 and an['rows'] >= 22 and len(set(an['startPages'])) == an['tables'], an)
    ok('TC-M5-05 PDF 파일 2쪽 이상(빈 쪽 없음)', isinstance(npg, int) and npg >= 2 and (not an or npg == an['pages']), [npg, an and an['pages']])
    await close_modals(pg)
    ok('화면 오류 없음(로컬)', not errs, errs[:3]); await c.close()

async def gh_part(b):
    # ── TC-00-05 토큰 없이 관리자 설정 저장 / TC-00-04 두 브라우저 동시 저장 (GitHub 저장소 흉내)
    g = FakeGH(DATA, 0.0); slow = {'on': False}
    async def handle(route):
        u = route.request.url
        if 'raw.githubusercontent.com' in u:  # 토큰 없을 때 읽기(raw)
            e = g.get(u.split('?')[0].rsplit('/', 1)[-1])
            return await (route.fulfill(status=200, content_type='application/json', body=e['data']) if e else route.fulfill(status=404, body='{}'))
        if slow['on'] and route.request.method == 'GET' and 'tb_quote_setting' in u:  # 읽은 뒤 늦게 돌려줌 → 두 쪽이 같은 옛 버전을 들고 저장
            e = g.get('tb_quote_setting.json'); body = json.dumps({'sha': e['sha'], 'content': base64.b64encode(e['data']).decode()}); await asyncio.sleep(0.8)
            return await route.fulfill(status=200, content_type='application/json', body=body)
        r = await g.handle(route)
        if route.request.method == 'PUT' and 'tb_quote_setting' in u:  # 실제로 저장된(409가 아닌) 것만 저장 순서대로 용역기간 값 기록
            data = base64.b64decode(json.loads(route.request.post_data)['content'])
            if g.v['tb_quote_setting.json']['data'] == data: saved.append(json.loads(data)['rows'][0].get('service_term'))
        return r
    saved = []; ctx = []
    for _ in range(2):
        c = await b.new_context(viewport={'width': 1300, 'height': 900}); await c.route('https://api.github.com/**', handle); await c.route('https://raw.githubusercontent.com/**', handle)
        await c.add_init_script("try{if(!sessionStorage.getItem('t.notoken'))localStorage.setItem('loa.ghtoken','fake');localStorage.removeItem('loa.datamode');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
        pg = await c.new_page(); pg.errs = []; pg.on('pageerror', lambda e, pg=pg: pg.errs.append(str(e))); ctx.append((c, pg))
    p1, p2 = ctx[0][1], ctx[1][1]
    for pg in (p1, p2): await pg.goto(U); await W(pg, 500)
    await admin_login(p1, 'lead'); await admin_login(p2, 'head')
    for pg in (p1, p2): await pg.goto(U + 'admin/quote-setting'); await W(pg, 1200)
    await p1.fill('#q-term', '동시저장-첫째'); await p2.fill('#q-term', '동시저장-둘째'); slow['on'] = True; n409 = len([x for x in g.log if x[0] == '409'])
    await asyncio.gather(p1.click('#qform .btn.primary'), p2.click('#qform .btn.primary')); await W(p1, 6000); slow['on'] = False
    puts = [x for x in g.log if x[0] == 'PUT' and 'tb_quote_setting' in x[1]]
    final = json.loads(g.get('tb_quote_setting.json')['data'])['rows']; terms = [r.get('service_term') for r in final]
    body = (await p1.inner_text('body')) + (await p2.inner_text('body'))
    ok('TC-00-04 두 브라우저 동시 저장: 충돌을 다시 시도해 둘 다 저장, 오류 없음', sorted(saved) == ['동시저장-둘째', '동시저장-첫째'] and len([x for x in g.log if x[0] == '409']) > n409 and '실패' not in body and '오류' not in body, [saved, len(puts)])
    ok('TC-00-04 나중에 저장된 값이 남음', terms[0] == saved[-1], [saved, terms])
    await p1.evaluate("sessionStorage.setItem('t.notoken', '1'); localStorage.removeItem('loa.ghtoken')"); await p1.goto(U + 'admin/quote-setting'); await W(p1, 1500); n = len(g.log)
    await p1.fill('#q-term', '읽기전용-저장시험'); await p1.click('#qform .btn.primary'); await W(p1, 1500)
    ok('TC-00-05 토큰 없이 관리자 설정 저장: 읽기 전용 안내, 저장 안 됨', '읽기 전용 상태입니다' in await p1.inner_text('body') and not [x for x in g.log[n:] if x[0] == 'PUT'], g.log[n:])
    ok('화면 오류 없음(저장소 흉내)', not p1.errs and not p2.errs, (p1.errs + p2.errs)[:3])
    for c, _ in ctx: await c.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await local_part(b); await gh_part(b); await b.close()
    f = [t for t, x in R if not x]; print(f'\n결과: {len(R) - len(f)} / {len(R)} 통과', f); sys.exit(0 if not f else 1)
asyncio.run(main())
