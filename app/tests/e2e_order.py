# 후발등록·변경등록 (FR-83~87, 2026-12-23): 선택 조건별 금액, 견적서·신청서 문서, 가격 권한 (로컬 데이터 모드)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_order.py
import asyncio, collections, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, ROWS_JS
U = target(); R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=700): await pg.wait_for_timeout(ms)
async def page(b, errs):
    c = await b.new_context(viewport={'width': 1400, 'height': 1000})
    await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
    pg = await c.new_page(); pg.set_default_timeout(12000); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
async def out(pg): await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.last')")
async def member(pg):
    await pg.goto(U + 'login'); await W(pg, 500); await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 1000)
async def admin(pg, uid):
    await pg.goto(U + 'admin/login'); await W(pg, 400); await out(pg); await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#alogin input[autocomplete=username]', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 800)
    if await pg.query_selector('.tcode'):
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1000)
async def detail(pg, cas):
    await pg.goto(U + 'search?q=' + cas); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900)
async def amts(pg):  # {항목: 금액}, 해당 없는 항목은 화면에 줄이 없음(12-23) → '-'
    await W(pg, 450); d = collections.defaultdict(lambda: '-', await pg.eval_on_selector_all('.modal [data-item]', 'e => e.map(r => [r.dataset.item, r.cells[2].innerText.trim()])'))
    d['SUM'] = (await pg.inner_text('.order-lines tfoot th:last-child')).strip(); return d
async def close(pg): await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
async def buyer(b):
    errs = []; pg = await page(b, errs); await member(pg)
    # 톨루엔: OP 7,500,000 · T(EUR 5,800/6,900/14,200) · G 20/40/60만 · 유해성 130만 · 행정 200만, 환율 EUR 1,500
    await detail(pg, '108-88-3')
    a = await amts(pg); ok('TC-ORD-01 후발등록 1~10톤: 위해성 항목 -, 노출평가 선택 불가', a['REF'] == '16,400,000' and a['RISK'] == '-' and await pg.is_disabled('input[name=o-exp]'), a)
    await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]'); await pg.check('input[name=o-f26]'); await pg.fill('#uses', '3'); await pg.check('input[name=o-doc]')
    a = await amts(pg); ok('TC-ORD-02 용도 수는 노출평가·별지 26호에만 곱함', a['EXP'] == '9,000,000' and a['F26'] == '600,000' and a['DOC'] == '2,000,000' and a['RISK'] == '1,300,000', a)
    await pg.locator('input[name=cu]').nth(0).check(); a = await amts(pg); ok('TC-ORD-03 소비자 용도 있음: 용도당 추가금액', a['EXP'] == '12,000,000', a['EXP'])
    await pg.fill('#uses', '0'); await W(pg, 400); ok('TC-ORD-04 용도 수 0은 안내·담기 막힘', '용도 수' in await pg.inner_text('#order-err') and await pg.is_disabled('.modal [data-act=add]'))
    await pg.fill('#uses', '1'); await W(pg, 400); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await detail(pg, '108-88-3'); await pg.check('input[name=reg][value=CHG]'); await W(pg, 300)
    await pg.check('input[name=from][value="0"]'); await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]')
    a = await amts(pg); ok('TC-ORD-05 상향 1~10 → 10~100톤: T 차액, 유해성 파트 받음, 노출평가 신규 금액, 행정비용 -, 수입인지 변경 금액', a['REF'] == '1,650,000' and a['RISK'] == '1,300,000' and a['EXP'] == '3,000,000' and a['ADM'] == '-' and a['STAMP'] == '25,000', a)
    await pg.check('input[name=from][value="1"]'); await W(pg, 300)
    a = await amts(pg); ok('TC-ORD-06 상향 10~100 → 100~1,000톤: 유해성 -, 재작성 금액, 작은 구간은 못 고름', a['REF'] == '10,950,000' and a['RISK'] == '-' and a['EXP'] == '1,500,000' and await pg.is_disabled('input[name=band][value="1"]'), a)
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.click('[data-dup=add]'); await W(pg, 900)
    await detail(pg, '50-00-0'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=chg][value=ADD]'); await pg.check('input[name=band][value="1"]'); await pg.check('input[name=o-exp]')
    a = await amts(pg); ok('TC-ORD-07 용도 추가: 참조권 -, 용도 추가 금액', a['REF'] == '-' and a['RISK'] == '-' and a['EXP'] == '3,000,000', a); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    # 통합 견적서
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); q = await pg.inner_text('.modal .qdoc'); reg = await pg.eval_on_selector_all('.modal .q2tab tbody tr', 'e => e.map(r => r.cells[1].innerText.split("\\n")[0])')
    ok('TC-ORD-08 통합 견적서: 후발등록 먼저, 묶음 순서 1·2·3, 비고 소제목', reg == ['후발등록', '변경등록', '변경등록'] and q.find('1. 참조권') < q.find('2. 행정') < q.find('3. 컨설팅') and q.find('[후발등록]') < q.find('[변경등록]') < q.find('※ 적용 환율('), reg)
    ok('TC-ORD-09 구매자 문서에 비판매·α 표현 없음', '비판매' not in q and 'α' not in q); await close(pg)
    # 변경등록 신청서
    for cas, cls, cu in (('108-88-3', 'f-kcc', False), ('50-00-0', 'f-toc', True)):
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator(f'#cart tbody tr:has-text("{cas}"):has-text("변경등록") a.btn').click(); await W(pg, 1500)
        await pg.click('#save'); await W(pg, 1100); await pg.click('#preview'); await W(pg, 1300); d = pg.locator('.modal .a4doc'); t = await d.inner_text()
        ok(f'TC-ORD-10 변경등록 신청서 양식 {cls}, 소비자용도 O/X 줄은 티오이십일만', cls in await d.get_attribute('class') and ('소비자용도 유무' in t) == cu and '아닌 공동제출의무자' in t, await d.get_attribute('class'))
        if not cu: ok('TC-ORD-11 톤수 상향 계산식은 외화 그대로', '€ 7,300 = € 14,200' in t)
        await pg.locator('.modal footer .btn.ghost').click(); await pg.check('input[name=party][value=PARTY]'); await W(pg, 200); dis = await pg.is_disabled('#preview'); await pg.click('#save'); await W(pg, 1100); await pg.click('#preview'); await W(pg, 1300); t = await pg.inner_text('.modal .fbuyer')
        ok('TC-ORD-12 구매자 구분을 당사자로 바꾸면 다시 저장해야 하고 구매자 칸이 바뀜', dis and '아닌' not in t and '당사자' in t, t[:50].replace('\n', ' '))
    await pg.reload(); await W(pg, 1500); ok('TC-ORD-13 다시 열어도 구매자 구분·용도 유지', await pg.is_checked('input[name=party][value=PARTY]'))
    await pg.goto(U + 'cart'); await W(pg, 1200)
    await pg.click('[data-quote=all]'); await W(pg, 1800); ok('TC-ORD-14 새 견적서는 새 모양(v2)', await pg.locator('.modal .qdoc.v2').count() == 1); await close(pg)
    await pg.goto(U + 'mypage'); await W(pg, 1200); m = await pg.inner_text('#buy tbody'); ok('TC-ORD-15 구매 이력에 등록 구분·톤수·용도', '변경등록(톤수 상향)' in m and '10~100톤 → 100~1,000톤' in m and '소비자 없음' in m, m[:120].replace('\n', ' '))
    ok('구매자 화면 오류 없음', not errs, errs[:3])
async def staff(b):
    errs = []; pg = await page(b, errs); await admin(pg, 'kim')
    await pg.goto(U + 'admin/products/2'); await W(pg, 1500)
    lock = set(await pg.eval_on_selector_all('#prices input[data-item]:disabled', 'e => e.map(x => x.dataset.item)')); free = set(await pg.eval_on_selector_all('#prices input[data-item]:enabled', 'e => e.map(x => x.dataset.item)'))
    ok('TC-ORD-20 실무 담당자: 예외 항목만 열림', free == {'G0', 'G1', 'G2', 'G3', 'ETC', 'ADD', 'ADDC', 'REEXP', 'REEXPC', 'CU', 'F26'} and {'OP', 'T0', 'RISK', 'EXP'} <= lock and await pg.is_disabled('#p-carc'), sorted(free))
    await pg.fill('[data-item=G1]', '450000'); await pg.click('[data-sec=가격]'); await W(pg, 1500); await pg.reload(); await W(pg, 1500); ok('TC-ORD-21 실무 담당자가 정부생산자료 금액 저장', await pg.input_value('[data-item=G1]') == '450,000')
    await pg.fill('[data-item=CU]', '1200000'); await pg.click('[data-sec=가격]'); await W(pg, 1500); await pg.reload(); await W(pg, 1500); h = await pg.inner_text('#ph'); ok('TC-ORD-29 실무 담당자가 소비자 용도 추가금액 저장, 이력에 남음', await pg.input_value('[data-item=CU]') == '1,200,000' and '1,200,000' in h and '김담당' in h, h[-160:].replace('\n', ' '))
    await pg.fill('[data-item=CU]', '1000000'); await pg.click('[data-sec=가격]'); await W(pg, 1500)
    await pg.evaluate("document.querySelector('[data-item=OP]').disabled = false"); await pg.fill('[data-item=OP]', '1'); await pg.click('[data-sec=가격]'); await W(pg, 1200); await pg.reload(); await W(pg, 1500)
    ok('TC-ORD-22 잠긴 칸을 억지로 열어 저장해도 서비스가 막음', await pg.input_value('[data-item=OP]') == '7,500,000', await pg.input_value('[data-item=OP]'))
    await admin(pg, 'lead'); await pg.goto(U + 'admin/products/2'); await W(pg, 1500); ok('TC-ORD-23 유해성 파트 10톤 미만은 받지 않음 고정', '받지 않음' in await pg.inner_text('#risk-none'))
    await pg.check('#p-carc'); await pg.check('#p-simple'); await pg.click('[data-sec=가격]'); await W(pg, 1300); await pg.check('#p-note-same'); ok('TC-ORD-24 후발 내용 사용을 고르면 변경등록 비고 칸 잠김', await pg.is_disabled('#p-memo-chg')); await pg.click('[data-sec=견적]'); await W(pg, 1300)
    await pg.reload(); await W(pg, 1500); ok('TC-ORD-25 발암·간소화·비고 사용 저장', await pg.is_checked('#p-carc') and await pg.is_checked('#p-simple') and await pg.is_checked('#p-note-same'))
    # 신청서 미리보기: α 상자는 원본 문구 그대로, 환경공단 비고는 체크한 물질만 (FR-63, FR-67)
    ok('TC-ORD-30 환경공단 체크는 화산협 물질에도 보임(상품 구분)', await pg.locator('#c-prod #p-keco').is_visible())
    await pg.goto(U + 'admin/products/4'); await W(pg, 1500); ok('TC-ORD-31 α 안내 칸: 티오이십일 상자 이름', '티오이십일 · 비발암+발암' in await pg.inner_text('#i-alpha'), await pg.inner_text('#i-alpha'))
    await pg.fill('[data-item=EXPC]', '4200000'); await pg.click('#a-prev'); await W(pg, 1300); t = await pg.inner_text('.modal .a4doc'); await pg.locator('.modal footer .btn.ghost').click()
    await pg.check('#p-keco'); await pg.click('[data-sec=상품]'); await W(pg, 1300); await pg.reload(); await W(pg, 1500); kc = await pg.is_checked('#p-keco'); await pg.click('#a-prev'); await W(pg, 1300); t2 = await pg.inner_text('.modal .a4doc'); await pg.locator('.modal footer .btn.ghost').click()
    ok('TC-ORD-32 신청서 α 상자는 원본 문구 그대로(등록 가격을 바꿔도 같음)', 'α = 300만원' in t and 'α = 400만원' in t and '위해성에 관한 자료' in t, [x for x in t.split('\n') if 'α =' in x])
    ok('TC-ORD-33 환경공단 비고는 체크한 물질에만, 뒤 번호 밀림', kc and '한국환경공단' not in t and '3. ‘위해성' in t and '3. ‘시험자료 참조권’ 비용은 구매자가 한국환경공단' in t2 and '4. ‘위해성' in t2)
    await pg.select_option('#a-reg', 'ADD'); T = []
    for f in (pg.uncheck, pg.check):
        await f('#p-simple'); await pg.click('#a-prev'); await W(pg, 1300); T.append((await pg.inner_text('.modal .a4doc')).replace('\n', '')); await pg.locator('.modal footer .btn.ghost').click()
    ok('TC-ORD-34 티오이십일 변경등록: 간소화 물질만 소비자용도 조건 문구', '(10톤이상 필수)' in T[0] and '소비자용도 있을 경우' not in T[0] and '(소비자용도 있을 경우,10톤이상 필수)' in T[1])
    await member(pg); await detail(pg, '108-88-3'); await pg.check('input[name=band][value="1"]'); await W(pg, 400); a = await amts(pg); dis = await pg.is_disabled('input[name=o-exp]')
    await pg.locator('input[name=cu]').nth(0).check(); await W(pg, 400); await pg.fill('#uses', '3'); await pg.check('input[name=o-exp]'); c = await amts(pg)
    ok('TC-ORD-26 간소화 물질: 소비자 용도 없으면 위해성 -, 있으면 유해성 파트 + 신규 1개(발암) 금액+추가금액', a['RISK'] == '-' and dis and c['RISK'] == '1,300,000' and c['EXP'] == '4,500,000', [a, c]); await pg.check('input[name=o-doc]')
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote-one]'); await W(pg, 1800); await close(pg)
    await admin(pg, 'lead'); await pg.goto(U + 'admin/quotes'); await W(pg, 1200); rs = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS); ok('TC-ORD-27 견적발급 이력에 등록 구분·용도', any('후발등록' in x and '용도 3(소비자 있음)' in x for x in rs), rs[:1])
    await pg.goto(U + 'admin/quote-setting'); await W(pg, 1200); await pg.fill('#q-stc-MEDIUM', '30000'); await pg.fill('#q-notes-chg', '※ 변경공통-자동 {{별지26호 단가}}원'); await pg.click('#qform .btn.primary'); await W(pg, 1200)
    await member(pg); await detail(pg, '108-88-3'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=chg][value=ADD]'); await W(pg, 300); a = await amts(pg); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    if await pg.locator('[data-dup=add]').count(): await pg.click('[data-dup=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator('#cart tbody tr:has-text("변경등록") [data-quote-one]').click(); await W(pg, 1800); n = await pg.inner_text('.modal .qnotes')
    ok('TC-ORD-28 변경등록 수입인지·공통 비고(금액 자리)·물질별 비고(후발 내용 사용)', a['STAMP'] == '30,000' and '※ 변경공통-자동 200,000원' in n and '공동등록 비용을 기준' in n, [a['STAMP'], n[:150].replace('\n', ' ')]); await close(pg)
    ok('관리자 화면 오류 없음', not errs, errs[:3])
# v0.67 확인 뒤 수정 요청 (FR-14·43·46·50·82, 2026-12-23)
async def fixes(b):
    errs = []; pg = await page(b, errs); await member(pg)
    await detail(pg, '108-88-3'); h = (await pg.locator('#uses').bounding_box())['height']; n = await pg.locator('#brk tr[data-item]').count()
    ok('TC-ORD-40 용도 수 칸 높이, 금액 표는 해당 항목만', h <= 36 and n < 8 and '-' not in await pg.eval_on_selector_all('#brk tr[data-item]', 'e => e.map(r => r.cells[2].innerText.trim())'), (h, n))
    await pg.click('.modal [data-act=add]'); await W(pg, 900); await detail(pg, '50-00-0'); await pg.check('input[name=reg][value=CHG]'); await pg.check('input[name=band][value="1"]'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); t = await pg.eval_on_selector_all('#cart tbody tr', 'e => e.map(r => r.cells[2].innerText.trim())'); ok('TC-ORD-41 견적 카트는 최근에 담은 것이 위', t == ['50-00-0', '108-88-3'], t)
    await pg.click('[data-quote=all]'); await W(pg, 1800); q = await pg.eval_on_selector_all('.modal .q2tab tbody tr', 'e => e.map(r => r.innerText)'); ok('TC-ORD-42 통합 견적서 물질 순서는 담은 순서', '108-88-3' in q[0] and '50-00-0' in q[1]); await close(pg)
    await pg.locator('#cart tbody tr:has-text("50-00-0") [data-quote-one]').click(); await W(pg, 1800)
    v = await pg.evaluate("""() => { const d = document.querySelector('.modal .qdoc'), a = d.querySelector('.qsum .amt'), f = d.querySelector('tfoot th'), c = d.querySelector('.cbox').getBoundingClientRect(), t = d.querySelector('.q1tab').getBoundingClientRect(); return [getComputedStyle(a).whiteSpace, getComputedStyle(f).whiteSpace, t.top - c.bottom]; }""")
    ok("TC-ORD-43 개별 견적서: 'VAT 별도' 한 줄, 등록 조건 표 아래 간격", v[0] == 'nowrap' and v[1] == 'nowrap' and v[2] >= 8, v); await close(pg)
    await pg.locator('#cart tbody tr:has-text("50-00-0") a.btn').click(); await W(pg, 1500); await pg.click('#save'); await W(pg, 1100); await pg.click('#preview'); await W(pg, 1300); f = await pg.inner_text('.modal .fbuyer td.w')
    ok('TC-ORD-44 티오이십일 변경등록 구매자 칸은 원본처럼 <참조권 구매자>가 위', f.strip().startswith('<참조권 구매자>') and '아닌 공동제출의무자' in f, f)
    await admin(pg, 'kim'); await pg.goto(U + 'admin/products/2'); await W(pg, 1500)
    g = await pg.eval_on_selector_all('#prices [data-pg]', 'e => e.map(x => x.dataset.pg)'); hd = await pg.locator('#ph .phv-grp').count(); ok('TC-ORD-45 가격 등록·이력이 같은 묶음', g == ['base', 'risk', 'test', 'gov', 'exp', 'cu', 'doc'] and hd == 7, (g, hd))
    await pg.goto(U + 'admin/forms'); await W(pg, 1500); await pg.click('#fregs button >> nth=1'); await W(pg, 700); u1 = await pg.inner_text('#f-use'); await pg.click('#ftabs button >> nth=1'); await W(pg, 700); u2 = await pg.inner_text('#f-use')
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
    await pg.goto(U + 'login'); await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', pw); await pg.click('#login-form .btn.primary'); await W(pg, 1500); ok('TC-ORD-49 임시 비밀번호로 로그인', '로그아웃' in await pg.inner_text('body'))
    await send('lead'); ok('TC-ORD-50 이메일을 바꾼 지 24시간 안에는 본부장·팀장만 발행', no and await pg.locator('#me-temp-pw').count() == 1, no)
    ok('수정 요청 화면 오류 없음', not errs, errs[:3])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); r = await asyncio.gather(buyer(b), staff(b), fixes(b), return_exceptions=True); await b.close()
        for x in r:
            if isinstance(x, Exception): ok('중간에 멈춤', False, repr(x)[:300])
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
