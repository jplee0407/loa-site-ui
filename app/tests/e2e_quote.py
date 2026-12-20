# 견적 금액 일치 확인: 가격 변경 확인 창(FR-17), 신청서 = 유효기간 안의 견적 금액·견적 없음/만료 안내(FR-24)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_quote.py
import asyncio, json, os, sys
from playwright.async_api import async_playwright
U = os.environ.get('APP_URL', 'http://localhost:4173/loa-site-ui/app/'); R = []
DATA = os.path.join(os.path.dirname(__file__), '..', '..', 'data')
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
def seed(t): return json.load(open(os.path.join(DATA, t + '.json'), encoding='utf-8'))
async def patch(pg, table, js):  # 다른 탭에서 관리자가 바꾼 것과 같음 (로컬 데이터)
    await pg.evaluate("([k, seed, js]) => { let t = JSON.parse(localStorage.getItem(k) || 'null') || seed; (new Function('t', js))(t); localStorage.setItem(k, JSON.stringify(t)); }", ['loadb:' + table, seed(table), js]); await W(pg, 3300)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 1000})
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")
        await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 1000)
        await pg.goto(U + 'search?q=7440-02-0'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)

        # 견적서 없이 신청서 작성 → 막힘, 화면에서 견적서 받기 (FR-24)
        await pg.goto(U + 'cart'); await W(pg, 1200); before = await pg.inner_text('#cart tbody tr >> nth=0')
        await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        qb = await pg.inner_text('#quote-basis')
        ok('TC-M6-06 견적서 없이 신청서: 안내·저장 막힘', '아직 받지 않았습니다' in qb and await pg.is_disabled('#save'), qb[:60])
        await pg.click('#get-quote'); await W(pg, 2200)
        ok('TC-M6-06 신청서 화면에서 견적서 받기', await pg.query_selector('.modal .qdoc') is not None); await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        qb = await pg.inner_text('#quote-basis'); ok('TC-M6-06 받은 뒤 금액 기준 견적번호 표시·저장 가능', 'Q-' in qb and '까지' in qb and not await pg.is_disabled('#save'), qb[:80])
        sum1 = await pg.inner_text('#agree tfoot')

        # 견적 뒤 관리자가 가격 변경 → 신청서는 견적 금액 유지
        await patch(pg, 'tb_product_price', "t.rows.find(r => r.product_id === 1 && r.item_cd === 'OP').price_amt = 10800000")  # 저장소에는 암호문이 있으므로 평문 값으로 덮어씀(평문도 읽힘)
        await pg.goto(U + ''); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        sum2 = await pg.inner_text('#agree tfoot'); ok('TC-M6-07 유효기간 안: 가격이 바뀌어도 견적 금액 유지', sum1 == sum2, (sum1.strip()[-30:], sum2.strip()[-30:]))
        await pg.check('input[name=ag-cu][value=O]'); await pg.click('#save'); await W(pg, 1200)
        app = json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_application')"))['rows'][-1]
        ok('TC-M6-07 저장된 신청서에 기준 견적번호', (app.get('quote_no') or '').startswith('Q-'), app.get('quote_no'))

        # 카트 화면을 연 뒤 관리자가 가격 변경 → 발급 직전 확인 창 (FR-17)
        await pg.goto(U + 'cart'); await W(pg, 1200); shown = await pg.inner_text('#cart tbody tr >> nth=0')
        await patch(pg, 'tb_product_price', "t.rows.find(r => r.product_id === 1 && r.item_cd === 'OP').price_amt = 11300000")
        await pg.click('[data-quote=all]'); await W(pg, 1500)
        pc = await pg.inner_text('#price-changed') if await pg.query_selector('#price-changed') else ''
        ok('TC-M5-15 화면 연 뒤 가격 변경: 발급 멈추고 이전 → 바뀐 금액 표시', '가격' in pc and '14,100,000' in pc and '14,600,000' in pc and await pg.query_selector('.modal .qdoc') is None, pc.replace('\n', ' ')[:160])
        await pg.click('#price-accept'); await W(pg, 2200)
        qd = await pg.inner_text('.modal .qdoc') if await pg.query_selector('.modal .qdoc') else ''
        ok('TC-M5-15 확인하면 바뀐 금액으로 발급, 목록 금액도 갱신', '14,600,000' in qd and '14,600,000' in await pg.inner_text('#cart tbody tr >> nth=0'))
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        await pg.click('[data-quote=all]'); await W(pg, 2000); ok('TC-M5-16 가격 변경 없으면 확인 창 없이 발급', await pg.query_selector('#price-changed') is None and await pg.query_selector('.modal .qdoc') is not None)
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)

        # 견적유효기간 지남 → 안내, 저장·PDF 막힘, 다시 받기 (FR-24)
        await patch(pg, 'tb_quote', "t.rows.forEach(q => { q.issue_dt = '2026-09-01T10:00:00'; })")
        await pg.goto(U + ''); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        qb = await pg.inner_text('#quote-basis'); ok('TC-M6-08 견적유효기간 지남: 안내·저장·미리보기 막힘', '지났습니다' in qb and await pg.is_disabled('#save') and await pg.is_disabled('#preview'), qb[:70])
        await pg.click('#get-quote'); await W(pg, 2200); await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        ok('TC-M6-08 다시 받으면 새 금액(합계 14,500,000)으로 작성 가능', not await pg.is_disabled('#save') and '14,500,000' in (await pg.inner_text('#agree')).replace('\n', ''))

        # 환율 안내 고정 문구 (외화 상품)
        await pg.goto(U + 'search?q=108-88-3'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2200)
        n = await pg.inner_text('.modal .qnotes'); ok('TC-M5-17 외화 상품: 환율 줄 다음에 세금계산서 발행일 환율 안내', n.find('※ 환율') < n.find('세금계산서 발행일의 환율') and '견적일 환율' not in n, n.replace('\n', ' / ')[-160:])
        q2 = await pg.inner_text('.modal .q2tab'); ok('TC-M5-20 통합 견적서 외화 표시(× 환율원 포함, 2줄)', '원 포함' in q2 and '× ' in q2 and '= ' not in q2, [x for x in q2.split('\n') if '포함' in x][:2])
        ok('TC-M5-19 견적서 환율 줄 = 저장된 환율의 고시일·값(FR-75)', '2026-12-18' in n and 'USD 1,350' in n and 'EUR 1,450' in n, n[n.find('※ 환율'):][:90])
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        # 물질별 견적서 단가 칸: 위에 원화, 아래 '€ … × 환율원 포함' (통합 견적서와 같은 모양)
        await pg.click('[data-quote=each]'); await W(pg, 600); await pg.locator('.qpick li:has-text("108-88-3") [data-one]').click(); await W(pg, 2200)
        fx1 = await pg.eval_on_selector_all('.modal .q1tab td:has(.fx)', 'e => e.map(t => t.innerText.split("\\n"))')
        ok('TC-M5-21 물질별 견적서 외화 단가: 위 원화, 아래 × 환율원 포함', fx1 and all(x[0].replace(',', '').strip().isdigit() and '× ' in x[-1] and x[-1].endswith('원 포함') for x in fx1), fx1[:2])
        await pg.goto(U + 'mypage'); await W(pg, 300)
        # 긴 물질명: 화면·견적서에서 한 줄 + …, 화면은 마우스를 올리면 전체 이름(title)
        LONG = 'Phenol 4,4-(1-methylethylidene)bis-, polymer with 2,2-[(1-methylethylidene)bis(4,1-phenyleneoxymethylene)]bis[oxirane] 반응생성물'
        await patch(pg, 'tb_product', "t.rows.forEach(r => { if (r.cas_no === '108-88-3') { r.name_ko = r.name_en = %r; } })" % LONG)
        await pg.goto(U + 'cart'); await W(pg, 1500)
        one = "e => e.map(x => [Math.round(x.getBoundingClientRect().height / (parseFloat(getComputedStyle(x).lineHeight) || 20)), x.title || x.getAttribute('title') || ''])"
        cl = await pg.eval_on_selector_all('#cart .nm1', one)
        await pg.click('[data-quote=each]'); await W(pg, 600); qp = await pg.eval_on_selector_all('.qpick .nm1', one)
        ok('TC-M5-22 긴 물질명: 견적 카트·견적서 고르기 창 한 줄 + 전체 이름(title)', cl and qp and all(n == 1 and t for n, t in cl + qp) and any(t == LONG for _, t in qp), [cl, qp])
        await pg.goto(U + 'mypage'); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1500); await pg.click('[data-quote=all]'); await W(pg, 2500)
        nm = await pg.eval_on_selector_all('.modal .q2tab td.qnm', "e => e.map(t => [t.innerText, t.scrollWidth <= t.clientWidth + 1, t.getBoundingClientRect().height < 40])")
        ok('TC-M5-22 긴 물질명: 통합 견적서 물질명 칸 한 줄 + …', any(x[0].endswith('…') for x in nm) and all(x[1] for x in nm), nm)
        ok('화면 오류 없음', not errs, errs[:3]); await b.close()
    print('결과: %d / %d 통과' % (sum(1 for _, x in R if x), len(R))); sys.exit(0 if all(x for _, x in R) else 1)
asyncio.run(main())
