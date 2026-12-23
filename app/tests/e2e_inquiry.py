# 현업 회의 반영 1단계 (2026-12-23): 문의 구분(FR-19·20)·1,000톤 이상 별도 문의(FR-16)·적용 환율과 더하는 금액(FR-75) (로컬 데이터 모드)
# 실행: npx vite preview --port 4173 를 띄운 뒤  python tests/e2e_inquiry.py   (SHOT_DIR 를 주면 화면 사진 저장)
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, ROWS_JS, HEADS_JS
U = target(); R = []; SHOT = os.environ.get('SHOT_DIR')
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=700): await pg.wait_for_timeout(ms)
async def shot(pg, nm):
    if SHOT: await pg.screenshot(path=os.path.join(SHOT, nm + '.png'))
async def out(pg): await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.last')")
async def member(pg):
    await out(pg); await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 1000)
async def admin(pg, uid):
    await out(pg); await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#alogin input[autocomplete=username]', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 800)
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
        await pg.check('.tons input[value="3"]'); await W(pg, 400)
        ok('TC-INQ-02 고르면 금액표 없음·안내', await pg.locator('#brk').count() == 0 and await pg.locator('#bulk-note').count() == 1); await shot(pg, '1-detail-bulk')
        
        ok('TC-INQ-19 가격 없는 1,000톤 이상은 카트에 담을 수 없음', await pg.is_disabled('.modal [data-act=add]'))
        for _ in range(2):
            await detail(pg, '7440-02-0'); await pg.click('.modal [data-act=add]'); await W(pg, 900)
            if await pg.locator('[data-dup=add]').count(): await pg.click('[data-dup=add]'); await W(pg, 900)
        # 예전에 담아 둔 1,000톤 이상 품목
        await pg.evaluate("() => { const k = 'loadb:tb_cart_item', t = JSON.parse(localStorage.getItem(k)); t.rows[0].band_no = 3; localStorage.setItem(k, JSON.stringify(t)); }"); await W(pg, 3300)
        # ── 1,000톤 이상: 카트
        await pg.goto(U + 'cart'); await W(pg, 1200); await shot(pg, '2-cart')
        big = pg.locator('#cart tbody tr:has-text("1,000톤 이상")'); bt = await big.inner_text()
        ok('TC-INQ-03 카트 줄: 별도 문의·[문의하기], 견적서·신청서 버튼과 선택 칸 없음', '별도 문의' in bt and '원' not in bt and await big.locator('[data-ask]').count() == 1 and await big.locator('[data-quote-one], a.btn, .chk').count() == 0, bt.replace('\t', ' | ').replace('\n', ' '))
        ok('TC-INQ-04 전체 선택은 견적 가능한 줄만', await pg.is_checked('#chk-all') and await pg.locator('#cart tbody .chk:checked').count() == 1)
        await pg.click('[data-quote=all]'); await W(pg, 1800); q = await pg.inner_text('.modal .qdoc')
        ok('TC-INQ-05 통합 견적서에 1,000톤 이상 줄은 빠짐', '1~10톤' in q and '1,000톤 이상' not in q); await pg.locator('.modal footer .btn.ghost').click(); await W(pg, 300)
        await big.locator('[data-ask]').click(); await W(pg, 400)
        ok('TC-INQ-06 카트에서 문의: 1,000톤 이상이 미리 선택', await pg.is_checked('input[name=inq-kind][value=BULK]') and await pg.is_disabled('#inq-band') and await pg.locator('input[name=inq-kind][value=SALE]').count() == 0)
        # ── 등록톤수 상향
        await pg.check('input[name=inq-kind][value=UPGRADE]'); await W(pg, 200); ft = await pg.inner_text('#inq-form')
        ok('TC-INQ-07 등록톤수 상향 설명문', '변경등록에 대해 상담이 필요한 경우' in ft, ft[:120].replace('\n', ' '))
        await pg.click('[data-act=ask-send]'); await W(pg, 200); ok('TC-INQ-08 상향: 기존 톤수 필수', '기존 등록 톤수' in await pg.inner_text('#inq-msg'))
        await pg.select_option('#inq-band', label='100~1,000톤'); await W(pg, 150); opts = await pg.eval_on_selector_all('#inq-from option', 'e => e.map(o => o.text)')
        ok('TC-INQ-09 상향: 기존 톤수는 올릴 톤수보다 작은 구간만', opts[1:] == ['1~10톤', '10~100톤'], opts)
        await pg.select_option('#inq-from', label='1~10톤'); await pg.fill('#inq-buyfrom', '다른컨설팅(주)'); ok('TC-INQ-18 입력을 고치면 안내 문구가 사라짐', await pg.locator('#inq-msg').count() == 0); await shot(pg, '3-inquiry-upgrade'); await pg.click('[data-act=ask-send]'); await W(pg, 1000)
        ok('TC-INQ-10 상향 문의 접수', '접수되었습니다' in await pg.inner_text('.modal') and '등록톤수 상향' in await pg.inner_text('.modal')); await pg.click('.modal footer .btn'); await W(pg, 300)
        # ── 기타 (판매물질 상세)
        await detail(pg, '108-88-3'); await pg.click('.modal [data-act=ask]'); await W(pg, 300)
        ok('TC-INQ-11 판매물질 상세에서 문의: 기타가 미리 선택', await pg.is_checked('input[name=inq-kind][value=ETC]'))
        await pg.click('[data-act=ask-send]'); await W(pg, 200); ok('TC-INQ-12 기타: 내용 필수', '문의 내용' in await pg.inner_text('#inq-msg')); await shot(pg, '4-inquiry-etc')
        await pg.fill('#inq-content', '용도 추가 문의입니다.\n<b>굵게</b>'); await pg.click('[data-act=ask-send]'); await W(pg, 1000); await pg.click('.modal footer .btn'); await W(pg, 300)
        # ── 저장·메일
        I = await tbl(pg, 'tb_inquiry'); u, e = I[0], I[1]
        ok('TC-INQ-13 서버 저장: 구분·기존 톤수·구매한 회사, 내용은 암호화', u['kind_cd'] == 'UPGRADE' and u['from_band_no'] == 0 and u['band_no'] == 2 and u['buy_from_nm'] == '다른컨설팅(주)' and e['kind_cd'] == 'ETC' and str(e['content']).startswith('enc:'), [u['kind_cd'], e['kind_cd'], str(e['content'])[:10]])
        await pg.goto(U + 'myinquiries'); await W(pg, 1200); mt = await pg.inner_text('#inq tbody')
        ok('TC-INQ-14 회원 문의 목록: 구분·메일 제목', '등록톤수 상향 문의 –' in mt and '기타 문의 –' in mt, mt[:160].replace('\n', ' ')); await shot(pg, '5-myinquiries')
        await pg.click('#inq tbody tr:has-text("기타") [data-inq]'); await W(pg, 900); mv = await pg.inner_text('#inq-mail')
        ok('TC-INQ-15 메일 본문에 구분·입력 내용(태그는 글자 그대로)', '문의 구분 : 기타' in mv and '용도 추가 문의입니다.' in mv and '<b>굵게</b>' in mv and '/admin' not in mv); await pg.click('.modal footer .btn'); await W(pg, 300)
        await pg.click('#inq tbody tr:has-text("상향") [data-inq]'); await W(pg, 900); mv = await pg.inner_text('#inq-mail')
        ok('TC-INQ-16 상향 메일: 기존·올릴 톤수, 구매한 회사', '기존 등록 톤수 : 1~10톤' in mv and '올릴 등록 톤수 : 100~1,000톤' in mv and '다른컨설팅(주)' in mv, mv[-260:].replace('\n', ' ')); await shot(pg, '6-mail')
        # ── 관리자
        await admin(pg, 'kim'); await pg.goto(U + 'admin/inquiries'); await W(pg, 1200); hd = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS); rs = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS); await shot(pg, '7-admin-inquiries')
        ok('TC-INQ-17 관리자 문의 이력: 문의 구분·문의 내용 칸', '문의 구분' in hd and '문의 내용' in hd and any('등록톤수 상향' in r and '구매한 회사 다른컨설팅(주)' in r for r in rs) and any('용도 추가 문의입니다.' in r for r in rs), hd)
        await pg.goto(U + 'admin/fx'); await W(pg, 1000); ft = (await pg.inner_text('#fx-table')).replace('\n', ' ')
        ok('TC-FXM-01 실제 환율·적용 환율 구분(기본 50원)', all(x in ft for x in ('1,350원', '1,400원', '1,450원', '1,500원')), ft); await shot(pg, '8-admin-fx')
        await pg.fill('#fx-mg', '600'); ok('TC-FXM-02 범위 밖(600원)은 저장 안 됨', not await pg.eval_on_selector('#fx-mg', 'e => e.checkValidity()'))
        await pg.fill('#fx-mg', '70'); await pg.fill('#fx-mg-memo', '시험 변경'); await pg.click('#fx-mg-save'); await W(pg, 1500); h = await pg.inner_text('#fx-mg-hist tbody tr >> nth=0'); ap = await pg.inner_text('#fx-usd-ap')
        ok('TC-FXM-03 70원으로 변경 → 적용 환율·맨 위 표시·이력(변경자)', '1,420' in ap and 'USD 1,420' in await pg.inner_text('#fx-chip') and '70원' in h and '김담당' in h and '시험 변경' in h, h.replace('\t', ' | '))
        await pg.fill('#fx-in-usd', '1494.18'); await pg.fill('#fx-in-src', '하나은행'); await pg.click('#fx-save'); await W(pg, 1500)
        ok('TC-FXM-04 1의 자리 올림: 1,494.18 → 1,495 + 70', '1,565' in await pg.inner_text('#fx-usd-ap') and '1,494.18' in await pg.inner_text('#fx-usd'), await pg.inner_text('#fx-usd-ap'))
        ok('TC-FXM-06 직접 입력은 은행명이 필수(저장 뒤 빈칸)', await pg.input_value('#fx-in-src') == '' and not await pg.eval_on_selector('#fx-in-src', 'e => e.checkValidity()'))
        b0 = await pg.input_value('#fx-bk'); await pg.fill('#fx-bk', '신한은행'); await pg.fill('#fx-bk-memo', '연동 변경'); await pg.click('#fx-bk-save'); await W(pg, 1500); h = await pg.inner_text('#fx-bk-hist tbody tr >> nth=0')
        ok('TC-FXM-07 API 연동 은행명 변경: 이력(변경자), 이미 저장된 환율의 은행명은 그대로', b0 == '한국수출입은행' and all(x in h for x in ('신한은행', '김담당', '연동 변경')) and await pg.inner_text('#fx-src') == '하나은행', h.replace('\t', ' | '))
        # ── 견적서에 적용 환율
        await member(pg); await detail(pg, '108-88-3'); await pg.click('.modal [data-act=add]'); await W(pg, 900); await pg.goto(U + 'cart'); await W(pg, 1200)
        await pg.locator('#cart tbody tr:has-text("108-88-3") [data-quote-one]').click(); await W(pg, 1800); n = await pg.inner_text('.modal .qnotes'); body = await pg.inner_text('.modal .qdoc'); await shot(pg, '9-quote')
        ok('TC-FXM-05 견적서: 입력한 출처와 적용 환율 한 줄, 금액 계산은 적용 환율', '적용 환율(하나은행): USD 1,565원, EUR 1,520원' in n and '16,516,000' in body, [n[-60:], [x for x in body.split('\n') if '협의체 참조권 (' in x]])
        ok('화면 오류 없음', not errs, errs[:3]); await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
