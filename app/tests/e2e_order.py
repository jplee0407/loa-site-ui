# 후발등록·변경등록 (FR-83~87, 2026-12-23): 선택 조건별 금액, 견적서·신청서 문서, 가격 권한 (로컬 데이터 모드)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_order.py
import asyncio, collections, json, os, re, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, expire_quotes, ROWS_JS, save_app, pdf_down, wait_js, idle, IDLE_JS
U = target(); R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=700): await idle(pg, ms)
async def page(b, errs):
    c = await b.new_context(viewport={'width': 1400, 'height': 1000})
    await c.add_init_script(IDLE_JS)
    await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
    pg = await c.new_page(); pg.set_default_timeout(12000); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
async def out(pg): await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
async def member(pg):
    await pg.goto(U + 'login'); await W(pg, 500); await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await wait_js(pg, "sessionStorage.getItem('loa.session')"); await W(pg, 700)  # PC가 바빠도 로그인이 끝난 뒤 다음으로
async def admin(pg, uid):
    await pg.goto(U + 'admin/login'); await W(pg, 400); await out(pg); await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await wait_js(pg, "sessionStorage.getItem('loa.session.admin') || document.querySelector('.tcode')"); await W(pg, 400)
    if await pg.query_selector('.tcode'):
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await wait_js(pg, "sessionStorage.getItem('loa.session.admin')"); await W(pg, 700)
async def detail(pg, cas):
    await pg.goto(U + 'search?q=' + cas); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900)
async def amts(pg):  # {항목: 금액}, 해당 없는 항목은 화면에 줄이 없음(12-23) → '-'
    await W(pg, 450); d = collections.defaultdict(lambda: '-', await pg.eval_on_selector_all('.modal [data-item]:not(.skip)', 'e => e.map(r => [r.dataset.item, r.cells[2].innerText.trim()])'))
    d['SUM'] = (await pg.inner_text('.order-lines tfoot th:last-child')).strip(); return d
async def fits(pg, paper):  # 출력 모양으로 바꿔 표가 종이 폭 안에 다 들어가는지
    await pg.evaluate("dispatchEvent(new Event('beforeprint'))"); await pg.emulate_media(media='print'); await W(pg, 500)
    r = await pg.evaluate("w => { const box = [...document.querySelectorAll('.grid-wrap, .ag-grid-viewport')].filter(e => e.offsetParent); return box.length > 0 && document.body.getBoundingClientRect().width <= w && box.every(e => e.scrollWidth - e.clientWidth <= 1 && e.scrollHeight - e.clientHeight <= 1) }", (paper - 20) * 96 / 25.4 + 2)
    await pg.emulate_media(media='screen'); await pg.evaluate("dispatchEvent(new Event('afterprint'))"); return r
async def close(pg): await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
async def buyer(b):
    errs = []; pg = await page(b, errs); await member(pg)
    # 톨루엔: OP 7,500,000 · T(EUR 5,800/6,900/14,200) · G 20/40/60만 · 유해성 130만 · 행정 200만, 환율 EUR 1,500
    await detail(pg, '108-88-3')
    a = await amts(pg); ok('TC-ORD-01 후발등록 1~10톤: 위해성 항목 -, 노출평가 선택 불가', a['REF'] == '16,400,000' and a['RISK'] == '-' and await pg.is_disabled('input[name=o-exp]'), a)
    await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]'); await pg.check('input[name=o-f26]'); await pg.fill('#uses-ind', '3'); await pg.check('input[name=o-doc]')
    a = await amts(pg); ok('TC-ORD-02 용도 수는 노출평가·별지 26호에만 곱함', a['EXP'] == '9,000,000' and a['F26'] == '600,000' and a['DOC'] == '2,000,000' and a['RISK'] == '1,300,000', a)
    await pg.fill('#uses-ind', '2'); await pg.fill('#uses-con', '1'); a = await amts(pg); ok('TC-ORD-03 산업적 2개 + 소비자 1개: 노출평가·별지 26호는 산업적 2개만, 추가금액은 소비자 1개만', a['EXP'] == '6,000,000' and a['CU'] == '1,000,000' and a['F26'] == '400,000', a)
    await pg.uncheck('input[name=o-exp]'); await pg.uncheck('input[name=o-cu]'); await W(pg, 500); g = await pg.eval_on_selector_all('#brk tr.skip', 'e => e.map(r => [r.dataset.item, r.innerText])'); ok('TC-ORD-110 고르지 않은 항목은 금액 없이 선택 안 함으로 보여 주고 합계에는 넣지 않음', {'EXP', 'CU'} <= {x[0] for x in g} and all('선택 안 함' in x[1] and not re.search(r'\d,\d{3}', x[1]) for x in g) and (await amts(pg))['EXP'] == '-', g); await pg.check('input[name=o-exp]'); await pg.check('input[name=o-cu]')
    await pg.fill('#uses-ind', '0'); await pg.fill('#uses-con', '0'); await W(pg, 400); ok('TC-ORD-04 용도 수 0은 안내·담기 막힘', '용도 수' in await pg.inner_text('#order-err') and await pg.is_disabled('.modal [data-act=add]'))
    await pg.fill('#uses-ind', '1'); await W(pg, 400); ok('TC-ORD-112 추가금액은 전문가/소비자 용도가 없으면 고를 수 없음', await pg.is_disabled('input[name=o-cu]')); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await detail(pg, '108-88-3'); await pg.check('input[name=reg][value=CHG]'); await W(pg, 300)
    await pg.check('input[name=from][value="0"]'); await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]')
    a = await amts(pg); ok('TC-ORD-05 상향 1~10 → 10~100톤: 시험자료·정부생산자료 차액, 유해성 파트 받음, 용도 변경없음은 재작성 금액, 행정비용 -, 수입인지 변경 금액', a['REF'] == '1,850,000' and a['RISK'] == '1,300,000' and a['EXP'] == '1,500,000' and a['ADM'] == '-' and a['STAMP'] == '25,000', a)
    same = await pg.inner_text('.use-row'); await pg.check('input[name=usekind][value=ADD]'); a = await amts(pg); ok('TC-ORD-113 용도 신규추가는 용도 추가 금액, (기존 용도 수)는 용도 변경없음에만', a['EXP'] == '3,000,000' and '(기존 용도 수)' in same and '(기존' not in await pg.inner_text('.use-row'), [a, same]); await pg.check('input[name=usekind][value=SAME]')
    await pg.check('input[name=from][value="1"]'); await W(pg, 300)
    a = await amts(pg); ok('TC-ORD-06 상향 10~100 → 100~1,000톤: 유해성 -, 재작성 금액, 작은 구간은 못 고름', a['REF'] == '11,150,000' and a['RISK'] == '-' and a['EXP'] == '1,500,000' and await pg.is_disabled('input[name=band][value="1"]'), a)
    cmp = (await pg.inner_text('#up-cmp')).replace('\n', ' '); tp = await pg.eval_on_selector_all('#tons-from .price', 'e => e.map(x => x.innerText)')
    ok('TC-ORD-87 톤수 상향: 구간별 참조권 가격(시험자료 + 정부생산자료), 변경 − 기존 = 차액(금액 표와 같음)', all(x in cmp for x in ('21,900,000원', '10,750,000원', '11,150,000원')) and tp == ['8,900,000원', '10,750,000원', '21,900,000원'], (cmp, tp))
    await pg.uncheck('input[name=o-exp]'); await W(pg, 500); op = await pg.inner_text('[data-opt=exp] .opt-krw'); await pg.check('input[name=o-exp]'); await W(pg, 500); hot = await pg.eval_on_selector_all('#brk tr.chg', 'e => e.map(x => x.dataset.item)'); dl = await pg.inner_text('#delta')
    ok('TC-ORD-88 선택 항목: 고르기 전에도 금액, 고르면 그 줄만 강조·늘어난 금액', '1,500,000원' in op and hot == ['EXP'] and '1,500,000원 늘었습니다' in dl, (op, hot, dl))
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.click('[data-dup=add]'); await W(pg, 900)
    await detail(pg, '50-00-0'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=chg][value=ADD]'); await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]')
    a = await amts(pg); ok('TC-ORD-07 용도 추가: 참조권 -, 용도 추가 금액', a['REF'] == '-' and a['RISK'] == '-' and a['EXP'] == '3,000,000', a); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    # 통합 견적서
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); q = await pg.inner_text('.modal .qdoc'); reg = await pg.eval_on_selector_all('.modal .q2tab tbody tr', 'e => e.map(r => r.cells[1].innerText.split("\\n")[0])')
    ok('TC-ORD-08 통합 견적서: 후발등록 먼저, 묶음 순서 1·2·3, 변경등록 비고 소제목', reg == ['후발등록', '변경등록', '변경등록'] and q.find('1. 참조권') < q.find('2. 행정') < q.find('3. 컨설팅') and 0 < q.find('[변경등록]') < q.find('※ 적용 환율('), reg)
    ok('TC-ORD-111 통합 견적서: 등록 구분·톤수만, 환경공단 안내는 환율 줄 앞에 물질 이름과 함께', '용도 1' not in q and 0 < q.find('[한국환경공단 자료]') < q.find('한국환경공단에 업체 단위') < q.find('※ 적용 환율('), q[q.find('[비고]'):][:200].replace('\n', ' '))
    ok('TC-ORD-84 통합 견적서 위쪽에 기업 구분', '중소기업(중기업)' in await pg.inner_text('.modal .qcond'))
    ok('TC-ORD-09 구매자 문서에 비판매·α 표현 없음', '비판매' not in q and 'α' not in q); await close(pg)
    # 변경등록 신청서
    for cas, cls, cu in (('108-88-3', 'f-kcc', False), ('50-00-0', 'f-toc', True)):
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator(f'#cart tbody tr:has-text("{cas}"):has-text("변경등록") a.btn').click(); await W(pg, 1500)
        await save_app(pg); await W(pg, 1100); await pg.click('#pdf'); await W(pg, 1300); d = pg.locator('.modal .a4doc'); t = await d.inner_text()
        ok(f'TC-ORD-10 변경등록 신청서 양식 {cls}, 소비자용도 O/X 줄은 티오이십일만', cls in await d.get_attribute('class') and ('소비자용도 유무' in t) == cu and '아닌 공동제출의무자' in t, await d.get_attribute('class'))
        vs = pg.viewport_size; await pg.set_viewport_size({'width': 390, 'height': 844}); await W(pg, 500)  # 휴대폰: 칸 글자가 옆 칸을 넘지 않고, 화면·창이 옆으로 넘치지 않음
        f = await pg.evaluate("""() => { const b = document.querySelector('.modal .mbody'), c = [...b.querySelectorAll('.a4doc td, .a4doc th')].filter(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right > e.getBoundingClientRect().right + 1; }); return { cell: c.map(e => e.innerText), box: b.scrollWidth - b.clientWidth, page: document.documentElement.scrollWidth - innerWidth }; }""")
        ok(f'TC-ORD-82 휴대폰 신청서 {cls}: 겹침·옆 넘침 없음', not f['cell'] and f['box'] <= 0 and f['page'] <= 0, f); await pg.set_viewport_size(vs); await W(pg, 300)
        if not cu: ok('TC-ORD-11 톤수 상향 계산식은 외화 그대로', '€ 7,300 = € 14,200' in t)
        await pg.locator('.modal footer .btn.ghost').click(); await pg.check('input[name=party][value=PARTY]'); await W(pg, 200); dis = await pg.is_disabled('#pdf'); await save_app(pg); await W(pg, 1100); await pg.click('#pdf'); await W(pg, 1300); t = await pg.inner_text('.modal .fbuyer')
        ok('TC-ORD-12 구매자 구분을 당사자로 바꾸면 다시 저장해야 하고 구매자 칸이 바뀜', dis and '아닌' not in t and '당사자' in t, t[:50].replace('\n', ' '))
    await pg.reload(); await W(pg, 1500); ok('TC-ORD-13 다시 열어도 구매자 구분·용도 유지', await pg.is_checked('input[name=party][value=PARTY]'))
    await pg.goto(U + 'cart'); await W(pg, 1200)
    await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 1800); ok('TC-ORD-14 새 견적서는 새 모양(v2)', await pg.locator('.modal .qdoc.v2').count() == 1); await close(pg)
    await pg.goto(U + 'mypage'); await W(pg, 1200); m = await pg.inner_text('#buy tbody'); ok('TC-ORD-15 구매 이력에 등록 구분·톤수(톤수 상향 문구 없음, 12-25)', '변경등록' in m and '톤수 상향' not in m and '10~100톤 → 100~1,000톤' in m, m[:120].replace('\n', ' '))
    ok('구매자 화면 오류 없음', not errs, errs[:3])
async def midnight(b):  # 한국 시간 자정~오전 9시: 계약일이 전날로 채워지지 않음 (12-24)
    c = await b.new_context(viewport={'width': 1400, 'height': 1000}, timezone_id='Asia/Seoul'); await c.add_init_script("localStorage.setItem('loa.datamode','local')")
    pg = await c.new_page(); pg.set_default_timeout(12000); await pg.clock.set_fixed_time('2027-03-05T00:30:00+09:00'); await member(pg); await detail(pg, '108-88-3'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await W(pg, 1500); q = await pg.inner_text('.modal .qdoc'); await close(pg); await pg.locator('#cart a.btn:has-text("신청서")').first.click(); await W(pg, 1500)
    d = await pg.input_value('[data-k=date]'); ok('TC-ORD-83 자정 직후에도 견적일자·계약일은 한국 날짜', d == '2027-03-05' and '2027년 03월 05일' in q, d)
async def staff(b):
    errs = []; pg = await page(b, errs); await admin(pg, 'kim')
    await pg.goto(U + 'admin/products/2'); await W(pg, 1500)
    lock = set(await pg.eval_on_selector_all('#prices input[data-item]:disabled', 'e => e.map(x => x.dataset.item)')); free = set(await pg.eval_on_selector_all('#prices input[data-item]:enabled', 'e => e.map(x => x.dataset.item)'))
    ok('TC-ORD-20 실무 담당자: 예외 항목만 열림', free == {'G0', 'G1', 'G2', 'G3', 'ETC', 'ADD', 'ADDC', 'REEXP', 'REEXPC', 'CU', 'F26'} and {'OP', 'T0', 'RISK', 'EXP'} <= lock and await pg.is_disabled('#p-carc'), sorted(free))
    await pg.fill('[data-item=G1]', '450000'); await pg.click('[data-sec=가격]'); await W(pg, 1500); await pg.reload(); await W(pg, 1500); ok('TC-ORD-21 실무 담당자가 정부생산자료 금액 저장', await pg.input_value('[data-item=G1]') == '450,000')
    await pg.fill('[data-item=CU]', '1200000'); await pg.click('[data-sec=가격]'); await W(pg, 1500); await pg.reload(); await W(pg, 1500); shut = await pg.locator('#ph').count(); await pg.click('#ph-open'); await pg.click('#ph-more'); await W(pg, 300); h = await pg.inner_text('#ph'); ok('TC-ORD-29 실무 담당자가 소비자 용도 추가금액 저장, 이력에 남음(현재 가격은 접혀 있음)', shut == 0 and await pg.input_value('[data-item=CU]') == '1,200,000' and '1,200,000' in h and '김담당' in h, h[-160:].replace('\n', ' '))
    await pg.fill('[data-item=CU]', '1000000'); await pg.click('[data-sec=가격]'); await W(pg, 1500)
    await pg.evaluate("document.querySelector('[data-item=OP]').disabled = false"); await pg.fill('[data-item=OP]', '1'); await pg.click('[data-sec=가격]'); await W(pg, 1200); await pg.reload(); await W(pg, 1500)
    ok('TC-ORD-22 잠긴 칸을 억지로 열어 저장해도 서비스가 막음', await pg.input_value('[data-item=OP]') == '7,500,000', await pg.input_value('[data-item=OP]'))
    await admin(pg, 'lead'); await pg.goto(U + 'admin/products/2'); await W(pg, 1500); ok('TC-ORD-23 유해성 파트 10톤 미만은 받지 않음 고정', '10톤 이상' in await pg.inner_text('#prices'))
    await pg.check('#p-carc'); await pg.check('#p-simple'); await pg.click('[data-sec=가격]'); await W(pg, 1300); await pg.check('input[name=mode-p-memo][value=hide]'); await pg.check('input[name=mode-p-memo-chg][value=inh]'); ok('TC-ORD-24 견적서 비고 표시 안 함이면 입력 칸이 없고, 공통 + 개별은 공통 비고 전부와 개별 문구 칸', await pg.locator('#p-memo').count() == 0 and await pg.is_editable('#p-memo-chg') and '넣지 않습니다' in await pg.inner_text('#i-p-memo') and len(await pg.inner_text('#i-p-memo-chg')) > 40, await pg.inner_text('#i-p-memo-chg')); await pg.click('[data-sec=견적]'); await W(pg, 1300)
    await pg.reload(); await W(pg, 1500); ok('TC-ORD-25 발암·간소화·비고 방식 저장', await pg.is_checked('#p-carc') and await pg.is_checked('#p-simple') and await pg.is_checked('input[name=mode-p-memo][value=hide]') and await pg.is_checked('input[name=mode-p-memo-chg][value=inh]'))
    # 신청서 미리보기: α 상자와 환경공단 안내는 상품의 화산협 구분과 가격으로 정해진다. 고르는 칸은 없다 (FR-63·67, 12-28)
    async def alpha_notes():  # 안내 상자는 비고에 (α)를 적은 물질에만 나온다
        await pg.check('input[name=mode-a-notes][value=cus]'); await pg.fill('#a-notes', '1. 첫째\n2. 둘째\n3. ‘위해성에 관한 자료’ 비용에는 별도의 비용(α)이 발생한다.\n4. 넷째')
    gone = await pg.locator('#a-hide, select#a-alpha').count(); simple = await pg.locator('#a-alpha-text').count(); await pg.uncheck('#p-simple'); await alpha_notes(); kind = await pg.inner_text('#a-alpha'); at = await pg.inner_text('#a-alpha-text'); secs = await pg.eval_on_selector_all('#prices .pg-sec', 'e => e.map(x => x.innerText.trim())')
    ok('TC-ORD-30 상품 수정: 표에서 뺄 항목 칸 없음, 노출평가 가격은 후발등록·변경등록으로 나눔', gone == 0 and secs == ['후발등록', '변경등록'], [gone, secs])
    ok('TC-ORD-31 α 안내는 보기만: 둘 다 표시한 물질은 비발암과 발암 금액을 함께, 간소화 물질에는 없음', simple == 0 and kind.endswith('\n비발암 + 발암') and '비발암물질인 경우' in at and '\n발암물질인 경우' in at, [kind, at[:120]])
    await pg.goto(U + 'admin/products/4'); await W(pg, 1500); none = await pg.inner_text('#i-alpha'); await alpha_notes(); ok('TC-ORD-31 비발암만 표시한 물질, 비고에 (α)가 없으면 나오지 않는다고 안내', '나오지 않습니다' in none and '나오지 않습니다' not in await pg.inner_text('#i-alpha') and '\n발암물질인 경우' not in await pg.inner_text('#a-alpha-text') and (await pg.inner_text('#a-alpha')).endswith('\n비발암') and '300만원' in await pg.inner_text('#a-alpha-text'), await pg.inner_text('#a-alpha-text'))
    async def preview():
        await pg.click('#a-prev'); await W(pg, 1300); text = await pg.inner_text('.modal .a4doc'); await pg.locator('.modal footer .btn.ghost').click(); return text
    await pg.check('#p-carc'); await pg.fill('[data-item=EXPC]', '4200000'); av = await pg.inner_text('#a-alpha-text'); ok('TC-ORD-102 가격을 고치면 저장 전에도 α 안내 금액이 바뀜, 통화는 시험자료 참조권만 고름', '420만원' in av and await pg.locator('#prices select').count() == 4, av)
    for i in range(4): await pg.fill(f'[data-item=G{i}]', '')
    t = await preview()
    for i in range(4): await pg.fill(f'[data-item=G{i}]', '300000')
    t2 = await preview()
    ok('TC-ORD-32 신청서 α 상자의 금액은 등록 가격', '300만원' in t and '420만원' in t and '위해성에 관한 자료' in t, [x for x in t.split('\n') if '만원' in x])
    ok('TC-ORD-33 환경공단 비고는 정부생산자료 가격이 있을 때만 3번에, 뒤 번호 밀림', '한국환경공단' not in t and '3. ‘위해성' in t and '3. ‘시험자료 참조권’ 비용은 구매자가 한국환경공단' in t2 and '4. ‘위해성' in t2 and t2.index('4. ‘위해성') < t2.index('300만원') < t2.index('5. 넷째'))
    await pg.select_option('#a-reg', 'TO21:ADD'); T = []
    for f in (pg.uncheck, pg.check):
        await f('#p-simple'); await pg.click('#a-prev'); await W(pg, 1300); T.append((await pg.inner_text('.modal .a4doc')).replace('\n', '')); await pg.locator('.modal footer .btn.ghost').click()
    ok('TC-ORD-34 티오이십일 변경등록: 간소화 물질만 소비자용도 조건 문구, 용도 추가에는 환경공단 안내 없음, <참조권 구매자>는 아래', '한국환경공단' not in T[0] and '공동제출의무자<참조권 구매자>' in T[0] and '(10톤이상 필수)' in T[0] and '소비자용도 있을 경우' not in T[0] and '(소비자용도 있을 경우,10톤이상 필수)' in T[1])
    await member(pg); await detail(pg, '108-88-3'); await pg.check('input[name=band][value="1"]'); await W(pg, 400); a = await amts(pg); dis = await pg.is_disabled('input[name=o-exp]')
    await pg.fill('#uses-ind', '2'); await pg.fill('#uses-con', '1'); await W(pg, 400); await pg.check('input[name=o-exp]'); c = await amts(pg)
    ok('TC-ORD-26 간소화 물질: 소비자 용도 없으면 위해성 -, 있으면 유해성 파트 + 신규 1개(발암) 금액+추가금액', a['RISK'] == '-' and dis and c['RISK'] == '1,300,000' and int(c['EXP'].replace(',', '')) + int(c['CU'].replace(',', '')) == 4500000, [a, c]); await pg.check('input[name=o-doc]')
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await W(pg, 1800); await close(pg)
    await admin(pg, 'lead'); await pg.goto(U + 'admin/quotes'); await pg.wait_for_selector('#g .ag-row'); await W(pg, 300); rs = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS); ok('TC-ORD-27 견적서 발급이력에 등록 구분·용도', any('후발등록' in x and '산업적(전문적) 2개 · 전문가/소비자 1개' in x for x in rs), rs[:1])
    await pg.goto(U + 'admin/quote-setting'); await W(pg, 1200); await pg.fill('#q-stc-MEDIUM', '30000'); await pg.fill('#q-notes-chg', '※ 변경공통-자동 {{별지26호 단가}}원'); await pg.click('#qform .btn.primary'); await W(pg, 1200)
    await member(pg); await detail(pg, '108-88-3'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=chg][value=ADD]'); await W(pg, 300); a = await amts(pg); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    if await pg.locator('[data-dup=add]').count(): await pg.click('[data-dup=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator('#cart tbody tr:has-text("변경등록") [data-quote-one]').click(); await W(pg, 1800); n = await pg.inner_text('.modal .qnotes')
    ok('TC-ORD-28 변경등록 수입인지·공통 비고(금액 자리)·공통 따름이면 그 문구만', a['STAMP'] == '30,000' and '※ 변경공통-자동 200,000원' in n and '공동등록 비용을 기준' not in n, [a['STAMP'], n[:150].replace('\n', ' ')]); await close(pg)
    ok('관리자 화면 오류 없음', not errs, errs[:3])
# v0.67 확인 뒤 수정 요청 (FR-14·43·46·50·82, 2026-12-23)
async def fixes(b):
    errs = []; pg = await page(b, errs); await member(pg)
    await detail(pg, '108-88-3'); h = (await pg.locator('#uses-ind').bounding_box())['height']; n = await pg.locator('#brk tr[data-item]:not(.skip)').count()
    ok('TC-ORD-40 용도 수 칸 높이, 금액 표는 해당 항목만', h <= 36 and n < 8 and '-' not in await pg.eval_on_selector_all('#brk tr[data-item]', 'e => e.map(r => r.cells[2].innerText.trim())'), (h, n))
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await detail(pg, '50-00-0'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=band][value="1"]'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); t = await pg.eval_on_selector_all('#cart tbody tr', 'e => e.map(r => r.querySelector(".cas small").innerText.trim())'); ok('TC-ORD-41 견적 카트는 최근에 담은 것이 위', t == ['50-00-0', '108-88-3'], t)
    await pg.locator('#cart tbody tr:has-text("50-00-0") [data-quote-one]').click(); await W(pg, 1800)
    v = await pg.evaluate("""() => { const d = document.querySelector('.modal .qdoc'), a = d.querySelector('.qsum .amt'), f = d.querySelector('tfoot th'), c = d.querySelector('.cbox').getBoundingClientRect(), t = d.querySelector('.q1tab').getBoundingClientRect(); return [getComputedStyle(a).whiteSpace, getComputedStyle(f).whiteSpace, t.top - c.bottom]; }""")
    ok("TC-ORD-43 개별 견적서: 'VAT 별도' 한 줄, 등록 조건 표 아래 간격", v[0] == 'nowrap' and v[1] == 'nowrap' and v[2] >= 8, v); await close(pg)
    await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 1800); q = await pg.eval_on_selector_all('.modal .q2tab tbody tr', 'e => e.map(r => r.innerText)'); ok('TC-ORD-42 통합 견적서 물질 순서는 담은 순서', '108-88-3' in q[0] and '50-00-0' in q[1]); await close(pg)
    await pg.locator('#cart tbody tr:has-text("50-00-0") a.btn').click(); await W(pg, 1500); await save_app(pg); await W(pg, 1100); await pg.click('#pdf'); await W(pg, 1300); f = await pg.inner_text('.modal .fbuyer td.w')
    ok('TC-ORD-44 티오이십일 변경등록 구매자 칸도 <참조권 구매자>가 아래(12-28)', f.strip().endswith('<참조권 구매자>') and '아닌 공동제출의무자' in f, f)
    await admin(pg, 'kim'); await pg.goto(U + 'admin/products/2'); await W(pg, 1500)
    await pg.click('#ph-open'); g = await pg.eval_on_selector_all('#prices [data-pg]', 'e => e.map(x => x.dataset.pg)'); hd = await pg.locator('#ph .phv-grp').count(); ok('TC-ORD-45 가격 등록·이력이 같은 묶음', g == ['op', 'ref', 'ref2', 'exp', 'cu', 'doc'] and hd == 7, (g, hd))
    s0 = await pg.inner_text('[data-ref-sum="1"]'); gv = await pg.input_value('[data-item=G1]'); await pg.fill('[data-item=G1]', str(int(gv.replace(',', '')) + 100000)); s1 = await pg.inner_text('[data-ref-sum="1"]'); wn = lambda x: int(x.replace(',', '').rstrip('원')); cur = await pg.locator('#ref-price select').count(); eq = await pg.evaluate("() => { const r = document.querySelectorAll('#ref-price tbody tr')[1], n = x => +x.replace(/[^0-9]/g, ''), ex = r.querySelector('.exchanged'), t = r.querySelector('[data-item=T1]').value; return n(r.querySelector('td.operating').innerText) + (ex ? n(ex.innerText.split('원')[0]) : n(t)) + n(r.querySelector('[data-item=G1]').value); }")
    vs = pg.viewport_size; lap = {}
    for w in (1280, 1366, 1600):  # 노트북 폭에서도 칸끼리 겹치지 않음
        await pg.set_viewport_size({'width': w, 'height': 900}); await W(pg, 300); lap[w] = await pg.evaluate("() => [...document.querySelectorAll('#ref-price tr')].reduce((n, r) => n + [...r.cells].filter(c => [...c.querySelectorAll('input, small')].some(e => e.getBoundingClientRect().right > c.getBoundingClientRect().right + 1) || c.scrollWidth > c.clientWidth + 1).length, 0)")
    await pg.set_viewport_size(vs); ok('TC-ORD-97 협의체 참조권 상자: 노트북 폭(1280·1366·1600)에서 칸이 겹치지 않음', not any(lap.values()), lap)
    ok('TC-ORD-96 협의체 참조권 한 상자: 입력하는 대로 견적서 합계가 바뀌고, 통화는 시험자료만 고름', wn(s1) - wn(s0) == 100000 and wn(s1) == eq and cur == 4 and '약 ' in await pg.inner_text('#ref-price'), (s0, s1, cur)); await pg.fill('[data-item=G1]', gv)
    tp = await pg.eval_on_selector_all('#prices .pg-top', 'e => e.map(x => x.innerText.trim())'); st = await pg.inner_text('#stamp-ro'); pt = await pg.inner_text('#prices'); NM = ['협의체 참조권 판매 행정비용', '위해성에 관한 자료(유해성 파트) 참조권', '별도 시험 비용(고분자 특성, 물리화학적 특성 등)', '정부수입인지 구매비용', '위해성에 관한 자료(노출평가 파트)', '개별서류작성 컨설팅 서비스', '변경등록 서류 작성대행', '별지 26호 서식 작성 컨설팅 서비스']; ix = [pt.find(n) for n in NM]
    ok('TC-ORD-85 가격 설정 순서·이름이 견적서와 같음, 정부수입인지는 보기만', tp == ['1. 참조권 비용', '2. 행정수수료', '3. 컨설팅 비용'] and min(ix) >= 0 and ix == sorted(ix) and '100,000원' in st and await pg.locator('#stamp-ro input').count() == 0, (tp, ix))
    n = await pg.locator('.secnav a').count(); await pg.fill('#p-en', '입력중'); await pg.click('.secnav a >> nth=3'); await W(pg, 1300); y = (await pg.locator('#c-app').bounding_box())['y']; on = await pg.inner_text('.secnav a.on'); nb = await pg.locator('.secnav').bounding_box()
    ok('TC-ORD-86 상품 수정 바로가기: 누르면 이동·강조, 늘 보임, 입력하던 값 유지', n == 5 and 60 < y < 200 and '구매신청서' in on and 0 <= nb['y'] < 200 and await pg.input_value('#p-en') == '입력중', (n, y, on, nb)); await pg.fill('#p-en', 'Toluene')
    await pg.goto(U + 'admin/forms'); await pg.wait_for_selector('#f-ver'); await W(pg, 700); await pg.click('#fregs button >> nth=1'); await W(pg, 700); u1 = await pg.inner_text('#f-use'); await pg.click('#ftabs button >> nth=1'); await W(pg, 700); u2 = await pg.inner_text('#f-use')
    ok('TC-ORD-46 양식 관리: 등록 구분 탭 → 화산협·티오이십일', u1 == '화산협 물질 · 변경등록' and u2 == '비화산협 물질 · 변경등록', (u1, u2))
    # 임시 비밀번호: 5번 틀려 잠긴 회원 → 발행 → 풀림 → 새 비밀번호로 로그인
    await pg.goto(U + 'login'); await out(pg); await pg.goto(U + 'login'); await W(pg, 500)
    for _ in range(5): await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'wrong1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
    async def send(uid):
        await admin(pg, uid); await pg.goto(U + 'admin/members'); await W(pg, 1500); await pg.click('[data-ed=hong01]'); await pg.click('#me-temp-btn'); await pg.click('#me-temp-ok-btn'); await W(pg, 2200)
    await send('kim'); pw = (await pg.inner_text('#me-temp-pw')).strip(); ok('TC-ORD-47 실무 담당자가 임시 비밀번호 발행, 잠금 해제', '잠금도 풀렸습니다' in await pg.inner_text('#me-temp-ok') and len(pw) == 12)
    await pg.goto(U + 'admin/sys-mails'); await W(pg, 1500); row = await pg.locator('.ag-row:visible').first.inner_text(); await pg.locator('.mail-subj:visible').first.click(); await W(pg, 300); body = await pg.inner_text('.mail-view')
    ok('TC-ORD-48 시스템 메일에 임시비번발행·요청자, 비밀번호는 가림', '임시비번발행' in row and '김담당' in row and pw not in body and '******' in body, row.replace('\n', ' '))
    await pg.goto(U + 'admin/members'); await W(pg, 1500); await pg.click('[data-ed=hong01]'); await pg.fill('#me-email', 'hong2@example.com'); await pg.click('#me-save'); await W(pg, 1500)
    await send('kim'); no = '24시간' in await pg.inner_text('body') and await pg.locator('#me-temp-pw').count() == 0
    await pg.goto(U + 'login'); await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', pw); await pg.click('#login-form .btn.primary'); await W(pg, 1500); ok('TC-ORD-49 발행한 임시 비밀번호로 로그인 → 새 비밀번호 정하기 화면', '/new-password' in pg.url and '로그아웃' in await pg.inner_text('main'), pg.url)
    await send('lead'); ok('TC-ORD-50 이메일을 바꾼 지 24시간 안에는 본부장·팀장만 발행', no and await pg.locator('#me-temp-pw').count() == 1, no)
    ok('수정 요청 화면 오류 없음', not errs, errs[:3])
# v0.68 확인 뒤 수정 요청 20건 (2026-12-23)
async def fixes2(b):
    import os as _o
    errs = []; pg = await page(b, errs); shot = _o.environ.get('SHOT_DIR')
    async def S(n):
        if shot: await pg.screenshot(path=_o.path.join(shot, n + '.png'))
    PDF = lambda n: {'name': n, 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 x'}
    await member(pg); await pg.goto(U + 'cart'); await W(pg, 1200); t = await pg.inner_text('#cart-empty'); await S('cart-empty')
    ok('TC-ORD-60 빈 카트: 안내와 [물질 검색하기]', '비어 있습니다' in t and '물질 검색하기' in t and await pg.locator('#cart-note').count() == 0)
    # 1,000톤 이상: 가격 있음(톨루엔) = 선택·담기, 최대 톤수가 작은 물질 = 문의
    await detail(pg, '108-88-3'); await pg.check('input[name=band][value="3"]'); await W(pg, 600); hi = await pg.locator('.modal [data-act=add]').is_enabled()
    await close2(pg); low = None
    for cas in ('50-00-0', '71-43-2', '1330-20-7', '7440-02-0'):
        await detail(pg, cas)
        if await pg.locator('#tons [data-act=ask][data-band="3"]').count() and '1,000톤 이상' not in await pg.inner_text('.modal .kv'): low = cas; break
        await close2(pg)
    ask = low and await pg.locator('#tons input[value="3"]').count() == 0
    if low: await S('bulk'); await pg.click('#tons [data-act=ask][data-band="3"]'); await W(pg, 400); kind = await pg.inner_text('#inq-band'); await pg.click('[data-act=ask-send]'); await W(pg, 1200); sent = '접수되었습니다' in await pg.inner_text('.modal')
    ok('TC-ORD-61 1,000톤 이상: 가격 있으면 담기, 없으면(최대 톤수가 작아도) 문의 접수', hi and ask and kind == '1,000톤 이상' and sent, (hi, low, ask))
    await detail(pg, '108-88-3'); ok('TC-ORD-62 별지 26호 문구', '별지 26호 서식 작성 (위해성정보)' in (t := ' '.join((await pg.inner_text('#opts')).split())) and '화학물질안전정보' not in t)
    await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]'); await W(pg, 500); await pg.click('.modal [data-act=add]'); await W(pg, 900); a = await pg.inner_text('#cart-added'); await S('added')
    ok('TC-ORD-63 담은 뒤 안내: 등록 구분·톤수·용도·선택 항목·금액', all(x in a for x in ('후발등록', '10~100톤', '산업적(전문적) 1개 · 전문가/소비자 0개', '노출평가', '견적금액', '원')), a.replace('\n', ' ')[:120])
    # 견적서 담당자 줄 (FR-17): 이메일은 전화번호와 한 줄, 안 들어가면 다음 줄에 전화번호 첫 숫자에 맞춤
    MAIL = """() => { const t = document.querySelector('.modal .qparty .co td.who'), a = t.querySelector('.nw').getBoundingClientRect(), m = t.querySelector('.qmail').getBoundingClientRect(); return { same: Math.abs(a.top - m.top) < 6, dx: Math.abs(a.left - m.left) }; }"""
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await W(pg, 1800); s = await pg.evaluate(MAIL); ok('TC-ORD-79 짧은 이메일은 전화번호와 한 줄', s['same'], s); await close(pg)
    await pg.goto(U + 'myinfo'); await W(pg, 900); await pg.fill('#mi-email', 'very.long.manager.name2026@samhwa-chemical.co.kr'); await pg.fill('#mi-pw', 'test1234!'); await pg.click('form.save .btn.primary >> nth=0'); await W(pg, 900); await expire_quotes(pg)
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await W(pg, 1800)
    q = await pg.evaluate("""() => { const p = document.querySelector('.modal .qparty'), L = e => e.getClientRects().length, m = [...p.querySelectorAll('.qmail')], w = [...p.querySelectorAll('.nw')]; return { mails: m.length, one: w.every(e => L(e) === 1), inside: m.every(e => e.getBoundingClientRect().right <= e.closest('td').getBoundingClientRect().right + 1), tel: p.innerText.includes('전화번호'), rows: p.rows.length, h: p.getBoundingClientRect().height }; }""")
    if shot: await pg.locator('.modal .qdoc').screenshot(path=_o.path.join(shot, 'quote.png'))
    vs = pg.viewport_size; await pg.set_viewport_size({'width': 390, 'height': 844}); await W(pg, 500)
    f = await pg.evaluate("""() => { const d = document.querySelector('.modal .qdoc'), b = d.closest('.mbody'), k = d.querySelector('.qparty td.k .lbl'), v = k.closest('td').nextElementSibling.firstChild; return { w: Math.round(d.getBoundingClientRect().width), over: b.scrollWidth - b.clientWidth, apart: k.getBoundingClientRect().right <= v.getBoundingClientRect().left + 1 }; }""")
    ok('TC-ORD-81 휴대폰: A4 모양 그대로 줄여 보임, 이름표와 내용이 안 겹침', 250 < f['w'] < 390 and f['over'] <= 0 and f['apart'], f); await pg.set_viewport_size(vs); await W(pg, 400)
    s = await pg.evaluate(MAIL); ok('TC-ORD-80 긴 이메일은 다음 줄, 전화번호 첫 숫자에 맞춤', not s['same'] and s['dx'] < 1, s)
    ok('TC-ORD-64 견적서 담당자: 이메일 한 줄, 번호 안 끊김, 칸 안에 들어감, 대표 전화는 사업자번호 옆', q['mails'] == 2 and q['one'] and q['inside'] and not q['tel'], q); await close(pg)
    # 신청서 작성
    await pg.locator('#cart a.btn:has-text("신청서")').first.click(); await W(pg, 1500); bar = await pg.inner_text('#reg-bar'); await S('app')
    on = await pg.eval_on_selector_all('#agree .agree-fixed.on', 'e => e.length'); box = await pg.eval_on_selector_all('#agree input', 'e => e.map(x => x.disabled)')
    ok('TC-ORD-138 신청서 위쪽: 견적서와 같은 등록 조건(기업 종류, 용도 수), 발암·간소화 여부, 유효기간', all(x in bar for x in ('대상 물질', 'CAS No.', '발암 여부', '간소화 여부', '중소기업', '산업적(전문적) 용도 1개 · 전문가/소비자 용도 0개')) and '까지 유효' in await pg.inner_text('#quote-basis') and '(확인용)' in await pg.inner_text('.agree-title') and '견적서에만 포함' in await pg.inner_text('#agree'), bar.replace('\n', ' '))
    ok('TC-ORD-65 신청서: 구매 동의사항은 견적서에서 고른 줄만 체크되고 고칠 수 없음, 용도·금액 확인은 없음', '후발등록' in bar and '10~100톤' in bar and on >= 1 and len(box) > on and all(box) and await pg.locator('#amounts, #ag-uses, input[name=ag-cu]').count() == 0 and '원' not in (await pg.inner_text('#agree thead')), (bar, on, len(box)))
    OVER = "() => { const t = [...document.querySelectorAll('.sheet, #rm-cmp, .use-row')]; return [document.documentElement.scrollWidth - innerWidth, ...t.map(e => Math.round(e.getBoundingClientRect().right - e.parentElement.getBoundingClientRect().right))]; }"
    vs = pg.viewport_size; await pg.set_viewport_size({'width': 390, 'height': 844}); await W(pg, 400); w1 = await pg.evaluate(OVER); await S('app-phone'); await pg.click('#qb-remake'); await pg.wait_for_selector('#rm-cmp'); await W(pg, 500); w2 = await pg.evaluate(OVER); await S('remake-phone'); await pg.locator('.modal footer .btn.ghost').click(); await pg.set_viewport_size(vs); await W(pg, 300)
    ok('TC-ORD-95 휴대폰: 신청서와 견적서 재작성 창의 표가 상자나 화면을 넘지 않음', max(w1 + w2) <= 0, (w1, w2))
    await pg.click('#qb-no'); await W(pg, 1500); ok('TC-ORD-66 견적번호를 누르면 화면으로만 보기(PDF 버튼 없음)', await pg.locator('.modal .qdoc').count() == 1 and await pg.locator('.modal footer button:has-text("PDF")').count() == 0); await close(pg)
    B = "() => [!document.querySelector('#save')?.checked, !document.querySelector('#pdf').disabled, document.querySelector('#savemsg').innerText.trim()]"
    b0 = await pg.evaluate(B); await pg.click('#save'); await W(pg, 1100); b1 = await pg.evaluate(B); ok('TC-ORD-67 견적서와 같으면 묻지 않고 저장', await pg.locator('#q-change').count() == 0 and not await pg.is_disabled('#pdf'))
    # 조건은 [견적서 재작성]에서만 바꾼다 (FR-24, 12-29)
    async def table(t): return json.loads(await pg.evaluate("t => localStorage.getItem('loadb:' + t)", t))['rows']
    q1 = (await pg.inner_text('#qb-no')).strip(); n1 = len(await table('tb_quote')); await pg.click('#qb-remake'); await pg.wait_for_selector('#rm-cmp'); await W(pg, 900); same = await pg.is_disabled('#rm-issue'); await pg.fill('#uses-ind', '3'); await pg.check('input[name=o-f26]'); await W(pg, 900); d = await pg.inner_text('#rm-cmp'); await S('remake'); total = (await pg.inner_text('#rm-cmp .new')).strip()
    ok('TC-ORD-68 견적서 재작성: 바꾼 것이 없으면 발급 불가, 바꾸면 기존 견적서와 새 금액·차이를 나란히 보여 줌', same and q1 in d and '▲' in d and not await pg.is_disabled('#rm-issue') and len(await table('tb_quote')) == n1, d.replace('\n', ' ')[:200])
    await pg.click('#rm-issue'); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 500); qt = await pg.inner_text('.modal .qdoc'); await close(pg); q2 = (await pg.inner_text('#qb-no')).strip(); gone = await pg.locator('#q-change, #rm-cmp').count() == 0 and await pg.is_disabled('#pdf'); await pg.click('#save'); await W(pg, 1200)
    qs = [x['quote_no'] for x in await table('tb_quote')]; app = (await table('tb_application'))[-1]; cart = [x for x in await table('tb_cart_item') if x['cart_item_id'] == app['cart_item_id']][0]
    ok('TC-ORD-90 새 번호로 다시 받고 저장, 기존 견적서는 남고 카트 줄도 바뀜', q1 != q2 and q2 in qt and total.rstrip('원') in qt and gone and len(qs) == n1 + 1 and q1 in qs and app['quote_no'] == q2 and cart['use_cnt'] == 3 and not await pg.is_disabled('#pdf'), (q1, q2, total, cart['use_cnt']))
    await pg.click('#qb-remake'); await pg.wait_for_selector('#rm-cmp'); await W(pg, 900); v = [await pg.input_value('#uses-ind'), await pg.input_value('#uses-con'), await pg.is_checked('input[name=o-f26]'), await pg.is_disabled('#rm-issue')]; await pg.locator('.modal footer .btn.ghost').click()
    ok('TC-ORD-91 다시 열면 새 견적서의 조건이 채워져 있고, 닫으면 아무것도 바뀌지 않음', v == ['3', '0', True, True] and (await pg.inner_text('#qb-no')).strip() == q2 and len(await table('tb_quote')) == n1 + 1 and not await pg.is_disabled('#pdf'), v)
    await pg.goto(U + 'mypage/' + str(app['app_id'])); await W(pg, 1200); pv = await pg.inner_text('#pinfo'); await S('mypurchase'); await pg.click('#q-view'); await pg.wait_for_selector('.modal .qdoc'); vq = await pg.inner_text('.modal .qdoc'); await close(pg)
    won = int(total.replace(',', '').rstrip('원')); bill = f'{won + round(won * 0.1):,}원'
    ok('TC-ORD-92 구매건: 기준 견적서 보기·이전 견적번호, 합계는 정부수입인지·부가세를 넣은 청구액', q2 in pv and q1 in pv and '이전 견적서' in pv and bill in pv and q2 in vq, (bill, pv.replace('\n', ' ')[:260]))
    await pg.goto(U + 'application?app=' + str(app['app_id'])); await W(pg, 1600); b2 = await pg.evaluate(B); await S('btn-open')
    await pg.fill('[data-k=no]', '7'); await W(pg, 300); b3 = await pg.evaluate(B); await S('btn-edit'); await pg.click('#save'); await W(pg, 1100); b4 = await pg.evaluate(B); await S('btn-saved')
    ok('TC-ORD-100 새 신청서는 체크 전, 저장한 신청서를 열어도 체크가 풀려 있음, 고치면 체크가 풀려 다운로드 불가, 체크하면 다운로드와 안내', [x[:2] for x in (b0, b1, b2, b3, b4)] == [[True, False], [False, True], [True, False], [True, False], [False, True]] and b2[2].startswith('확인란에 체크하면') and '바뀐 내용' in b3[2] and all(x[2].startswith('확인했습니다') for x in (b1, b4)), (b0, b1, b2, b3, b4))
    # 체크를 풀면 다운로드 불가, 필수 칸이 비면 체크되지 않음, 저장한 뒤 견적서가 바뀌었으면 다시 체크 (FR-24, 2027-01-02)
    APP = "id => JSON.stringify(JSON.parse(localStorage.getItem('loadb:tb_application')).rows.find(a => a.app_id === id))"; kept = await pg.evaluate(APP, app['app_id']); await pg.reload(); await W(pg, 1600); again = await pg.evaluate(B); await pg.click('#save'); await W(pg, 900); rechecked = await pg.evaluate(B)
    ok('TC-ORD-139 다시 들어오면 체크가 풀려 있고, 바뀐 것이 없으면 체크만으로 내려받을 수 있음(다시 저장하지 않음)', again[:2] == [True, False] and rechecked[:2] == [False, True] and kept == await pg.evaluate(APP, app['app_id']), (again, rechecked))
    co = await pg.input_value('[data-k=co]'); await pg.click('#save'); await W(pg, 300); off = await pg.evaluate(B); await pg.fill('[data-k=co]', ''); await pg.click('#save'); await W(pg, 500); empty = await pg.evaluate(B); em = await pg.inner_text('#app-msg')
    await pg.fill('[data-k=co]', co); await pg.click('#save'); await W(pg, 1100); back = await pg.evaluate(B)
    ok('TC-ORD-136 확인란: 풀면 다운로드 불가, 필수 칸이 비면 체크되지 않고 안내, 채우고 체크하면 다운로드 가능', [x[:2] for x in (off, empty, back)] == [[True, False], [True, False], [False, True]] and '필수 항목 1개' in em, (off, empty, back, em))
    await pg.evaluate("id => { const k = 'loadb:tb_application', t = JSON.parse(localStorage.getItem(k)); t.rows.find(a => a.app_id === id).quote_no = 'Q-20200101-001'; localStorage.setItem(k, JSON.stringify(t)); }", app['app_id']); await pg.reload(); await W(pg, 1600); nq = await pg.evaluate(B); await pg.click('#save'); await W(pg, 1100); aq = await pg.evaluate(B)
    tags = await pg.eval_on_selector_all('#agree .ag-tag.must', 'e => e.length'); gray = await pg.eval_on_selector_all('#agree input:checked', "e => [...new Set(e.map(x => getComputedStyle(x).backgroundColor))]")
    ok('TC-ORD-137 저장한 뒤 견적서를 새로 받았으면 다시 체크해야 함. 체크는 모두 회색, 필수 표시와 추가 선택이 있음', nq[:2] == [True, False] and aq[:2] == [False, True] and tags >= 3 and gray == ['rgb(148, 163, 184)'] and '추가 선택' in await pg.inner_text('#agree') and await pg.locator('#remake-bottom').count() == 1, (nq, aq, tags, gray))
    await pg.fill('[data-k=addr]', '부산시 다른 주소 1'); no = await pg.locator('#co-diff').count() == 0; await pg.fill('[data-k=ceo]', '다른대표'); await W(pg, 200); cd = await pg.inner_text('#co-diff'); await S('codiff'); await save_app(pg); await W(pg, 1100)
    await pg.reload(); await W(pg, 1600); keep = await pg.input_value('[data-k=ceo]'); await pg.goto(U + 'myinfo'); await W(pg, 1000)
    ok('TC-ORD-69 대표이사가 회원 정보와 다르면 안내만(주소는 비교 안 함), 신청서에만 저장', no and '대표이사가' in cd and '내 정보' in cd and keep == '다른대표' and await pg.input_value('#mc-ceo') != '다른대표', cd)
    # 내 정보: 기업 정보 전체
    await S('myinfo'); await pg.fill('#mc-bizno', '119-81-34254'); await pg.click('#mc-save'); await W(pg, 700); e1 = await pg.inner_text('#coerr')
    await pg.fill('#mc-name', '삼화산업(주)'); await pg.fill('#mc-ceo', '다른대표'); await pg.select_option('#mc-size', 'LARGE'); await pg.click('#mc-addr-btn'); await W(pg, 400); await pg.click('#aq .btn'); await pg.click('#ares li >> nth=0 >> button'); await W(pg, 300); await pg.fill('#mc-addr2', '7층'); rf = await pg.inner_text('#mc-addr-ref'); av = await pg.inner_text('.addr-full')
    ad = await pg.input_value('#mc-addr1'); await pg.set_input_files('#mc-file', PDF('new-biz.pdf')); await pg.click('#mc-save'); await W(pg, 1500); await pg.reload(); await W(pg, 1200)
    v = [await pg.input_value(x) for x in ('#mc-bizno', '#mc-name', '#mc-ceo', '#mc-size', '#mc-addr1', '#mc-addr2')]
    ok('TC-ORD-70 내 정보에서 회사 정보 전체 수정, 번호를 바꾸면 새 사업자등록증 필요', '사업자등록증' in e1 and v == ['119-81-34254', '삼화산업(주)', '다른대표', 'LARGE', ad, '7층 ' + rf] and ad + ' 7층 ' + rf in av and 'new-biz.pdf' in await pg.inner_text('#coform'), (e1, v))
    await pg.fill('#mc-bizno', '119-81-34255'); await pg.set_input_files('#mc-file', PDF('x.pdf')); await pg.click('#mc-save'); await W(pg, 900); ok('TC-ORD-71 틀린 사업자등록번호는 저장 안 됨', (await pg.inner_text('#coerr')).strip() != '')
    async def firms(): return {c['biz_no']: c for c in json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_company')"))['rows']}
    f = await firms(); ok('TC-ORD-72 새 번호로 바꾸면 회사가 따로 생기고 예전 회사는 그대로', f['119-81-34254']['company_nm'] == '삼화산업(주)' and f['123-45-67890']['company_nm'] == '예시화학(주)' and f['123-45-67890']['ceo_nm'] == '김대표', list(f))
    await pg.reload(); await W(pg, 1200); await pg.fill('#mc-bizno', '123-45-67890'); await W(pg, 900); mv = await pg.inner_text('#mc-move'); nm = await pg.input_value('#mc-name'); await S('move'); await pg.click('#mc-save'); await W(pg, 1500); g = await firms()
    ok('TC-ORD-89 이미 등록된 회사 번호로 바꾸면 그 회사 정보를 불러와 합류, 파일 없이 저장되고 정보는 그대로', '이미 등록된 회사' in mv and nm == '예시화학(주)' and g['123-45-67890'] == f['123-45-67890'] and len(g) == len(f) and (await pg.inner_text('#coerr')).strip() == '', (mv, nm))
    # 접수한 물질은 카트에서 빠짐
    await pg.goto(U + 'mypage'); await W(pg, 1200); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator('#cart a.btn:has-text("신청서")').first.click(); await W(pg, 1500)
    if await pg.is_disabled('#pdf'): await save_app(pg); await W(pg, 1200)
    async def uploads(): return await pg.evaluate("() => { const t = localStorage.getItem('loadb:tb_application_upload'); return t ? JSON.parse(t).rows.length : 0 }")
    async with pg.expect_download(timeout=90000) as dl: await pdf_down(pg)
    await dl.value; await W(pg, 800); ups = await uploads(); await pg.locator('.modal footer .btn.ghost').click(); await W(pg, 300)
    # 고친 신청서는 PDF를 다시 받아야 접수 (FR-27)
    here = pg.url; await pg.fill('[data-k=addr]', '대전시 고친 주소 9'); await save_app(pg); await W(pg, 1200); await pg.goto(U + 'mypage'); await W(pg, 1200)
    vs = pg.viewport_size; await pg.set_viewport_size({'width': 360, 'height': 800}); await W(pg, 500); box = await pg.evaluate("() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#buy .grid-wrap, #buy tbody tr')].map(r => r.scrollWidth - r.clientWidth), ...[...document.querySelectorAll('#buy :is(.btn, .tag)')].map(b => Math.max(0, b.getBoundingClientRect().right - innerWidth))]")
    ok('TC-M7-28 휴대폰(360) 구매 이력: [날인본 업로드]가 옆으로 밀지 않아도 보임', max(box) <= 0 and await pg.eval_on_selector('#buy tbody tr', 'e => getComputedStyle(e).display') == 'flex' and await pg.locator('#buy [data-upl]').first.is_visible(), box); await pg.set_viewport_size(vs); await W(pg, 300)
    await pg.locator('[data-upl]').first.click(); await W(pg, 500)
    await pg.set_input_files('#upf', PDF('old.pdf')); await pg.click('.modal footer .btn.primary'); await W(pg, 1200); msg = await pg.inner_text('body'); left = await uploads()
    ok('TC-ORD-98 고친 뒤 PDF를 다시 받지 않은 신청서는 날인본을 받지 않고 안내', '다시 내려받아 날인해' in msg and left == ups, left)
    await pg.goto(here); await W(pg, 1500)
    await save_app(pg); await W(pg, 900)  # 들어올 때마다 확인란에 체크 (FR-24)
    async with pg.expect_download(timeout=90000) as dl: await pdf_down(pg)
    await dl.value; await W(pg, 800); nt = await pg.inner_text('#next-todo'); await S('pdfdone'); await pg.click('[data-act=upnow]'); await W(pg, 500); await pg.set_input_files('#upf', PDF('signed.pdf')); await pg.click('.modal footer .btn.primary'); await W(pg, 1500)
    ok('TC-ORD-99 휴대폰: 구매자 정보 표의 제목 칸은 밀어도 입력칸을 가리지 않음', await pg.evaluate("() => { const t = document.createElement('table'); t.className = 'grid buyer'; t.innerHTML = '<tr><th>x</th></tr>'; document.body.append(t); const p = getComputedStyle(t.querySelector('th')).position; t.remove(); return p }") == 'static')
    ok('TC-ORD-73 PDF 받은 뒤 안내: 올리는 곳과 문서번호 중심', all(x in nt for x in ('[마이페이지]', '구매 이력', '[날인본 업로드]', '문서번호 A-')) and len(nt) < 200, len(nt))
    await pg.goto(U + 'cart'); await W(pg, 1200); gone = await pg.locator('#cart-empty').count(); await pg.goto(U + 'mypage'); await W(pg, 1200)
    ok('TC-ORD-74 접수한 물질은 카트에서 빠지고 구매 이력에 남음 (FR-59)', gone == 1 and '접수완료' in await pg.inner_text('#buy'), gone)
    # 취소해도 카트로 돌아오지 않고, [다시 담기]는 신청과 같은 조건으로 담음 (FR-29·59)
    await pg.click('#buy tbody a.btn:has-text("자세히") >> nth=0'); await W(pg, 1200); await pg.click('#cancel'); await pg.click('[data-ok]'); await W(pg, 1200)
    await pg.goto(U + 'cart'); await W(pg, 1200); still = await pg.locator('#cart-empty').count(); await pg.goto(U + 'mypage'); await W(pg, 1200); want = await pg.eval_on_selector('#buy tbody tr', 'e => [2, 3].map(i => e.cells[i].innerText.trim())')
    await pg.click('#buy [data-again] >> nth=0'); await W(pg, 1200); asked = await pg.locator('#cart-dup').count(); await pg.goto(U + 'cart'); await W(pg, 1200); got = await pg.eval_on_selector('#cart tbody tr', 'e => [3, 4].map(i => e.cells[i].innerText.trim())'); qv = await pg.locator('#cart [data-quote-view]').count()
    ok('TC-ORD-101 취소한 건은 카트로 저절로 돌아오지 않고, [다시 담기]는 묻지 않고 같은 조건, 새 구매라 [견적서 받기]부터', still == 1 and asked == 0 and got == want and qv == 0 and (await table('tb_cart_item'))[-1]['cu_cnt'] == 0, (still, asked, got, want, qv))
    await pg.goto(U + 'mypage'); await W(pg, 1200)
    # 화면 출력: A4 폭에 맞게 줄어 잘리지 않음 (NFR-14)
    ok('TC-PRN-01 구매 이력 출력: 종이 폭 안', await fits(pg, 210), pg.url)
    # 관리자: 공통 비고 복사, 가격 이력
    await admin(pg, 'lead'); await pg.goto(U + 'admin/products'); await W(pg, 1500); ok('TC-PRN-02 관리자 상품 목록 출력: 가로 종이 폭 안, 줄 모두 나옴', await fits(pg, 297), pg.url); await pg.goto(U + 'admin/requests/' + str(app['app_id'])); await W(pg, 1200); ai = await pg.inner_text('#info'); await S('adm-req'); await pg.click('#q-view'); await pg.wait_for_selector('.modal .qdoc'); ok('TC-ORD-93 관리자 구매요청 상세: 기준 견적서 보기·이전 견적번호·청구 합계', q2 in ai and q1 in ai and bill in ai, ai.replace('\n', ' ')[:260]); await close(pg)
    await pg.goto(U + 'admin/quote-setting'); await W(pg, 1200); await pg.fill('#q-notes', '※ 공통-복사시험'); await pg.check('#q-notes-same'); c1 = await pg.input_value('#q-notes-chg'); ro = await pg.get_attribute('#q-notes-chg', 'readonly'); await S('qset'); await pg.click('#qform .btn.primary'); await W(pg, 1200); await pg.reload(); await W(pg, 1200)
    on = await pg.is_checked('#q-notes-same') and await pg.input_value('#q-notes-chg') == '※ 공통-복사시험'; await pg.uncheck('#q-notes-same'); c2 = await pg.input_value('#q-notes-chg'); await pg.fill('#q-notes-chg', '※ 변경만'); await pg.click('#qform .btn.primary'); await W(pg, 1200); await pg.reload(); await W(pg, 1200)
    ok('TC-ORD-75 공통 비고: 체크하면 복사·수정 잠금, 풀면 복사된 내용부터 수정', c1 == c2 == '※ 공통-복사시험' and ro is not None and on and await pg.input_value('#q-notes-chg') == '※ 변경만' and await pg.input_value('#q-notes') == '※ 공통-복사시험', (c1, ro, on, c2))
    await pg.goto(U + 'admin/products/2'); await W(pg, 1500); await pg.check('input[name=mode-p-memo-chg][value=cus]'); await pg.fill('#p-memo-chg', '물질비고-변경'); await pg.click('[data-sec=견적]'); await W(pg, 1200); await pg.reload(); await W(pg, 1500); m1 = await pg.input_value('#p-memo-chg')
    await pg.fill('[data-item=EXP]', '3100000'); await pg.click('[data-sec=가격]'); await W(pg, 1500); await pg.click('#ph-open'); await W(pg, 300); br = [await pg.locator('#ph thead th').count(), await pg.locator('#ph-log').count()]; await pg.locator('#ph').scroll_into_view_if_needed(); await S('hist-brief'); await pg.click('#ph-more'); await W(pg, 400); fl = [await pg.locator('#ph thead th').count(), await pg.locator('#ph-log').count()]
    ok('TC-ORD-76 상품의 변경등록 비고 직접 입력, 가격 이력은 현재 가격만 → [세부 변경이력 보기]', m1 == '물질비고-변경' and br == [2, 0] and fl[0] >= 3 and fl[1] == 1, (m1, br, fl))
    await pg.goto(U + 'admin/products'); await W(pg, 1200); await pg.click('[data-hist="2"]'); await W(pg, 900); s = await pg.eval_on_selector_all('#phg .phv-sub', 'e => e.map(x => x.innerText.trim())'); await pg.locator('#phg tr[data-item=EXP]').scroll_into_view_if_needed(); await S('hist'); ok('TC-ORD-77 이력 창 노출평가: 신규 작성/용도 추가/재작성 묶음', s == ['1~10톤', '10~100톤', '100~1,000톤', '1,000톤 이상', '신규 작성', '용도 추가', '재작성(톤수 상향)'], s)
    ok('수정 요청 20건 화면 오류 없음', not errs, errs[:3])
async def close2(pg): await pg.locator('.modal footer .btn.ghost').first.click(); await W(pg, 300)
# 공지 팝업: 본 것은 로그인해도 다시 안 뜸, 회원 전용은 뜸, 새 방문(새 창)에서는 다시 뜸 (FR-08)
async def favorites(b):  # 관심물질 (FR-92, 12-30)
    errs = []; pg = await page(b, errs); FIVE = '7440-02-0;108-88-3;50-00-0;67-56-1'
    await pg.goto(U + 'search?q=' + FIVE); await W(pg); await pg.wait_for_selector('#results .btn'); ok('TC-ORD-120 로그인하지 않으면 별표와 관심물질이 보이지 않음', await pg.locator('.fav-star, .fav').count() == 0)
    await member(pg); await pg.goto(U + 'search?q=' + FIVE); await pg.wait_for_selector('.fav-star')
    for i in range(4): await pg.locator('.fav-star').nth(i).click(); await wait_js(pg, f"document.querySelectorAll('.fav').length === {i + 1}")
    title = await pg.locator('.fav-cas').first.get_attribute('title') or await pg.locator('.fav').first.get_attribute('title'); ok('TC-ORD-121 별표로 등록하면 검색창 위에 CAS 번호, 마우스를 올리면 물질명', '니켈' in (title or ''), title)
    await pg.locator('.fav-star').nth(3).click(); await wait_js(pg, "document.querySelectorAll('.fav').length === 3"); await pg.goto(U); await pg.wait_for_selector('.fav')
    for i in (0, 2, 0): await pg.locator('.fav-cas').nth(i).click()
    q = await pg.input_value('#q'); ok('TC-ORD-122 첫 화면에서 누르면 세미콜론으로 이어 붙고 같은 번호는 한 번만', q == '7440-02-0;50-00-0', q)
    await pg.fill('#q', 'a;b;c;d;e'); await pg.locator('.fav-cas').first.click(); await W(pg, 400); q = await pg.input_value('#q'); ok('TC-ORD-123 6개째는 넣지 않고 안내', q == 'a;b;c;d;e' and '5개' in await pg.inner_text('body'), q)
    await pg.reload(); await pg.wait_for_selector('.fav'); await pg.locator('.fav-x').first.click(); await wait_js(pg, "document.querySelectorAll('.fav').length === 2"); await pg.reload(); await pg.wait_for_selector('.fav'); ok('TC-ORD-124 ×로 삭제하고 다시 열어도 그대로', await pg.locator('.fav').count() == 2)
    await pg.goto(U + 'signup'); await pg.wait_for_selector('#agree-all'); await out(pg); await pg.goto(U + 'signup'); await pg.wait_for_selector('#agree-all'); await pg.check('#agree-all'); await pg.click('.step >> nth=0 >> .btn.primary'); await pg.click('#biz-sample'); no = await pg.input_value('#bizno'); await pg.click('#biz-check'); await W(pg, 700); t = await pg.inner_text('body')
    ok("TC-ORD-125 가입: [시험용 번호 넣기]는 쓸 수 있고 '테스트 버전' 글자는 없음", len(no) == 12 and '처음 가입' in await pg.inner_text('#biz-msg') and '테스트 버전' not in t, no); ok('관심물질 페이지 오류 없음', not errs, errs[:3])
async def documents(b):  # α 공통 문구, 환경공단 안내 비우기, 견적서 양식 미리보기 (FR-49·63·64·85, 12-30)
    errs = []; pg = await page(b, errs); await admin(pg, 'lead')
    await pg.goto(U + 'admin/forms'); await pg.wait_for_selector('#alpha-text'); await pg.check('input[name=alpha-kind][value=cn]'); await pg.fill('#alpha-text', '{발암 금액}'); off = await pg.is_disabled('#alpha-save'); why = await pg.inner_text('#alpha-err')
    await pg.fill('#alpha-text', '새 문구 {비발암 금액}\n추가 {추가금액}'); await pg.click('#alpha-save'); await wait_js(pg, "document.querySelector('.toast')"); ok('TC-ORD-126 α 문구: 쓸 수 없는 금액 자리는 저장하지 못하고 까닭을 알림', off and '발암 금액' in why, [off, why])
    async def app_text(): await pg.click('#a-prev'); await pg.wait_for_selector('.modal .a4doc'); await W(pg, 900); t = await pg.inner_text('.modal .a4doc'); await pg.locator('.modal footer .btn.ghost').click(); return t
    await pg.goto(U + 'admin/products/4'); await pg.wait_for_selector('#a-alpha-text'); await pg.check('input[name=mode-a-notes][value=cus]'); await pg.fill('#a-notes', '1. 첫째\n2. 비용(α)이 있다.'); await pg.fill('[data-item=CU]', '0'); on = await app_text()
    ok("TC-ORD-127 상품의 신청서에 새 공통 문구와 가격, 0원은 '-'", '새 문구 300만원' in on and '추가 -' in on, on[-400:])
    await pg.check('input[name=a-alpha][value=N]'); off = await app_text(); ok("TC-ORD-128 '표시 안 함'이면 (α)가 있어도 넣지 않음", '비용(α)' in off and '새 문구' not in off)
    KECO = '한국환경공단에 업체 단위로'; await pg.check('[data-f=alpha] input[value=Y]'); await pg.fill('[data-item=G0]', '100'); [await pg.fill(f'[data-item=G{i}]', '100') for i in range(1, 4) if await pg.is_enabled(f'[data-item=G{i}]')]
    has = KECO in await app_text(); await pg.fill('#p-keco', ''); gone = KECO not in await app_text(); await pg.click('[data-sec=견적]'); await W(pg, 1300); await pg.reload(); await pg.wait_for_selector('#p-carc'); await W(pg, 900); row = [r for r in json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_product')"))['rows'] if r['product_id'] == 4][0]
    ok('TC-ORD-129 환경공단 안내를 비우면 신청서에 없고 빈칸 그대로 저장', has and gone and row['keco_note'] == '', [has, gone, row['keco_note']])
    await pg.goto(U + 'admin/quote-setting'); await pg.wait_for_selector('#q-prev-one'); await W(pg, 500); await pg.fill('#q-term', '저장 전 기간'); seen = []
    for k in ('one', 'all'): await pg.click('#q-prev-' + k); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 700); seen.append(await pg.inner_text('.modal')); await close(pg)
    kinds = {}  # 6가지 구분 (12-31)
    for v in ('KCIA:NEW', 'KCIA:UP', 'KCIA:ADD', 'TO21:NEW', 'TO21:UP', 'TO21:ADD'): await pg.select_option('#q-case', v); await pg.click('#q-prev-one'); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 400); kinds[v] = await pg.inner_text('.modal'); await close(pg)
    right = lambda v, t: {'NEW': '후발등록 ·' in t, 'UP': '톤수 상향' in t and '→' in t, 'ADD': '용도 추가' in t and '→' not in t}[v[5:]]
    ok('TC-ORD-131 견적서 미리보기 6가지: 고른 등록 구분대로, 공통 비고만이라는 안내', all(right(v, t) and '공통 비고만' in t for v, t in kinds.items()) and '공통 비고만' in await pg.inner_text('#q-prev-note'), {v: right(v, t) for v, t in kinds.items()})
    quotes = await pg.evaluate("() => { const t = localStorage.getItem('loadb:tb_quote'); return t ? t.length : 0 }"); await pg.reload(); await pg.wait_for_selector('#q-term'); await W(pg, 500)
    ok('TC-ORD-130 견적서 미리보기: 저장 전 내용으로 물질별과 통합, 비고는 공통 비고만, 설정은 저장되지 않음', all('저장 전 기간' in t and '견적번호 : 미리보기' in t for t in seen) and len(set(re.findall(r'\d+-\d\d-\d\b', seen[1]))) >= 2 and not any('한국환경공단' in t or '적용 환율' in t for t in seen) and await pg.input_value('#q-term') != '저장 전 기간', quotes)
    await pg.goto(U + 'admin/products/1'); await pg.wait_for_selector('#q-prev'); await W(pg, 900); await pg.check('#c-quote input[type=radio][value=cus] >> nth=1'); await pg.locator('#c-quote .tri-grid textarea').last.fill('변경등록 시험 문구'); own = {}
    for v in ('KCIA:NEW', 'KCIA:UP', 'TO21:ADD'): await pg.select_option('#q-reg', v); await pg.click('#q-prev'); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 400); own[v] = await pg.inner_text('.modal'); await close(pg)
    ok('TC-ORD-132 상품의 견적서 미리보기: 저장 전 비고가 변경등록에만, 저장·발급하지 않음', '변경등록 시험 문구' not in own['KCIA:NEW'] and '변경등록 시험 문구' in own['KCIA:UP'] and '변경등록 시험 문구' in own['TO21:ADD'] and '견적번호 : 미리보기' in own['KCIA:NEW'] and '변경등록 시험 문구' not in (await pg.evaluate("localStorage.getItem('loadb:tb_product') || ''")) and quotes == await pg.evaluate("(localStorage.getItem('loadb:tb_quote') || '').length"), {k: '변경등록 시험 문구' in t for k, t in own.items()})
    ok('문서 설정 페이지 오류 없음', not errs, errs[:3])
async def tonnage_prices(b):  # 톤수별 가격의 순서, 0원·마이너스 차액, 비슷한 비고, PDF 제목 (FR-14·17·43·84·85, 12-31)
    errs = []; pg = await page(b, errs); await admin(pg, 'lead')
    async def edit(): await pg.goto(U + 'admin/products/2'); await pg.wait_for_selector('#ref-price'); await W(pg, 900)
    async def prices(v):
        for k, x in v.items(): await pg.fill(f'#prices [data-item={k}]', x)
        await W(pg, 200)
    async def save(): await pg.click('[data-sec=가격]'); await W(pg, 1300)
    async def saved(cd): return [r['price_amt'] for r in json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_product_price') || '{\"rows\":[]}'"))['rows'] if r['product_id'] == 2 and r['item_cd'] == cd]
    await edit(); [await pg.select_option(f'#ref-price select >> nth={i}', 'KRW') for i in range(4)]
    base = {'OP': '500000', 'T0': '12000000', 'T1': '11000000', 'T2': '', 'T3': '0', 'G0': '', 'G1': '', 'G2': '', 'G3': ''}; await prices(base); why = await pg.inner_text('#price-order'); await save(); body = await pg.inner_text('body'); await edit()
    ok('TC-A4-60 높은 톤수가 더 싸면 이유를 보여 주고 저장하지 않음', '10~100톤(11,000,000원)이 1~10톤(12,000,000원)보다 쌉니다' in why and '톤수가 높은 구간의 가격이 더 쌉니다. 시험' in body and await pg.input_value('#prices [data-item=T1]') != '11,000,000', why)
    [await pg.select_option(f'#ref-price select >> nth={i}', 'KRW') for i in range(4)]
    await prices({**base, 'T1': '12000000', 'T2': '13000000', 'G0': '2000000', 'G1': '2000000', 'G2': '0'}); gap = await pg.inner_text('#price-gap'); none = await pg.locator('#price-order').count(); await save(); await edit()
    ok('TC-A4-61 같은 금액과 0원은 저장되고, 정부생산자료만 없는 톤수는 경고만', none == 0 and '100~1,000톤에 정부생산자료 가격이 없습니다' in gap and await pg.input_value('#prices [data-item=T2]') == '13,000,000', gap)
    await pg.check('input[name=mode-p-memo][value=inh]'); common = (await pg.inner_text('#i-p-memo')).split('\n')[-1]; await pg.fill('#p-memo', common + '\n이 물질만의 다른 안내'); warn = await pg.inner_text('#w-p-memo'); await pg.fill('#p-memo', '이 물질만의 다른 안내')
    ok('TC-A4-62 공통 비고와 같은 문구를 적으면 경고, 다른 문구는 경고 없음', '같음' in warn and common in warn and await pg.locator('#w-p-memo').count() == 0, warn)
    await pg.fill('#p-memo', common + '\n이 물질만의 다른 안내'); await pg.click('[data-sec=견적]'); await W(pg, 1300)
    await member(pg); await detail(pg, '108-88-3'); tp = await pg.eval_on_selector_all('.tons .price', 'e => e.map(x => x.innerText)'); a = await amts(pg)
    ok('TC-ORD-133 후발등록 톤수별 가격(운영비용 포함)이 금액 표의 협의체 참조권과 같음', tp[:3] == ['14,500,000원', '14,500,000원', '13,500,000원'] and a['REF'] + '원' in tp, [tp, a['REF']])
    await pg.check('input[name=reg][value=CHG]'); await W(pg, 300); await pg.check('input[name=from][value="0"]'); await pg.check('input[name=band][value="1"]'); await W(pg, 500); zero = await amts(pg)
    await pg.check('input[name=from][value="1"]'); await W(pg, 500); minus = await amts(pg); cmp = await pg.inner_text('#up-cmp'); total = await pg.inner_text('#brk tfoot'); num = lambda x: int(x.replace(',', '')) if x != '-' else 0
    ok('TC-ORD-134 톤수 상향의 차액 0원은 0, 마이너스는 그대로 보여 주고 합계에서 뺌', zero['REF'] == '0' and minus['REF'] == '-1,000,000' and '-1,000,000원' in cmp and f"{sum(num(x) for k, x in minus.items() if k != 'SUM'):,}원" in total, [zero, minus, total])
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 900); q = await pg.inner_text('.modal .qdoc')
    async with pg.expect_download(timeout=60000) as dl: await pg.locator('.modal footer button', has_text='PDF').click()
    d = await dl.value; pdf = open(await d.path(), 'rb').read(); title = b'\xfe\xff' + d.suggested_filename.encode('utf-16-be'); esc = title.replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')
    ok('TC-ORD-135 견적서에도 마이너스 차액, PDF 제목은 파일 이름', '-1,000,000' in q and esc in pdf, [d.suggested_filename, pdf[pdf.rfind(b'/Title'):][:60]])
    ok('톤수별 가격 페이지 오류 없음', not errs, errs[:3])
async def popups(b):
    c = await b.new_context(viewport={'width': 1300, 'height': 900}); await c.add_init_script("try{localStorage.setItem('loa.datamode','local')}catch(e){}"); await c.clock.set_fixed_time('2026-12-20T10:00:00')
    pg = await c.new_page(); pg.set_default_timeout(12000); T = "e => e.map(x => x.innerText.trim())"
    await pg.goto(U); await W(pg, 1200); a = await pg.eval_on_selector_all('#notice-layer .notice h2', T)
    await pg.reload(); await W(pg, 1200); r = await pg.eval_on_selector_all('#notice-layer .notice h2', T); await pg.locator('#notice-layer .notice .foot button:has-text("닫기")').first.click(); await pg.evaluate("document.querySelector('#home-auth a').click()")  # 하나는 닫고 나머지는 그대로 로그인하러 감
    await W(pg, 600); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 1200); await pg.goto(U); await W(pg, 1200); d = await pg.eval_on_selector_all('#notice-layer .notice h2', T)
    p2 = await c.new_page(); await p2.goto(U); await W(p2, 1200); f = await p2.eval_on_selector_all('#notice-layer .notice h2', T); ok('TC-ORD-78 본 팝업은 로그인 뒤 다시 안 뜸(새로고침은 그대로), 새 방문에는 다시 뜸', len(a) >= 1 and r == a and not set(a) & set(d) and set(a) <= set(f), (a, d, f)); await c.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); r = await asyncio.gather(buyer(b), staff(b), fixes(b), fixes2(b), popups(b), favorites(b), documents(b), tonnage_prices(b), return_exceptions=True); r += await asyncio.gather(midnight(b), return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x, Exception): ok('중간에 멈춤', False, repr(x)[:300])
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
if __name__ == '__main__': asyncio.run(main())  # 점검 도구(tests/tools)가 member·detail 을 불러 씀
