# 현업 회의 반영 1단계 (2026-12-23): 문의(FR-19·20)·1,000톤 이상 별도 문의(FR-16)·적용 환율과 더하는 금액(FR-75) (로컬 데이터 모드)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_inquiry.py   (SHOT_DIR 를 주면 화면 사진 저장)
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, expire_quotes, ROWS_JS, HEADS_JS
U = target(); R = []; SHOT = os.environ.get('SHOT_DIR')
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=700): await pg.wait_for_timeout(ms)
async def shot(pg, nm):
    if SHOT: await pg.screenshot(path=os.path.join(SHOT, nm + '.png'))
async def out(pg): await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
async def member(pg):
    await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 1000)
async def admin(pg, uid):
    await out(pg); await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 800)
    if await pg.query_selector('.tcode'):
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1000)
async def detail(pg, cas):
    await pg.goto(U + 'search?q=' + cas); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900)
async def tbl(pg, t): return json.loads(await pg.evaluate("k => localStorage.getItem(k) || '{\"rows\":[]}'", 'loadb:' + t))['rows']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 1000})
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")
        await member(pg)
        # ── 1,000톤 이상: 상세
        await detail(pg, '7440-02-0'); t = await pg.inner_text('.tons')
        ok('TC-INQ-01 상세: 1,000톤 이상은 금액 대신 별도 문의', '별도 문의' in t.split('1,000톤 이상')[-1] and '원' not in t.split('1,000톤 이상')[-1], t.replace('\n', ' '))
        ok('TC-INQ-02 가격 없는 구간: 고르는 칸 대신 그 줄에 [구매 문의], 화면 아래에는 [구매 문의] 없음', await pg.locator('#tons input[value="3"]').count() == 0 and await pg.locator('#tons [data-act=ask][data-band="3"]').count() == 1 and await pg.locator('.modal footer [data-act=ask]').count() == 0); await shot(pg, '1-detail-bulk')
        await detail(pg, '108-88-3'); ok('TC-INQ-19 모든 구간에 가격이 있으면 [구매 문의] 없음', await pg.locator('.modal [data-act=ask]').count() == 0)
        for _ in range(2):
            await detail(pg, '7440-02-0'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
            if await pg.locator('[data-dup=add]').count(): await pg.click('[data-dup=add]'); await W(pg, 900)
        # 예전에 담아 둔 1,000톤 이상 품목
        await pg.evaluate("() => { const k = 'loadb:tb_cart_item', t = JSON.parse(localStorage.getItem(k)); t.rows[0].band_no = 3; localStorage.setItem(k, JSON.stringify(t)); }"); await W(pg, 3300)
        # ── 1,000톤 이상: 카트
        await pg.goto(U + 'cart'); await W(pg, 1200); await shot(pg, '2-cart')
        big = pg.locator('#cart tbody tr:has-text("1,000톤 이상")'); bt = await big.inner_text()
        ok('TC-INQ-03 카트 줄: 별도 문의·[구매 문의], 견적서·신청서 버튼과 선택 칸 없음', '별도 문의' in bt and '원' not in bt and await big.locator('[data-ask]').count() == 1 and await big.locator('[data-quote-one], a.btn, .chk').count() == 0, bt.replace('\t', ' | ').replace('\n', ' '))
        ok('TC-INQ-04 전체 선택은 견적 가능한 줄만', await pg.is_checked('#chk-all') and await pg.locator('#cart tbody .chk:checked').count() == 1)
        await pg.click('[data-quote=all]'); await W(pg, 1800); q = await pg.inner_text('.modal .qdoc')
        ok('TC-INQ-05 통합 견적서에 1,000톤 이상 줄은 빠짐', '1~10톤' in q and '1,000톤 이상' not in q.split('[비고]')[0]); await pg.locator('.modal footer .btn.ghost').click(); await W(pg, 300)
        await big.locator('[data-ask]').click(); await W(pg, 400)
        ok('TC-INQ-06 카트에서 문의: 톤수가 정해져 있고 고르는 칸·문의 구분 없음', '문의 구분' not in await pg.inner_text('#inq-form') and await pg.inner_text('#inq-band') == '1,000톤 이상' and await pg.locator('#inq-form input, #inq-form select').count() == 0); await pg.locator('.modal footer .btn.ghost').click()
        # ── 톤수 상향에서 1,000톤 이상 문의: 기존 톤수가 함께 감
        await detail(pg, '7440-02-0'); await pg.check('input[name=reg][value=CHG]'); await W(pg, 500); await pg.check('input[name=from][value="1"]'); await W(pg, 500); await pg.click('#tons [data-act=ask]'); await W(pg, 300); ft = await pg.inner_text('#inq-info')
        ok('TC-INQ-07 톤수 상향에서 문의: 등록 구분·기존 톤수 표시', '변경등록(톤수 상향)' in ft and '10~100톤 → 1,000톤 이상' in ft, ft.replace('\n', ' ')); await shot(pg, '3-inquiry-up')
        await pg.click('[data-act=ask-send]'); await W(pg, 1000); ok('TC-INQ-10 내용 없이도 접수', '접수되었습니다' in await pg.inner_text('.modal')); await pg.click('.modal footer .btn'); await W(pg, 300)
        # ── 기존 등록 톤수에 가격이 없으면 아래 한 줄에서 문의(12-29)
        await detail(pg, '50-00-0'); await pg.check('input[name=reg][value=CHG]'); await W(pg, 500); n = await pg.locator('#tons-from input[value="2"]:not(:disabled)').count(); await shot(pg, '3b-from-ask'); await pg.click('[data-act=ask-from]'); await W(pg, 300); ft = await pg.inner_text('#inq-band')
        ok('TC-INQ-21 기존 톤수에 가격이 없으면 그 구간은 고를 수 없고 [담당자에게 문의]', n == 0 and ft == '100~1,000톤 → 1,000톤 이상', ft)
        # ── 1,000톤 미만인데 가격이 없는 구간
        await detail(pg, '50-00-0'); await pg.click('#tons [data-act=ask][data-band="2"]'); await W(pg, 300)
        ok('TC-INQ-11 1,000톤 미만 가격 없는 구간',  await pg.inner_text('#inq-band') == '100~1,000톤')
        await pg.fill('#inq-content', '용도 추가 문의입니다.\n<b>굵게</b>'); await pg.click('[data-act=ask-send]'); await W(pg, 1000); await pg.click('.modal footer .btn'); await W(pg, 300)
        # ── 저장·메일
        I = await tbl(pg, 'tb_inquiry'); u, e = I[-2], I[-1]
        ok('TC-INQ-13 서버 저장: 톤수·기존 톤수, 내용은 암호화', u['from_band_no'] == 1 and u['band_no'] == 3 and e['from_band_no'] is None and str(e['content']).startswith('enc:'), [u['from_band_no'], str(e['content'])[:10]])
        await pg.goto(U + 'myinquiries'); await W(pg, 1200); mt = await pg.inner_text('#inq tbody')
        ok('TC-INQ-14 회원 문의 목록: 메일 제목에 톤수 구간', '판매문의(10~100톤 → 1,000톤 이상) –' in mt and '판매문의(100~1,000톤) –' in mt, mt[:160].replace('\n', ' ')); await shot(pg, '5-myinquiries')
        await pg.click('#inq tbody tr:has-text("50-00-0") [data-inq]'); await W(pg, 900); mv = await pg.inner_text('#inq-mail')
        ok('TC-INQ-15 메일 본문에 톤수·입력 내용(태그는 글자 그대로)', '톤수: 100~1,000톤' in mv and '용도 추가 문의입니다.' in mv and '<b>굵게</b>' in mv and '/admin' not in mv); await pg.click('.modal footer .btn'); await W(pg, 300)
        await pg.click('#inq tbody tr:has-text("7440-02-0") [data-inq]'); await W(pg, 900); mv = await pg.inner_text('#inq-mail')
        ok('TC-INQ-16 톤수 상향 문의 메일: 등록 구분, 기존·올릴 톤수', '등록 구분: 변경등록(톤수 상향)' in mv and '기존 등록 톤수: 10~100톤' in mv and '올릴 등록 톤수: 1,000톤 이상' in mv, mv[-260:].replace('\n', ' ')); await shot(pg, '6-mail')
        # ── 문의 창을 연 사이 관리자가 가격을 넣으면 문의 대신 견적으로 안내 (가격은 바로 아래 구간 값을 복사)
        await detail(pg, '50-00-0'); await pg.click('#tons [data-act=ask][data-band="2"]'); await W(pg, 300)
        await pg.evaluate("""async seed => { const k = 'loadb:tb_product_price', t = JSON.parse(localStorage.getItem(k) || 'null') || seed, f = c => t.rows.find(r => r.product_id === 4 && r.item_cd === c), a = f('T1'); let b = f('T2'); if (!b) t.rows.push(b = { ...a, item_cd: 'T2' }); b.price_amt = a.price_amt; b.currency_cd = a.currency_cd; localStorage.setItem(k, JSON.stringify(t)); }""", json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/tb_product_price.json'), encoding='utf-8'))); await W(pg, 3300)
        await pg.click('[data-act=ask-send]'); await W(pg, 900); m = await pg.inner_text('#inq-msg') if await pg.locator('#inq-msg').count() else ''; ok('TC-INQ-20 그 사이 가격이 등록되면 문의 대신 카트로 안내', '금액이 등록되어' in m, m)
        # ── 관리자
        await admin(pg, 'kim'); await pg.goto(U + 'admin/inquiries'); await W(pg, 1200); hd = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS); rs = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS); await shot(pg, '7-admin-inquiries')
        ok('TC-INQ-17 관리자 문의 이력: 톤수·문의 내용 칸, 문의 구분 칸 없음', '문의 구분' not in hd and '문의 내용' in hd and any('기존 10~100톤' in r for r in rs) and any('용도 추가 문의입니다.' in r for r in rs), hd)
        await pg.goto(U + 'admin/fx'); await W(pg, 1000); ft = (await pg.inner_text('#fx-table')).replace('\n', ' ')
        ok('TC-FXM-09 예전에 매매기준율로 입력한 환율: 그 값으로 계산하고 안내', '매매기준율로 계산합니다' in await pg.inner_text('#fx-cur')); ok('TC-FXM-01 은행 환율·적용 환율 구분(기본 50원)', all(x in ft for x in ('1,350원', '1,400원', '1,450원', '1,500원')), ft); await shot(pg, '8-admin-fx')
        cur = await pg.inner_text('#fx-cur'); ok('TC-FXM-08 업데이트 시간 안내, 테스트 사이트에는 가져오기 버튼 없음', '영업일 오전 11시 전후' in cur and '기대 고시일' not in cur and not await pg.locator('#fx-fetch').count(), cur)
        await pg.fill('#fx-mg', '600'); ok('TC-FXM-02 범위 밖(600원)은 저장 안 됨', not await pg.eval_on_selector('#fx-mg', 'e => e.checkValidity()'))
        await pg.fill('#fx-mg', '70'); await pg.fill('#fx-mg-memo', '시험 변경'); await pg.click('#fx-mg-save'); await W(pg, 1500); h = await pg.inner_text('#fx-mg-hist tbody tr >> nth=0'); ap = await pg.inner_text('#fx-usd-ap')
        ok('TC-FXM-03 70원으로 변경 → 적용 환율·맨 위 표시·이력(변경자)', '1,420' in ap and 'USD 1,420' in await pg.inner_text('#fx-chip') and '70원' in h and '김담당' in h and '시험 변경' in h, h.replace('\t', ' | '))
        await pg.fill('#fx-in-usd', '1494.18'); await pg.fill('#fx-in-eur', '1450'); await pg.fill('#fx-in-src', '하나은행'); await pg.click('#fx-save'); await W(pg, 1500)
        ok('TC-FXM-04 직접 입력은 살 때 환율, 1의 자리 올림: 1,494.18 → 1,495 + 70', '1,565' in await pg.inner_text('#fx-usd-ap') and '1,494.18' in await pg.inner_text('#fx-usd-tts') and await pg.inner_text('#fx-usd') == '-' and not await pg.locator('#fx-old').count(), await pg.inner_text('#fx-usd-ap'))
        ok('TC-FXM-06 직접 입력은 은행명이 필수(저장 뒤 빈칸)', await pg.input_value('#fx-in-src') == '' and not await pg.eval_on_selector('#fx-in-src', 'e => e.checkValidity()'))
        b0 = await pg.input_value('#fx-bk'); await pg.fill('#fx-bk', '신한은행'); await pg.fill('#fx-bk-memo', '연동 변경'); await pg.click('#fx-bk-save'); await W(pg, 1500); h = await pg.inner_text('#fx-bk-hist tbody tr >> nth=0')
        ok('TC-FXM-07 API 연동 은행명 변경: 이력(변경자), 이미 저장된 환율의 은행명은 그대로', b0 == '한국수출입은행' and all(x in h for x in ('신한은행', '김담당', '연동 변경')) and await pg.inner_text('#fx-src') == '하나은행', h.replace('\t', ' | '))
        # ── 견적서에 적용 환율
        await member(pg); await expire_quotes(pg); await detail(pg, '108-88-3'); await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.goto(U + 'cart'); await W(pg, 1200)
        await pg.locator('#cart tbody tr:has-text("108-88-3") [data-quote-one]').click(); await W(pg, 1800); n = await pg.inner_text('.modal .qnotes'); body = await pg.inner_text('.modal .qdoc'); await shot(pg, '9-quote')
        ok('TC-FXM-05 견적서: 입력한 출처와 적용 환율 한 줄, 금액 계산은 적용 환율', '적용 환율(하나은행): USD 1,565원, EUR 1,520원' in n and '16,516,000' in body, [n[-60:], [x for x in body.split('\n') if '협의체 참조권 (' in x]])
        ok('화면 오류 없음', not errs, errs[:3]); await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
