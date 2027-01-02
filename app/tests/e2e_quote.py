# 견적 금액 일치 확인: 가격 변경 확인 창(FR-17), 신청서 = 유효기간 안의 견적 금액·견적 없음/만료 안내(FR-24)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_quote.py
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, expire_quotes, save_app, wait_js
U = target(); R = []  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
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
        await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await wait_js(pg, "sessionStorage.getItem('loa.session')"); await W(pg, 1000)
        await pg.goto(U + 'search?q=7440-02-0'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)

        # 견적서 없이 신청서 작성 → 막힘, 화면에서 견적서 받기 (FR-24)
        await pg.goto(U + 'cart'); await W(pg, 1200); cart_id = await pg.get_attribute('#cart tbody [data-quote-one]', 'data-quote-one')
        await pg.goto(U + 'application?cart=' + cart_id); await W(pg, 1500)  # 카트에서는 누를 수 없어 주소로 연다 (12-26)
        qb = await pg.inner_text('#quote-basis')
        ok('TC-M6-06 견적서 없이 신청서: 안내·저장 막힘', '아직 받지 않았습니다' in qb and await pg.is_disabled('#save'), qb[:60])
        await pg.click('#get-quote'); await W(pg, 2200)
        ok('TC-M6-06 신청서 화면에서 견적서 받기', await pg.query_selector('.modal .qdoc') is not None); await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        qb = await pg.inner_text('#quote-basis'); ok('TC-M6-06 받은 뒤 금액 기준 견적번호 표시·저장 가능', 'Q-' in qb and '까지' in qb and not await pg.is_disabled('#save'), qb[:80])
        async def quoted():  # 금액 기준 견적서의 견적금액
            await pg.click('#qb-no'); await pg.wait_for_selector('.modal .qdoc'); t = await pg.inner_text('.modal .qdoc'); await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300); return t
        sum1 = await quoted()

        # 견적 뒤 관리자가 가격 변경 → 신청서는 견적 금액 유지
        await patch(pg, 'tb_product_price', "t.rows.find(r => r.product_id === 1 && r.item_cd === 'OP').price_amt = 10800000")  # 저장소에는 암호문이 있으므로 평문 값으로 덮어씀(평문도 읽힘)
        await pg.goto(U + ''); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500)
        sum2 = await quoted(); ok('TC-M6-07 유효기간 안: 가격이 바뀌어도 견적 금액 유지', sum1 == sum2, (sum1.strip()[-30:], sum2.strip()[-30:]))
        await save_app(pg); await W(pg, 1200)
        app = json.loads(await pg.evaluate("localStorage.getItem('loadb:tb_application')"))['rows'][-1]
        ok('TC-M6-07 저장된 신청서에 기준 견적번호', (app.get('quote_no') or '').startswith('Q-'), app.get('quote_no'))

        # 카트 화면을 연 뒤 관리자가 가격 변경 → 발급 직전 확인 창 (FR-17)
        await pg.goto(U + 'cart'); await W(pg, 1200); shown = await pg.inner_text('#cart tbody tr >> nth=0')
        await patch(pg, 'tb_product_price', "t.rows.find(r => r.product_id === 1 && r.item_cd === 'OP').price_amt = 11300000")
        await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 1500)
        pc = await pg.inner_text('#price-changed') if await pg.query_selector('#price-changed') else ''
        ok('TC-M5-15 화면 연 뒤 가격 변경: 발급 멈추고 이전 → 바뀐 금액 표시', '바뀐 금액으로 견적서를 발급' in pc and '14,300,000' in pc and '14,800,000' in pc and await pg.query_selector('.modal .qdoc') is None, pc.replace('\n', ' ')[:160])
        await pg.click('#price-accept'); await W(pg, 2200)
        qd = await pg.inner_text('.modal .qdoc') if await pg.query_selector('.modal .qdoc') else ''
        ok('TC-M5-15 확인하면 바뀐 금액으로 발급, 목록 금액도 갱신', '14,800,000' in qd and '14,800,000' in await pg.inner_text('#cart tbody tr >> nth=0'))
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 2000); ok('TC-M5-16 가격 변경 없으면 확인 창 없이 발급', await pg.query_selector('#price-changed') is None and await pg.query_selector('.modal .qdoc') is not None)
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)

        # 견적유효기간 지남 → 안내, 저장·PDF 막힘, 다시 받기 (FR-24)
        await patch(pg, 'tb_quote', "t.rows.forEach(q => { q.issue_dt = '2026-09-01T10:00:00'; })")
        await pg.goto(U + ''); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1200); ok('TC-M5-35 견적유효기간이 지나면 카트는 [견적서 받기]로 돌아감 (FR-16)', await pg.locator('#cart tbody [data-quote-one]').count() == 1 and await pg.locator('#cart tbody a.btn').count() == 0)
        await pg.goto(U + 'application?app=' + str(app['app_id'])); await W(pg, 1500)
        qb = await pg.inner_text('#quote-basis'); ok('TC-M6-08 견적유효기간 지남: 안내·저장·미리보기 막힘', '지났습니다' in qb and await pg.is_disabled('#save') and await pg.is_disabled('#pdf'), qb[:70])
        await pg.click('#get-quote'); await W(pg, 2200); await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        ok('TC-M6-08 다시 받으면 새 금액(정부수입인지를 넣은 견적금액 14,800,000)으로 작성 가능', not await pg.is_disabled('#save') and '14,800,000' in (await quoted()).replace('\n', ''))

        # 환율 안내 고정 문구 (외화 상품)
        await pg.goto(U + 'search?q=108-88-3'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)
        await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2200)
        n = await pg.inner_text('.modal .qnotes'); ok('TC-M5-17 외화 상품: 적용 환율은 비고 맨 끝 한 줄, 세금계산서 발행일 재계산 문구 없음 (FR-85)', n.strip().split('\n')[-1].startswith('적용 환율(') and '세금계산서 발행일' not in n, n.replace('\n', ' / ')[-160:])
        ok('TC-M5-33 적용 환율 줄은 다른 비고와 같은 보통 굵기', await pg.eval_on_selector('.modal .qnotes .fxnote', 'e => getComputedStyle(e).fontWeight') == '400')
        q2 = await pg.inner_text('.modal .q2tab'); ok('TC-M5-20 통합 견적서는 원화만 (FR-85)', '원 포함' not in q2 and '€' not in q2 and '1. 참조권 비용' in q2, q2[:80])
        ok('TC-M5-19 견적서 환율 줄 = 출처와 적용 환율(FR-75·85)', '적용 환율(한국수출입은행): USD 1,400원, EUR 1,500원' in n, n[-90:])
        await pg.locator('.modal:has(.qdoc) footer .btn.ghost').click(); await W(pg, 300)
        # 물질별 견적서도 원화만, 8줄 고정 (FR-85)
        await expire_quotes(pg); await pg.goto(U + 'cart'); await W(pg, 1200); await pg.locator('#cart tbody tr:has-text("108-88-3") [data-quote-one]').click(); await W(pg, 2200)
        q1 = await pg.inner_text('.modal .q1tab'); n1 = await pg.locator('.modal .q1tab td.ind').count()
        ok('TC-M5-21 물질별 견적서: 원화만, 항목 9줄(없으면 -, 소비자 용도 추가금액은 따로), 항목 번호', '€' not in q1 and n1 == 9 and await pg.locator('.modal .q1tab .lno').all_inner_texts() == ['1.1', '1.2', '1.3', '1.4', '2.1', '3.1', '3.2', '3.3', '3.4'], n1)
        await pg.goto(U + 'mypage'); await W(pg, 300)
        # 긴 물질명: 화면·견적서에서 한 줄 + …, 화면은 마우스를 올리면 전체 이름(title)
        LONG = 'Phenol 4,4-(1-methylethylidene)bis-, polymer with 2,2-[(1-methylethylidene)bis(4,1-phenyleneoxymethylene)]bis[oxirane] 반응생성물'
        await patch(pg, 'tb_product', "t.rows.forEach(r => { if (r.cas_no === '108-88-3') { r.name_ko = r.name_en = %r; } })" % LONG)
        await pg.goto(U + 'cart'); await W(pg, 1500)
        one = "e => e.map(x => [Math.round(x.getBoundingClientRect().height / (parseFloat(getComputedStyle(x).lineHeight) || 20)), x.title || x.getAttribute('title') || ''])"
        cl = await pg.eval_on_selector_all('#cart .nm1', one)
        ok('TC-M5-22 긴 물질명: 견적 카트 한 줄 + 전체 이름(title)', cl and all(n == 1 and t for n, t in cl) and any(t == LONG for _, t in cl), cl)
        await pg.goto(U + 'mypage'); await W(pg, 300); await pg.goto(U + 'cart'); await W(pg, 1500); await pg.check('#chk-all'); await pg.click('[data-quote=all]'); await W(pg, 2500)
        nm = await pg.eval_on_selector_all('.modal .q2tab tbody td:first-child b', "e => e.map(t => t.parentElement).map(t => [t.innerText.split('\\n')[0], t.scrollWidth <= t.clientWidth + 1, t.getBoundingClientRect().height < 90])")
        ok('TC-M5-22 긴 물질명: 통합 견적서 물질명 칸 한 줄 + …', any(x[0].endswith('…') for x in nm) and all(x[1] for x in nm), nm)
        ok('화면 오류 없음', not errs, errs[:3]); await b.close()
    print('결과: %d / %d 통과' % (sum(1 for _, x in R if x), len(R))); sys.exit(0 if all(x for _, x in R) else 1)
asyncio.run(main())
