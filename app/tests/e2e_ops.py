# 운영 기능 (2026-12-21 4차): 서비스 중지 안내(FR-80)·실무 담당자 변경 메일(원래·새 담당자)·상품 일괄 등록 양식(작성 가이드 접기)·메일 칸 순서·상품 엑셀 버튼 (로컬 데이터 모드)
import asyncio, json, re, sys, io, os, tempfile, datetime, openpyxl, zipfile
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target, ROW_JS, ROWS_JS, HEADS_JS, save_app, pdf_down, run_parts
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
async def admin_login(pg, uid):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'admin/login'); await W(pg, 500)
    await pg.fill('#aid', uid); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 700)
    code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1200)
async def member_login(pg):
    await pg.evaluate("sessionStorage.removeItem('loa.session'); sessionStorage.removeItem('loa.session.admin')")
    await pg.goto(U + 'login'); await W(pg, 500); await pg.fill('#uid', 'hong01'); await pg.fill('#pw', 'test1234!'); await pg.click('#login-form .btn.primary'); await W(pg, 900)
def dt(minutes): return (datetime.datetime.now() + datetime.timedelta(minutes=minutes)).strftime('%Y-%m-%dT%H:%M')


async def service_stop(c, pg):
    # ── 1. 서비스 중지 안내 (공지사항 > 서비스 중지 안내 탭)
    await admin_login(pg, 'kim'); await pg.goto(U + 'admin/notices?tab=svc'); await W(pg, 1200)
    ok('TC-A7-S1 실무 담당자는 서비스 중지 안내를 볼 수만 있음(저장 잠김)', await pg.is_disabled('#svc-save') and '본부장/팀장만' in await pg.inner_text('.svc-adm'))
    await admin_login(pg, 'lead'); await pg.goto(U + 'admin/notices'); await W(pg, 1000); await pg.click('#tab-svc'); await W(pg, 800)
    st0 = await pg.inner_text('#svc-state')
    await pg.select_option('#svc-kind', 'URGENT'); await pg.click('#svc-preset'); await W(pg, 200)
    pv = await pg.inner_text('.svc-pv'); ok('TC-A7-S2 구분별 기본 문구·미리보기', st0 == '사용 안 함' and '긴급 점검 안내' in pv and await pg.input_value('#svc-title') == '긴급 점검 안내', st0)
    await pg.check('#svc-on'); await pg.fill('#svc-s', ''); await pg.click('#svc-save'); await W(pg, 800)
    ok('TC-A7-S3 사용인데 시작 시각이 없으면 안내', '시작 일시를 입력해 주세요' in await pg.inner_text('body'))
    await pg.fill('#svc-s', dt(60)); await pg.fill('#svc-e', dt(30)); await pg.click('#svc-save'); await W(pg, 800)
    ok('TC-A7-S4 끝이 시작보다 앞이면 안내', '시작 일시보다 뒤로' in await pg.inner_text('body'))
    # 예고: 시작이 1일 뒤, 예고 3일 → 사이트 위쪽 띠
    await pg.fill('#svc-s', dt(24 * 60)); await pg.fill('#svc-e', dt(24 * 60 + 240)); await pg.fill('#svc-pre', '3'); await pg.click('#svc-save'); await W(pg, 1000)
    st1 = await pg.inner_text('#svc-state'); v = await c.new_page(); await v.goto(U); await W(v, 1500)
    bar = await v.inner_text('#svc-bar') if await v.locator('#svc-bar').count() else ''
    ok('TC-A7-S5 예고 기간: 상태 \'예고 중\', 구매자 화면 위쪽에 예고 띠(기간)', '예고' in st1 and '예정' in bar and '이용하실 수 없습니다' in bar and '/maintenance' not in v.url, [st1, bar[:60]])
    await v.close()
    w = await c.new_page(); await w.clock.install(); await w.goto(U); await W(w, 1500); w0 = w.url  # 중지 전부터 화면을 열어 둔 구매자
    # 중지 중: 시작이 지남 → 구매자·공개 화면 대신 안내, 관리자 화면은 그대로
    await pg.fill('#svc-s', dt(-5)); await pg.fill('#svc-e', dt(120)); await pg.click('#svc-save'); await W(pg, 1200); st2 = await pg.inner_text('#svc-state')
    v = await c.new_page(); await v.goto(U + 'notices'); await W(v, 1500); u1 = v.url; card = await v.inner_text('#svc-card') if await v.locator('#svc-card').count() else ''
    await v.goto(U + 'login'); await W(v, 1200); u2 = v.url
    ok('TC-P8-01 중지 중: 어느 주소로 와도 안내 화면(제목·중지 시간·문구·문의)', '중지 중' in st2 and '/maintenance' in u1 and '/maintenance' in u2 and '긴급 점검 안내' in card and '중지 시간' in card and 'Tel.' in card, [u1[-40:], card[:80]])
    await w.clock.fast_forward(31000); await w.click('#site-head a:has-text("공지사항")'); await W(w, 1500); w1 = w.url; await w.click('#svc-retry'); await W(w, 800); w2 = w.url
    ok('TC-P8-07 화면을 열어 둔 채 중지가 시작되면 다음 이동 때 안내 화면, 중지 중에는 [다시 확인]을 눌러도 그대로', '/maintenance' not in w0 and '/maintenance' in w1 and '/maintenance' in w2, [w0, w1, w2])
    robots = await v.eval_on_selector('meta[name=robots]', 'e => e.content') if await v.locator('meta[name=robots]').count() else ''
    ok('TC-P8-02 안내 화면은 검색 제외(noindex)', 'noindex' in robots, robots)
    await v.goto(U + 'admin/products'); await W(v, 1200); ok('TC-P8-03 중지 중에도 관리자 주소는 안내 화면이 아님(로그인 화면)', '/admin/login' in v.url, v.url)
    await v.close()
    await pg.goto(U + 'admin/dashboard'); await W(pg, 1000); ok('TC-P8-04 중지 중 관리자 화면 그대로 사용', '/admin/dashboard' in pg.url and await pg.locator('#dash-mine').count() > 0, pg.url)
    await pg.goto(U + 'admin/notices?tab=svc'); await W(pg, 1000)
    tag = await pg.inner_text('#n-tabs'); ok('TC-A7-S6 공지사항 탭에 \'중지 중\' 표시', '중지 중' in tag, tag)
    await pg.fill('#svc-s', dt(-60)); await pg.fill('#svc-e', dt(-1)); await pg.click('#svc-save'); await W(pg, 1000); await w.click('#svc-retry'); await W(w, 1500)
    ok('TC-P8-08 끝 시각이 지나면 저절로 풀리고, [다시 확인]을 누르면 가려던 화면으로', w.url.split('?')[0].endswith('/notices'), w.url); await w.close()
    # 사용 안 함 → 바로 원래 화면
    await pg.check('input[name=svc-use][value=N]'); await pg.click('#svc-save'); await W(pg, 1000)
    v = await c.new_page(); await v.goto(U + 'notices'); await W(v, 1500); u3 = v.url; await v.goto(U + 'maintenance'); await W(v, 1200); u4 = v.url
    ok('TC-P8-05 사용 안 함이면 원래 화면, 안내 주소로 와도 첫 화면으로', '/maintenance' not in u3 and '/maintenance' not in u4, [u3[-30:], u4[-30:]])
    await v.goto(U + 'maintenance?preview=1'); await W(v, 1200); ok('TC-P8-06 관리자 미리보기(?preview=1)는 언제나 보임', '미리보기' in await v.inner_text('body')); await v.close()
    await pg.goto(U + 'admin/audit'); await W(pg, 1000); ok('TC-A7-S7 감사로그에 서비스 중지 안내 변경 기록', '서비스 중지 안내' in await pg.inner_text('main'))


async def owner(c, pg):
    # ── 2. 실무 담당자 변경 메일: 새 담당자·원래 담당자 모두, 본문에 '원래 → 새', 바로 가기 링크
    await member_login(pg)
    await pg.goto(U + 'search?q=7440-02-0'); await W(pg); await pg.click('#results tbody tr >> nth=0 >> .btn'); await W(pg, 900); await pg.click('.modal [data-act=add]'); await W(pg, 900)
    await pg.goto(U + 'cart'); await W(pg, 1200); await pg.click('[data-quote=all]'); await W(pg, 2000); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
    await pg.click('#cart tbody tr >> nth=0 >> a.btn'); await W(pg, 1500); await save_app(pg); await W(pg, 1200); await pdf_down(pg); await W(pg, 2500)  # PDF를 받아야 관리자 목록에 보인다
    await admin_login(pg, 'lead'); cur = ''
    for who in ('4', '3'):  # 담당자는 물질마다 정한다(12-25): 상품 수정에서 이담당 → 김담당
        await pg.goto(U + 'admin/products/1'); await W(pg, 1500); await pg.select_option('#p-owner', who); await pg.click('.sec-save[data-sec="상품"]'); await W(pg, 1500)
        cur += await pg.evaluate("""() => JSON.parse(localStorage.getItem('loadb:tb_application')).rows.filter(a => a.product_id === 1).map(a => a.owner_admin_id).join()""") + ' '
    ok('TC-A2-OW3 물질 담당자를 바꾸면 들어온 구매요청도 새 담당자에게', cur.split()[-1].replace('3', '').replace(',', '') == '' and '4' in cur.split()[0], cur)
    await pg.goto(U + 'admin/mails'); await W(pg, 1200)
    rows = await pg.eval_on_selector_all('#g .ag-row', ROWS_JS)
    chg = [r for r in rows if '실무 담당자 변경' in r]; giv = [r for r in rows if '실무 담당자 지정' in r]
    ok('TC-A2-OW1 담당자 변경 메일: 새 담당자(지정)·원래 담당자(변경) 모두', len(giv) >= 2 and len(chg) >= 1 and any('lee@' in r or '이담당' in r or 'lee' in r for r in chg), [len(giv), len(chg), cur])
    await pg.click('#g .ag-row:has-text("실무 담당자 변경") >> nth=0 >> .mail-subj'); await W(pg, 600)
    body = await pg.inner_text('.modal .mv-body'); href = await pg.eval_on_selector('.modal .mv-body a', 'e => e.getAttribute("href")') if await pg.locator('.modal .mv-body a').count() else ''
    ok('TC-A2-OW2 본문: 원래 → 새 담당자, 물질, 바로 가기 링크 (구매업체는 넣지 않음)', '이담당 → 김담당' in body and '구매업체' not in body and href.endswith('/admin/products/1') and href.startswith('http'), [body[:160], href])
    res = await pg.inner_text('#mail-result'); again = await pg.locator('#mail-again').count(); await pg.click('.modal footer .btn.primary'); await W(pg, 300); await pg.select_option('#f-result', 'FAIL'); await W(pg, 400); nf = await pg.locator('#g .mail-subj').count(); await pg.select_option('#f-result', '')
    ok('TC-A9-09 메일 결과: 테스트 사이트는 모두 기록만, 다시 보내기 없음', res.strip() == '기록만' and again == 0 and nf == 0, (res, again, nf))
    # ── 2-1. 구매요청 화면에서 담당자 바꾸기 = 물질의 담당자 바꾸기 (12-25)
    MAILS = "() => JSON.parse(localStorage.getItem('loadb:tb_mail_log')).rows.filter(m => m.mail_kind_cd === 'OWNER_CHANGE').length"
    OWN = "() => [JSON.parse(localStorage.getItem('loadb:tb_product')).rows.find(p => p.product_id === 1).owner_admin_id, ...new Set(JSON.parse(localStorage.getItem('loadb:tb_application')).rows.filter(a => a.product_id === 1).map(a => a.owner_admin_id))].join()"
    SEL = '#g .ag-row:has-text("7440-02-0") >> nth=0 >> .owner-sel'
    await pg.goto(U + 'admin/requests'); await W(pg, 1200); n = await pg.locator('#g .ag-row:has-text("7440-02-0")').count(); await pg.goto(U + 'admin/products'); await W(pg, 1200); m0 = await pg.evaluate(MAILS); await pg.select_option(SEL, '4'); await W(pg, 700); t = await pg.inner_text('#owner-confirm'); await pg.click('.modal footer .btn.ghost'); await W(pg, 300)
    ok('TC-A2-OW4 확인 창: 물질·원래 → 새 담당자·구매요청 수, 취소하면 그대로', '(7440-02-0)' in t and '김담당 → 이담당' in t and f'구매요청 {n}건' in t and await pg.input_value(SEL) == '3' and await pg.evaluate(OWN) == '3,3' and await pg.evaluate(MAILS) == m0, (t, n, await pg.evaluate(OWN)))
    await pg.select_option(SEL, '4'); await W(pg, 700); await pg.click('#owner-ok'); await W(pg, 1500)
    ok('TC-A2-OW5 바꾸면 물질과 그 물질의 모든 구매요청이 바뀌고 두 담당자에게 메일', await pg.evaluate(OWN) == '4,4' and await pg.input_value(SEL) == '4' and await pg.evaluate(MAILS) == m0 + 2, (await pg.evaluate(OWN), m0, await pg.evaluate(MAILS)))
    await pg.goto(U + 'admin/requests'); await W(pg, 1200); shown = await pg.inner_text('#g .ag-row:has-text("7440-02-0") >> nth=0 >> .ag-cell[col-id=c7]'); edit = await pg.locator('#g select.owner-sel').count(); await pg.click('#g .ag-row:has-text("7440-02-0") >> nth=0 >> a'); await W(pg, 1200)
    ok('TC-A2-OW6 구매요청 목록·상세는 담당자를 보여 주기만', shown.strip() == '이담당' and edit == 0 and (await pg.inner_text('#owner')).strip() == '이담당' and await pg.locator('main select, #owner-save').count() == 0 and '상품 목록' in await pg.inner_text('#owner-note'), (shown, edit))
    await pg.goto(U + 'admin/products'); await W(pg, 1200); await pg.select_option(SEL, '3'); await W(pg, 700); await pg.click('#owner-ok'); await W(pg, 1500)
    # 담당자 이력: 위에서 네 번 바꿨으므로 다섯 줄이고, 이 회원의 견적은 첫 기간에 받음
    await pg.goto(U + 'admin/products/1'); await pg.click('#p-owner-hist'); await pg.wait_for_selector('#owner-hist tbody tr:has-text("건")')
    terms = [' '.join(t.split()) for t in await pg.locator('#owner-hist tbody tr').all_inner_texts()]
    ok('TC-A4-HIST1 담당자 이력: 담당자마다 맡은 기간과 건수, 지금 담당자가 맨 위', [t.split()[0] for t in terms] == ['김담당', '이담당', '김담당', '이담당', '김담당'] and '현재' in terms[0] and '현재' not in ''.join(terms[1:]) and '1건 0건 0건' in terms[4] and all('0건 0건 0건' in t for t in terms[:4]), terms)
    await pg.click('#owner-hist tbody tr >> nth=4 >> [data-works=QUOTE]'); await W(pg, 500); works = await pg.inner_text('#owner-works')
    ok('TC-A4-HIST2 숫자를 누르면 그 기간의 견적 목록', '김담당 · 견적 목록' in works and '시스템' in works and re.search(r'Q-\d{8}-\d{3}', works), works)
    if os.environ.get('MQ_SHOTS'): await pg.screenshot(path=os.path.join(os.environ['MQ_SHOTS'], 'owner-hist.png'))
    await pg.click('.modal footer .btn.ghost')
    await pg.goto(U + 'admin/mails'); await W(pg, 1200); hm = await pg.eval_on_selector_all('#g .ag-header-row-column .ag-header-cell', HEADS_JS)
    ok('TC-A9-08 업무메일 이력 칸 순서: 보낸 일시·결과·구분·요청자·받는 사람·제목', hm[:6] == ['보낸 일시', '결과', '구분', '요청자', '받는 사람', '제목'], hm)


NO_LIST = "() => localStorage.setItem('loadb:tb_substance', JSON.stringify({ table: 'tb_substance', next_id: 1, rows: [] }))"


async def substances(c, pg):
    # 기존화학물질 목록 (FR-90, SCR-A-19): 실무 담당자도 바꿀 수 있다
    await admin_login(pg, 'kim')
    await pg.goto(U + 'admin/substances'); await pg.wait_for_selector('#sub-found tbody tr')
    folder = tempfile.mkdtemp(); await pg.fill('#sub-q', 'methyl alcohol'); await pg.click('#sub-find'); await W(pg, 400)
    found = await pg.inner_text('#sub-found tbody')
    ok('TC-A19-01 지금 목록의 수와 찾기', '12' in await pg.inner_text('#sub-now .count') and 'KE-23193' in found and await pg.locator('#sub-found tbody tr').count() == 1, found)
    async with pg.expect_download(timeout=60000) as d: await pg.click('#sub-form')
    form = os.path.join(folder, 'form.xlsx'); await (await d.value).save_as(form); wb = openpyxl.load_workbook(form); ws = wb.worksheets[0]
    head = [x.value for x in ws[1]]
    ok('TC-A19-02 업로드 양식은 3칸이고 CAS 칸은 글자 서식', head == ['CAS 번호', 'KE 번호', '영문 물질명'] and ws.cell(2, 1).number_format == '@', head)
    async def pick(rows, name):  # 양식에 적어 고르고 확인 내용이 나올 때까지
        book = openpyxl.load_workbook(form); sheet = book.worksheets[0]
        for i, row in enumerate(rows):
            for k, v in enumerate(row): sheet.cell(i + 2, k + 1).value = v
        path = os.path.join(folder, name); book.save(path); await pg.set_input_files('#sub-file', path)
        await pg.wait_for_selector('#sub-preview, #sub-error', timeout=20000); await W(pg, 200)
        return ' '.join((await pg.inner_text('#sub-new')).split())
    wrong = await pick([('-', 'KE-1', 'A'), ('-', 'KE-1', 'B'), ('-', '', 'C')], 'wrong.xlsx')
    ok('TC-A19-03 잘못된 줄은 엑셀 줄 번호로 알리고 바꿀 수 없음', '3행: KE 번호(KE-1)가 두 번' in wrong and '4행: KE 번호가 비어' in wrong and await pg.is_disabled('#sub-save'), wrong)
    new = [('108-88-3', 'KE-33936', 'Toluene'), ('7440-02-0', 'KE-99999', 'Nickel'), ('64-17-5', 'KE-64175', 'Ethanol; Ethyl alcohol'), ('-', 'KE-00049', 'No CAS')]
    text = await pick(new, '새 목록.xlsx'); await pg.click('#sub-products'); wrongs = await pg.inner_text('#sub-preview')
    ok('TC-A19-04 바꾸기 전 확인: 수, 절반 넘게 없어짐, 목록과 다른 상품', '전체 4종 (추가 2 · 삭제 10 · 내용 바뀜 1)' in text and 'CAS 번호가 없는 물질 1종' in text and '절반 넘게' in text and '다른 것 1개' in text and '니켈' in wrongs and 'KE-99999' in wrongs, wrongs)
    await pg.click('#sub-save'); await pg.wait_for_selector('#sub-history tbody tr:nth-child(2)', timeout=10000); await W(pg, 300); top = await pg.inner_text('#sub-history tbody tr')
    ok('TC-A19-05 바꾸면 이력에 파일, 수, 사람이 남음', all(x in top for x in ('새 목록.xlsx', '추가 2 · 삭제 10 · 내용 바뀜 1', '김담당')) and '4' in await pg.inner_text('#sub-now .count') and await pg.locator('#sub-preview').count() == 0, top)
    # 개별 상품 등록: 빈칸 채움, 앞서 채운 값은 CAS를 고치면 바뀜, 어긋나면 저장 안 됨
    await pg.goto(U + 'admin/product-new'); await pg.wait_for_selector('#p-cas'); val = lambda i: pg.input_value(i)
    await pg.fill('#p-name', '목록시험'); await pg.fill('#p-cas', '64175'); await pg.locator('#p-cas').blur(); await W(pg, 500); first = [await val('#p-ke'), await val('#p-en')]
    await pg.fill('#p-cas', '67-64-1'); await pg.locator('#p-cas').blur(); await W(pg, 500); second = [await val('#p-ke'), await val('#p-en'), await pg.inner_text('#p-listed')]
    ok('TC-A19-06 개별 등록: CAS를 넣으면 KE 번호와 영문명을 채우고, 목록에 없으면 비우고 알림', first == ['KE-64175', 'Ethanol'] and second[:2] == ['', ''] and '목록에 없음' in second[2], [first, second])
    await pg.fill('#p-cas', '64-17-5'); await pg.locator('#p-cas').blur(); await W(pg, 500); await pg.fill('#p-ke', 'KE-33936'); await pg.locator('#p-ke').blur(); await W(pg, 500); err = await pg.inner_text('#p-listed.err')
    await pg.click('[data-sec=상품]'); await W(pg, 700); stay = pg.url.endswith('/admin/product-new'); box = await pg.locator('[data-sec=상품]').bounding_box(); await pg.fill('#p-ke', 'KE-64175'); await W(pg, 600); moved = (await pg.locator('[data-sec=상품]').bounding_box())['y'] - box['y']; await pg.click('[data-sec=상품]'); await W(pg, 1200)
    ok('TC-A19-07 KE 번호가 목록과 다르면 이유를 보이고 저장하지 않으며, 고치면 저장됨', 'KE-64175' in err and stay and moved == 0 and re.search(r'/admin/products/\d+$', pg.url) and await pg.locator('#p-listed.err').count() == 0, [err, stay, moved, pg.url])


async def substances_excel(c, pg):
    # 엑셀 일괄 등록의 비교: KE가 다르면 오류, 목록에 없거나 영문명이 다르면 주의
    await admin_login(pg, 'lead'); await pg.goto(U + 'admin/product-excel'); await W(pg, 800)
    async with pg.expect_download(timeout=60000) as d: await pg.click('#xtpl')
    fn = os.path.join(tempfile.mkdtemp(), 'x.xlsx'); await (await d.value).save_as(fn); wb = openpyxl.load_workbook(fn); ws = wb['상품 등록']; ws.protection.sheet = False
    hr = next(r for r in range(1, 40) if any(str(x.value or '').startswith('CAS No.') for x in ws[r])); at = {' '.join(str(x.value).replace('*', '').split()): x.column for x in ws[hr] if x.value}
    for i, (cas, ko, en, ke) in enumerate([('108-88-3', '톨루엔', 'Toluene', 'KE-23193'), ('67-56-1', '메탄올', 'Wood alcohol', 'KE-23193'), ('67-64-1', '아세톤', 'Acetone', 'KE-1')]):
        for k, v in {'CAS No.': cas, '물질명': ko, '영문명': en, 'KE 번호': ke, '최대 톤수': 1, '판매 여부': 'N', '화산협 여부': 'N', '실무 담당자': 'lee'}.items(): ws.cell(hr + 2 + i, at[k]).value = v
    wb.save(fn); await pg.set_input_files('#xfile', fn); await pg.click('#xcheck'); await pg.wait_for_selector('#xcounts', timeout=20000); await W(pg, 500)
    n = [await pg.inner_text(f'[data-check={k}]') for k in ('KE_MISMATCH', 'NOT_LISTED', 'EN_DIFF')]; res = ''
    for k in ('KE_MISMATCH', 'NOT_LISTED', 'EN_DIFF'): await pg.click(f'[data-check={k}] button'); await W(pg, 300); res += await pg.inner_text('#xres')
    ok('TC-A19-08 엑셀 등록: 목록과 다르면 오류, 목록에 없음과 영문명은 주의', all('1건' in x for x in n) and 'KE-33936입니다' in res and '67-64-1' in res and 'Methanol; Methyl alcohol' in res, [n, res])


async def import_form(c, pg):
    # ── 3. 상품 일괄 등록 양식: 작성 가이드는 접어 둠, 칸 순서는 상품 수정 화면과 같음
    await admin_login(pg, 'lead')
    await pg.evaluate(NO_LIST)  # 양식 검사만 본다. 기존화학물질 목록과의 비교는 substances 주제에서 본다
    await pg.goto(U + 'admin/product-excel'); await W(pg, 1000)
    async with pg.expect_download(timeout=60000) as d: await pg.click('#xtpl')
    path = os.path.join(tempfile.mkdtemp(), 'tpl.xlsx'); await (await d.value).save_as(path); wb = openpyxl.load_workbook(path); ws = wb['상품 등록']
    hr = next(r for r in range(1, 40) if any(str(x.value or '').startswith('CAS No.') for x in ws[r]))
    OLD = {'최대 톤수': '최대 톤수(0~3)', '판매 여부': '판매(Y/N)', '화산협 여부': '화산협(Y/N)', '실무 담당자': '실무 담당자 아이디', '견적 담당자': '견적 담당자 아이디', '견적서 비고 (후발등록)': '견적서 비고'}
    def head(v):  # 새 머리글을 짧은 이름으로: '행정비용 금액 (ADM)' → 'ADM 금액'
        t = ' '.join(str(v or '').replace(' *', '').split()); m = re.search(r'(금액|통화) (?:.+ )?\((\w+)\)$', t); return f'{m[2]} {m[1]}' if m else OLD.get(t, t)
    H = [head(ws.cell(hr, cc).value) for cc in range(1, ws.max_column + 1)]; made = ws.max_column
    need = ['CAS No.', '물질명', '영문명', 'KE 번호', '최대 톤수(0~3)', '판매(Y/N)', '화산협(Y/N)', '실무 담당자 아이디', '견적 담당자 아이디', '비발암물질', '발암물질', '간소화 등록'] + [k + s for k in ['OP', 'T0', 'T1', 'T2', 'T3', 'RISK', 'ADM', 'DOC', 'EXP'] for s in (' 금액', ' 통화')]
    guide = ' '.join(str(ws.cell(r, cc).value or '') for r in range(1, hr) for cc in (1, 2))
    ok('TC-A4-2-T1 양식: 화면과 같은 순서(물질명부터), 견적서 비고 칸 없음, 작성 가이드', all(x in H for x in need) and H[:7] == ['물질명', '영문명', 'CAS No.', 'KE 번호', '판매(Y/N)', '최대 톤수(0~3)', '화산협(Y/N)'] and not any('비고' in x for x in H) and '작성 가이드' in guide and '상품 수정' in guide, [x for x in need if x not in H])
    ok('TC-A4-2-T2 작성 가이드는 줄 묶기로 접혀 있고, 펼칠 수 있게 시트 보호 없음', not ws.protection.sheet and sum(1 for r in range(1, hr) if ws.row_dimensions[r].outlineLevel == 1 and ws.row_dimensions[r].hidden) == 5 and str(ws.cell(hr + 1, 1).value).startswith('예)') and wb['참고'].protection.sheet)
    dv = ' '.join(str(x.sqref) + str(x.formula1) for x in ws.data_validations.dataValidation)
    wide = lambda t: sum(2 if ord(ch) > 255 else 1 for ch in str(t))
    ok('TC-A4-2-T11 양식 머리글: 통화 칸은 한 줄, 항목 이름은 줄 높이 안에 모두 보임', all(ws.column_dimensions[ws.cell(hr, cc).column_letter].width >= wide(line) + 1 for cc in range(H.index('OP 통화') + 1, made + 1, 2) for line in ws.cell(hr, cc).value.split('\n')) and '행정비용 금액' in str([x.value for x in ws[hr]]) and ws.row_dimensions[hr - 1].height >= 60, [ws.row_dimensions[hr - 1].height])
    ok('TC-A4-2-T3 입력 칸 고르기 목록(톤수·Y/N·담당자 아이디·통화)', '0 (1~10톤 미만),1 (10~100톤 미만)' in dv and 'Y (판매),N (비판매)' in dv and 'Y (화산협),N (비화산협)' in dv and str(wb['참고']['A4'].value).endswith(')') and '참고' in dv and 'KRW,EUR,USD' in dv and str([x.formula1 for x in ws.data_validations.dataValidation]).count('"KRW"') == 18)
    # 입력 칸에 2줄(신규 1, 오류 1) 써서 올리기
    for h in ('견적서 비고', '견적서 비고 (변경등록)'): H.append(h); ws.cell(hr, len(H)).value = h  # 예전 양식에 있던 칸도 계속 읽는다
    r1, r2 = hr + 2, hr + 3; col = {h: i + 1 for i, h in enumerate(H)}
    for k, v in {'CAS No.': '64-17-5', '물질명': '자동시험에탄올', '영문명': 'Ethanol', 'KE 번호': 'KE-AUTO1', '최대 톤수(0~3)': '2 (100~1000톤 미만)', '판매(Y/N)': 'Y (판매)', '화산협(Y/N)': 'N (비화산협)', '실무 담당자 아이디': 'kim (김담당)', '견적 담당자 아이디': 'lead (최팀장)', '견적서 비고': '자동 견적 비고', '견적서 비고 (변경등록)': '자동 변경 비고', '발암물질': 'Y (발암)', '간소화 등록': 'Y (간소화)', 'OP 금액': 1500000, 'OP 통화': 'KRW', 'T0 금액': 900000, 'T0 통화': 'EUR'}.items(): ws.cell(r1, col[k]).value = v
    for k, v in {'물질명': 'CAS빠뜨림', 'OP 금액': 1000}.items(): ws.cell(hr + 4, col[k]).value = v
    for k, v in {'CAS No.': '50-00-0', '물질명': '오류줄', '영문명': 'Wrong', '최대 톤수(0~3)': 5, '판매(Y/N)': 'Y', '화산협(Y/N)': 'Y', '실무 담당자 아이디': 'nobody', 'EXP 통화': 'USD'}.items(): ws.cell(r2, col[k]).value = v
    fn = os.path.join(tempfile.mkdtemp(), 'up.xlsx'); wb.save(fn)
    async def upload(book=None):  # 올리고 [검증 시작]: 검증 결과가 나올 때까지
        if book: book.save(fn)
        await pg.set_input_files('#xfile', fn); await pg.click('#xcheck'); await pg.wait_for_selector('#xcounts', timeout=20000); await W(pg, 500)
        return ' '.join((await pg.inner_text('#xcounts')).split())
    async def colored():  # 색칠된 엑셀
        async with pg.expect_download(timeout=60000) as d: await pg.click('#xfixxls')
        await (await d.value).save_as(fn); return openpyxl.load_workbook(fn)
    fill = lambda sheet, r, k: sheet.cell(r, col[k]).fill.fgColor.rgb if sheet.cell(r, col[k]).fill.fill_type else None
    RED, YELLOW = 'FFFCA5A5', 'FFFDE68A'
    await pg.click('#xcheck'); no_file = await pg.inner_text('#xmsg'); await pg.set_input_files('#xfile', fn); await W(pg, 200); cleared = await pg.inner_text('#xmsg')
    steps = await pg.eval_on_selector_all('.stepper li', 'e => e.map(x => x.innerText.trim())'); wide_btn = (await pg.locator('#xcheck').bounding_box())['width']
    ok('TC-A4-2-T21 파일 없이 누른 안내는 파일을 고르면 사라짐, 단계 이름과 단추', '선택해 주세요' in no_file and cleared == '' and steps == ['파일 업로드', '검증 결과', '등록 결과'] and await pg.inner_text('#xcheck') == '검증 시작' and wide_btn >= 150, [no_file, cleared, steps, wide_btn])
    bad = os.path.join(tempfile.mkdtemp(), 'bad.xlsx'); open(bad, 'w').write('not excel'); await pg.set_input_files('#xfile', bad); await pg.click('#xcheck'); await pg.wait_for_selector('#xmsg:not(:empty)', timeout=10000)
    ok('TC-A4-2-T22 읽을 수 없는 파일이면 파일 업로드로 돌아와 이유를 알림', await pg.is_visible('#xcheck') and await pg.inner_text('#xmsg') != '', await pg.inner_text('#xmsg'))
    counts = await upload(); bar = await pg.get_attribute('.xbar', 'aria-valuenow'); res = await pg.inner_text('#xres'); checks = await pg.inner_text('#xchecks')
    ok('TC-A4-2-T4 검증 결과: 건수, 걸린 칸마다 엑셀 줄·칸·사유, CAS를 빠뜨린 줄도 오류', counts == '전체 3 신규 1 변경 0 변경 없음 0 주의 2 오류 2' and bar == '100' and all(x in res for x in ('최대 톤수는 0~3', 'KE 번호를 비움', '판매 상품인데 금액이 없습니다', 'CAS No.를 입력해 주세요', str(hr + 4))) and await pg.is_disabled('#xcommit') and '등록할 수 없습니다' in await pg.inner_text('#xstop'), [counts, res])
    ok('TC-A4-2-T12 검증 항목 안내: 오류 13개·주의 8개, 통과와 건수, 목록이 없으면 통과라고 하지 않음', await pg.locator('#xchecks p').count() == 21 and await pg.inner_text('[data-check=KE_MISMATCH] em') == '목록 없음' and '확인 숫자' in checks and '통과' in await pg.inner_text('[data-check=DUP]') and '2건' in await pg.inner_text('[data-check=BAND]'), checks)
    ok('TC-A4-2-T23 시험자료가 아닌 금액에 달러를 고르면 원화 고정 오류', '1건' in await pg.inner_text('[data-check=WON_ONLY]'), checks)
    await pg.click('[data-check=BAND] button'); await W(pg, 300); only = await pg.locator('#xres .ag-row').count(); await pg.click('#xcounts [data-count=created]'); await W(pg, 400); chg = await pg.inner_text('#xchg')
    ok('TC-A4-2-T13 건수를 누르면 그 항목만, 신규를 누르면 등록할 내용', only == 2 and '자동시험에탄올' in chg and '신규 등록' in chg and '금액 2개 항목' in chg, [only, chg])
    # 색칠된 엑셀: 올린 줄이 모두 있고 걸린 칸만 색칠, 맨 앞에 검증 결과
    w2b = await colored(); rv = w2b.worksheets[0]; w2 = w2b['상품 등록']; rows = [[x.value for x in r] for r in rv.iter_rows(min_row=3)]
    same = all((w2.cell(r, cc).value or '') == (ws.cell(r, cc).value or '') for r in range(1, hr + 6) for cc in range(1, ws.max_column + 1))
    painted = [(x.row, x.column) for r in w2.iter_rows(min_row=hr + 1, max_row=hr + 200) for x in r if x.fill.fill_type and x.fill.fgColor.rgb in (RED, YELLOW)]
    ok('TC-A4-2-T8 색칠된 엑셀: 올린 내용 그대로, 걸린 칸만 색칠', same and fill(w2, r2, '최대 톤수(0~3)') == RED and fill(w2, r2, 'EXP 통화') == RED and fill(w2, hr + 4, 'CAS No.') == RED and fill(w2, r2, 'KE 번호') == YELLOW and len(painted) == len({(r[1], r[4]) for r in rows}) and not any(r == r1 for r, _ in painted), [same, [(r, cc, ws.cell(r, cc).value, w2.cell(r, cc).value) for r in range(1, hr + 6) for cc in range(1, ws.max_column + 1) if w2.cell(r, cc).value != ws.cell(r, cc).value][:4], painted[:5]])
    with zipfile.ZipFile(fn) as z: parts = [z.read(x).decode() for x in z.namelist() if x.startswith('xl/worksheets/sheet')]
    ok('TC-A4-2-T20 실제 엑셀에서 열리는 파일: 시트 속성 순서(outlinePr 없음)', len(parts) == 3 and not any('<outlinePr' in x for x in parts))
    link = rv.cell(3, 2).hyperlink
    ok("TC-A4-2-T14 '검증 결과' 시트: 맨 앞, 줄 번호를 누르면 그 칸으로, 주의는 맞음을 고름", rv.title == '검증 결과' and link and "'상품 등록'!" in (link.location or link.target or '') and '맞음' in ''.join(str(v.formula1) for v in rv.data_validations.dataValidation) and {r[0] for r in rows} == {'오류', '주의'}, [rv.title, link])
    # 오류를 고치고(한 줄은 지움) 다시 올리기
    for k, v in {'CAS No.': '67-64-1', '물질명': '자동시험아세톤', '최대 톤수(0~3)': 1, '화산협(Y/N)': 'N', '실무 담당자 아이디': 'lee', 'KE 번호': 'KE-AUTO2', 'OP 금액': 100000}.items(): w2.cell(r2, col[k]).value = v
    w2.cell(r2, col['EXP 통화']).value = 'KRW'
    for k in ('물질명', 'OP 금액'): w2.cell(hr + 4, col[k]).value = None
    await pg.click('#xback'); counts = await upload(w2b)
    ok('TC-A4-2-T9 고쳐서 다시 올리면 통과하고 [등록]이 켜짐', counts == '전체 2 신규 2 변경 0 변경 없음 0 주의 0 오류 0' and await pg.inner_text('#xcommit') == '등록' and await pg.is_enabled('#xcommit') and '모든 검증을 통과' in await pg.inner_text('#xpass') and await pg.locator('#xchecks em').count() == 21, counts)
    await pg.click('#xcommit'); await pg.wait_for_selector('#xdone', timeout=20000); done = await pg.inner_text('#xdone')
    ok('TC-A4-2-T7 등록 완료: 성공·실패 건수와 등록한 상품', '2건 성공 · 0건 실패' in done and '자동시험아세톤' in done and await pg.locator('#xfailxls').count() == 0, done[:300])
    # 주의: 방금 등록한 상품의 이름·금액을 바꾸고 담당자와 KE 번호를 비움
    for k, v in {'물질명': '다른이름', 'OP 금액': 1000000, '실무 담당자 아이디': None, 'KE 번호': None}.items(): w2.cell(r2, col[k]).value = v
    await pg.click('#xagain'); counts = await upload(w2b); warn = await pg.inner_text('#xres')
    ok('TC-A4-2-T6 주의 사유와 이전·새 값, 확인 전에는 등록 못 함', counts == '전체 2 신규 0 변경 1 변경 없음 1 주의 1 오류 0' and all(x in warn for x in ('자동시험아세톤 → 다른이름', '100,000 KRW → 1,000,000 KRW (10배)', '기존 담당자(이담당) 유지', '기존 번호(KE-AUTO2) 유지')) and await pg.is_disabled('#xcommit'), [counts, warn])
    w3b = await colored(); rv = w3b.worksheets[0]; w3 = w3b['상품 등록']
    old_gone = fill(w3, r2, '최대 톤수(0~3)') not in (RED, YELLOW) and fill(w3, hr + 4, 'CAS No.') not in (RED, YELLOW) and fill(w3, r2, '물질명') == YELLOW
    ok('TC-A4-2-T15 다시 받으면 예전 색은 지우고 남은 칸만 칠함', old_gone and [x.title for x in w3b.worksheets].count('검증 결과') == 1, [fill(w3, r2, '최대 톤수(0~3)'), fill(w3, hr + 4, 'CAS No.'), fill(w3, r2, '물질명'), w3b.sheetnames])
    for r in range(3, rv.max_row + 1): rv.cell(r, 7).value = '맞음'
    rv.cell(3, 7).value = None; await pg.click('#xback'); await upload(w3b); left = await pg.locator('#xres .ag-row').count()
    rv.cell(3, 7).value = '맞음'; await pg.click('#xback'); counts = await upload(w3b); await pg.click('#xcounts [data-count=same]'); await W(pg, 300); same_txt = await pg.inner_text('#xchg'); await pg.click('#xcounts [data-count=changed]'); await W(pg, 300); chg = await pg.inner_text('#xchg'); passed = await pg.inner_text('#xpass')
    ok('TC-A4-2-T10 "맞음"을 고른 주의만 통과, 모두 고르면 등록 가능', left == 1 and counts == '전체 2 신규 0 변경 1 변경 없음 1 주의 0 오류 0' and '주의 4건' in passed and await pg.is_enabled('#xcommit'), [left, counts, passed])
    ok('TC-A4-2-T16 변경과 변경 없음을 나눠 보여 줌, 변경은 바뀐 칸만', all(x in chg for x in ('자동시험아세톤', '다른이름', '100,000 KRW', '1,000,000 KRW')) and '자동시험에탄올' not in chg and '자동시험에탄올' in same_txt and '다른이름' not in same_txt, [chg, same_txt])
    w3.cell(r2, col['OP 금액']).value = 2000000; await pg.click('#xback'); counts = await upload(w3b)
    ok('TC-A4-2-T17 "맞음" 뒤에 값이 또 바뀌면 다시 주의', '주의 1' in counts and await pg.locator('#xres .ag-row').count() == 1 and '2,000,000' in await pg.inner_text('#xres'), counts)
    w3.cell(r2, col['OP 금액']).value = 1000000; await pg.click('#xback'); await upload(w3b); await pg.click('#xcommit'); await pg.wait_for_selector('#xdone', timeout=20000); await W(pg, 300); await pg.click('#xdone-counts [data-count=changed]'); await W(pg, 400)
    ok('TC-A4-2-T18 등록 결과에서 변경을 누르면 변경 전·후', '2건 성공 · 0건 실패' in await pg.inner_text('#xdone') and '다른이름' in await pg.inner_text('#xchg'))
    await pg.click('#xhist'); await W(pg, 800); hist = await pg.inner_text('#xhistory'); cells = await pg.eval_on_selector_all('#xhistory .ag-row[row-index="0"] .ag-cell', 'e => e.map(x => x.innerText.trim())')
    await pg.select_option('#xhist-admin', '정본부장'); await W(pg, 400); other = await pg.locator('#xhistory .ag-row').count(); await pg.select_option('#xhist-admin', '최팀장'); await W(pg, 400)
    ok('TC-A4-2-T19 등록 이력: 등록에 쓴 파일만, 건수와 파일 이름, 등록자·기간 조회', cells[1:] == ['최팀장', '2', '0', '1', '1', '0', 'up.xlsx'] and await pg.locator('#xhistory .ag-row').count() == 2 and other == 0 and await pg.locator('#xhistory .drange').count() == 1, [cells, other, hist[:200]])
    await pg.goto(U + 'admin/products'); await W(pg, 1200); listed = '자동시험에탄올' in await pg.inner_text('#g'); await pg.select_option('#f-t', '등록대응팀'); await W(pg, 400); teams = set(await pg.eval_on_selector_all('#g .ag-row .ag-cell[col-id=c5]', 'e => e.map(x => x.innerText.trim())')); ok('TC-A4-TEAM 상품 목록의 담당팀 칸과 팀별 보기', teams == {'등록대응팀'}, teams); href = await pg.eval_on_selector('#g .ag-row:has-text("자동시험에탄올") a[href*="/admin/products/"]', 'e => e.getAttribute("href")'); await pg.goto(U + href.split('/app/')[-1].lstrip('/')); await W(pg, 1500)
    qn = await pg.evaluate("[...document.querySelectorAll('textarea')].map(t => t.value).join('|')"); qa = await pg.evaluate("[...document.querySelectorAll('#q-name')].map(s => s.options[s.selectedIndex].text).join('|')")
    ok('TC-A4-TEAM-2 상품 수정 화면에 담당팀', '등록대응팀' in await pg.inner_text('#p-team'))
    ok('TC-A4-2-T5 등록 결과: 목록에 신규 상품, 견적 담당자·견적서 비고 2개·발암물질·간소화까지 반영', listed and '자동 견적 비고' in qn and '자동 변경 비고' in qn and all([await pg.is_checked(x) for x in ('#p-carc', '#p-simple')]) and await pg.is_checked('input[name=mode-p-memo][value=inh]') and await pg.is_checked('input[name=mode-p-memo-chg][value=inh]') and '최팀장' in qa, [qa])


async def excel_button(c, pg):
    # ── 4. 상품 목록 [엑셀 다운로드] 버튼: 제목 줄 오른쪽, 눈에 띄는 모양
    await admin_login(pg, 'lead')
    await pg.goto(U + 'admin/products'); await W(pg, 1000)
    bx = await pg.evaluate("(() => { const b = document.querySelector('#p-xls'), h = document.querySelector('h1'); const r = b.getBoundingClientRect(), hr = h.getBoundingClientRect(); return { inHead: !!b.closest('.page-head'), sameRow: Math.abs((r.top + r.bottom) / 2 - (hr.top + hr.bottom) / 2) < 12, h: r.height, icon: !!b.querySelector('svg'), color: getComputedStyle(b).color }; })()")
    ok('TC-A4-XB 엑셀 다운로드 버튼: 제목 줄 오른쪽, 아이콘·초록 테두리', bx['inHead'] and bx['sameRow'] and bx['icon'] and bx['h'] >= 32, bx)


async def traffic(c, pg):
    # ── 5. 유입 통계 (FR-89): 모든 관리자, 테스트 사이트는 견본 숫자
    await admin_login(pg, 'kim'); await pg.wait_for_selector('#anav a'); shown = await pg.locator('#anav a[href$="/admin/traffic"]').count(); await pg.goto(U + 'admin/traffic'); await pg.wait_for_selector('#traffic-tiles')
    tiles = ' '.join((await pg.inner_text('#traffic-tiles')).split())
    ok('TC-A17-02 실무 담당자도 봄: 견본 표시와 카드 4개', shown == 1 and await pg.locator('#traffic-sample').count() == 1 and await pg.locator('.tile').count() == 4 and '1,200' in tiles and '15.8%' in tiles, tiles)
    names = await pg.eval_on_selector_all('#traffic-sources tbody tr', "e => e.map(r => r.cells[0].querySelector('b').innerText)")
    ok('TC-A17-03 유입 경로 9가지, 많은 순서, 기타는 맨 끝', names == ['네이버', '직접 접속', '구글', 'ChatGPT', '다음', 'Gemini', 'Claude', '명함 QR', '기타'], names)
    await pg.click('#traffic-sites'); opened = await pg.locator('#traffic-sources tr.site').count(); await pg.click('#traffic-sites'); closed = await pg.locator('#traffic-sources tr.site').count()
    ok('TC-A17-04 기타를 펼치고 접으면 사이트 이름', opened == 3 and closed == 0, (opened, closed))
    points = "document.querySelector('#traffic-days polyline').getAttribute('points').trim().split(' ').length"
    month = await pg.evaluate(points); await pg.click('.dq button:has-text("7일")'); await W(pg, 500); week = await pg.evaluate(points); await pg.click('.dq button:has-text("오늘")'); await W(pg, 500); day = await pg.locator('#traffic-days .dot').count()
    ok('TC-A17-05 기간을 바꾸면 그래프도 바뀜(하루는 점)', month == 30 and week == 7 and day == 1, (month, week, day))
    await pg.click('.dq button:has-text("30일")'); await W(pg, 500); await pg.hover('#traffic-days svg'); await W(pg, 200)
    ok('TC-A17-06 그래프에 마우스를 올리면 날짜와 수', re.search(r'\d{4}-\d\d-\d\d · \d+명', await pg.inner_text('#traffic-days .tip')))
    async def log(): await W(pg, 500); return [await r.locator('td').all_inner_texts() for r in await pg.locator('#visit-log tbody tr').all()]
    await pg.click('#t-tabs button:has-text("세부 이력")'); month = await log()
    ok('TC-A17-07 세부 이력: 모든 유입처를 최신순으로', len(month) == 9 and month == sorted(month, key=lambda r: r[0], reverse=True) and month[0][1:] == ['기타', 'https://www.example.com/board/12'] and month[2][1:] == ['명함 QR', '-'] and not any('?' in r[2] for r in month), month)
    await pg.click('.dq button:has-text("오늘")'); today = await log(); await pg.click('.dq button:has-text("3개월")'); quarter = await log()
    ok('TC-A17-08 세부 이력도 기간대로', len(today) == 3 and len(quarter) == 10, (len(today), len(quarter)))
    await pg.goto(U + 'admin/dashboard'); await pg.click('#qr-open'); await W(pg, 300); files = {}
    for kind in ('svg', 'png'):
        async with pg.expect_download() as d: await pg.click('#qr-' + kind)
        got = await d.value; files[got.suggested_filename] = open(await got.path(), 'rb').read()
    svg, png = files.get('LOAHUB_명함QR.svg', b''), files.get('LOAHUB_명함QR.png', b'')
    ok('TC-A17-09 대시보드에서 명함 QR을 SVG와 PNG로 받음', svg.startswith(b'<svg') and png[:4] == b'\x89PNG' and int.from_bytes(png[16:20], 'big') == 1320, list(files))
    if os.environ.get('MQ_SHOTS'):
        await pg.screenshot(path=os.path.join(os.environ['MQ_SHOTS'], 'qr.png')); open(os.path.join(os.environ['MQ_SHOTS'], 'card.png'), 'wb').write(png)
    await pg.goto(U + 'card'); await W(pg, 900); ok('TC-A17-10 명함 QR 주소는 구매자 첫 화면으로', pg.url == U, pg.url)


async def manual(c, pg):
    # 견적·신청서 수기발급 (FR-91, SCR-A-18): 고객사 저장 → 검색 → 고객사별 카트 → 견적서 → 신청서, 이력. 실무 담당자도 쓴다
    asked = []; pg.on('dialog', lambda d: asked.append(d.message)); await admin_login(pg, 'kim'); shots = os.environ.get('MQ_SHOTS'); folder = tempfile.mkdtemp()
    async def shot(name):
        if shots: await W(pg, 400); await pg.screenshot(path=os.path.join(shots, name + '.png'), full_page=True)
    async def saved(selector):  # 누르고 받은 파일의 (이름, 내용)
        async with pg.expect_download(timeout=90000) as d: await pg.click(selector)
        f = await d.value; fn = os.path.join(folder, f.suggested_filename); await f.save_as(fn); return f.suggested_filename, open(fn, 'rb').read()
    async def find(word): await pg.fill('#mq-q', word); await pg.click('.mq-search .btn'); await pg.wait_for_selector('#mq-found tbody tr'); await pg.locator('#mq-found .btn.primary').first.click(); await W(pg, 500)
    async def put(): await pg.click('.modal [data-act=add]:enabled'); await W(pg, 700)
    async def fill(company, size='SMALL'):
        await pg.check(f'#mq-size input[value={size}]')
        for k, v in [('company', company), ('ceo', '홍길동'), ('bizno', '1198134254'), ('addr', '서울시 시험구 시험로 1'), ('name', '김수기'), ('email', 'manual@example.com')]: await pg.fill('#mq-' + k, v)
    async def tab(name, wait): await pg.click('#mq-tab-' + name); await pg.wait_for_selector(wait); await W(pg, 500)
    won = lambda text: int(re.sub(r'\D', '', re.search(r'([\d,]+)원', text).group(1)))
    async def stored(name): return await pg.evaluate("k => (JSON.parse(localStorage.getItem('loadb:' + k) || '{\"rows\":[]}')).rows.length", name)
    line = lambda word: pg.locator(f'#mq-items tbody tr:has-text("{word}")').first
    untouched = ['tb_quote', 'tb_cart_item', 'tb_application', 'tb_member', 'tb_company']; before = [await stored(n) for n in untouched]
    await pg.goto(U + 'admin/manual-quotes'); await pg.wait_for_selector('#mq-form'); await W(pg, 500)
    ok('TC-A18-01 메뉴 이름과 탭 4개', '견적·신청서 수기발급' in await pg.inner_text('nav, aside') and (await pg.inner_text('.mq-tabs')).split('\n') == ['견적 발급', '견적 카트', '견적서 이력', '신청서 이력'], await pg.inner_text('.mq-tabs'))
    await find('니켈'); ok('TC-A18-02 회사정보를 저장하기 전에는 상세를 열지 않는다', await pg.locator('.modal').count() == 0 and '먼저 저장' in await pg.inner_text('body'))
    await pg.click('#mq-save'); ok('TC-A18-05 회사 정보가 비면 저장하지 않는다', await pg.inner_text('#mq-error') != '' and await stored('tb_manual_customer') == 0)
    await fill('수기시험화학(주)'); await pg.click('#mq-save'); await W(pg, 700)
    ok('TC-A18-20 고객사 저장: 고르는 칸, 저장한 때와 관리자', '수기시험화학(주) · 119' in await pg.inner_text('#mq-customer option:checked') and '김' in await pg.inner_text('#mq-saved') and '저장' in await pg.inner_text('#mq-saved'), await pg.inner_text('#mq-saved'))
    await find('7440-02-0'); await put(); done = await pg.inner_text('.modal'); await pg.locator('.modal footer .btn.ghost').first.click(); await find('7440-02-0'); await put(); dup = await pg.inner_text('.modal'); await pg.click('[data-dup=cancel]'); await pg.locator('.modal .x, .modal header button').first.click()
    ok('TC-A18-21 카트에 담고, 같은 물질은 먼저 묻는다', '담았습니다' in done and '이미' in dup and await stored('tb_manual_cart_item') == 1, dup[:80])
    await find('108-88-3'); await pg.check('#pick-reg input[value=CHG]'); await W(pg, 300); await pg.check('#pick-chg input[value=ADD]'); await W(pg, 900); await put(); await pg.click('#mq-to-cart'); await pg.wait_for_selector('#mq-items tbody tr'); await W(pg, 500); small = won(await line('7440-02-0').inner_text()); await shot('cart')
    ok('TC-A18-22 [견적 카트 보기]는 카트 탭으로, 개수 표시', await pg.locator('#mq-items tbody tr').count() == 2 and await pg.inner_text('.mq-tabs i') == '2' and not await pg.is_visible('#mq-size'))
    await tab('issue', '#mq-size'); await pg.check('#mq-size input[value=LARGE]'); await pg.click('#mq-save'); await W(pg, 700); await shot('form'); await tab('cart', '#mq-items tbody tr'); large = won(await line('7440-02-0').inner_text())
    ok('TC-A18-03 기업 구분을 바꿔 저장하면 카트 금액이 다시 계산된다', large > small > 0, [small, large]); ok('TC-A18-04 견적서를 발급하기 전에는 신청서를 만들 수 없다', await pg.locator('#mq-items [data-apply]:disabled').count() == 2)
    await pg.click('#mq-issue-all'); await W(pg, 300); none = await stored('tb_manual_quote'); await pg.check('#mq-all'); issued_total = large + won(await line('108-88-3').inner_text()); await pg.click('#mq-issue-all'); await pg.wait_for_selector('.modal .qdoc'); await W(pg, 500); body = await pg.inner_text('.modal'); no = re.search(r'M-\d{8}-\d{3}', body).group()
    ok('TC-A18-06 고르지 않으면 발급하지 않고, 통합 발급하면 견적서 1부가 바로 열린다', none == 0 and await pg.locator('.modal .qdoc').count() == 1 and '7440-02-0' in body and '108-88-3' in body and '수기시험화학' in body)
    name, data = await saved('.modal footer .btn.primary'); quote = data; ok('TC-A18-08 통합 견적서는 PDF 1부', name.endswith('.pdf') and data[:4] == b'%PDF' and no in name, name); await pg.locator('.modal footer .btn.ghost').first.click()
    ok('TC-A18-07 발급한 줄은 [견적서 보기]와 [신청서 작성]으로 바뀐다', no.endswith('-001') and await pg.locator('#mq-items [data-view]').count() == 2 and await pg.locator('#mq-items [data-apply]:enabled').count() == 2, no)
    await line('7440-02-0').locator('[data-apply]').click(); await pg.wait_for_selector('#mq-done'); await W(pg, 500); locked = await pg.locator('#mq-apps .btn:enabled').count() == 0 and await pg.is_disabled('#mq-bizno')
    box = pg.locator('.mq-tabs'); seen = await box.is_visible(); await pg.evaluate('() => { window.realConfirm = window.confirm; window.confirm = m => { window.lastAsk = m; return false } }'); await pg.fill('#mq-ceo', '고치던 이름'); await pg.click('#mq-tab-quote'); await W(pg, 400)
    warned = await pg.evaluate('() => { window.confirm = window.realConfirm; return window.lastAsk }'); stay = await pg.input_value('#mq-ceo') == '고치던 이름'; await pg.click('#mq-tab-cart'); await pg.wait_for_selector('#mq-items tbody tr'); await W(pg, 400)
    await line('7440-02-0').locator('[data-apply]').click(); await pg.wait_for_selector('#mq-done'); await W(pg, 500)
    ok('TC-A18-29 신청서 작성 중에도 탭이 보이고, 고치던 내용이 있으면 먼저 묻는다. 그만두면 그대로', seen and '저장하지 않은' in warned and stay and await box.is_visible(), [seen, warned, stay])
    await pg.select_option('#mq-party', 'PARTY'); await pg.fill('#mq-ceo', '이대표'); await pg.click('#mq-ok'); await pg.wait_for_selector('#mq-edit'); await W(pg, 300); apps = await pg.inner_text('#mq-apps')
    ok('TC-A18-09 신청서는 [확인]해야 받고, 물질마다 번호', locked and no + '-1-v1' in apps and no + '-2-v1' in apps and await pg.input_value('#mq-party') == 'PARTY', apps); await shot('done')
    wide = await pg.evaluate("() => { const name = document.querySelector('#mq-apps td b'), old = name.textContent, table = document.querySelector('#mq-apps'); name.textContent = '포름알데히드'.repeat(14); const over = table.getBoundingClientRect().right - table.parentElement.getBoundingClientRect().right; name.textContent = old; return over }")
    ok('TC-A18-30 물질명이 아주 길어도 신청서 표가 넘치지 않는다', wide <= 0, wide)
    one, pdf = await saved('#mq-apps .btn >> nth=0'); two, pdf2 = await saved('#mq-apps .btn >> nth=1')
    ok('TC-A18-10 신청서는 물질마다 PDF 1부', one != two and one.endswith('.pdf') and pdf[:4] == pdf2[:4] == b'%PDF', [one, two])
    if shots: open(os.path.join(shots, 'app.pdf'), 'wb').write(pdf); open(os.path.join(shots, 'quote.pdf'), 'wb').write(quote)
    await pg.click('#mq-edit'); await pg.click('#mq-ok'); await W(pg, 900); same = await stored('tb_manual_application'); await pg.click('#mq-edit'); await pg.fill('#mq-addr', '부산시 시험구 2'); await pg.click('#mq-ok'); await W(pg, 900)
    ok('TC-A18-11 내용이 같으면 그대로, 고치면 새 버전', same == 2 and await stored('tb_manual_application') == 4 and '-1-v2' in await pg.inner_text('#mq-apps'))
    await pg.click('#mq-back'); await pg.wait_for_selector('#mq-items tbody tr'); await W(pg, 400); ok('TC-A18-23 신청서를 만든 줄은 [신청서 보기]', await pg.locator('#mq-items [data-apply]:has-text("신청서 보기")').count() == 2)
    await tab('quote', '#mq-quo tr:has(.qno)'); row = await pg.inner_text('#mq-quo tr:has(.qno) >> nth=0'); await shot('quotes')
    ok('TC-A18-12 견적서 이력 한 줄, 최근 3개월', no in row and '수기시험화학' in row and '외 1건' in row and '신청서 보기' in row and '김' in row and await pg.input_value('#mq-list input[type=date] >> nth=0') != '', row)
    await pg.fill('#mq-find', '없는회사'); await W(pg, 500); none = await pg.locator('#mq-quo tr:has(.qno)').count(); await pg.fill('#mq-find', '108-88-3'); await W(pg, 500)
    ok('TC-A18-13 이력 찾기', none == 0 and await pg.locator('#mq-quo tr:has(.qno)').count() == 1)
    name, data = await saved('#mq-xls'); ws = openpyxl.load_workbook(io.BytesIO(data)).active
    ok('TC-A18-14 이력 엑셀은 물질마다 한 줄', ws.max_row == 3 and sum(ws.cell(r, 8).value for r in (2, 3)) == issued_total, [name, ws.max_row])
    await pg.goto(U + 'admin/quotes'); await pg.wait_for_selector('#g'); await W(pg, 900)
    ok('TC-A3-HOW 견적서 발급이력에는 수기 견적서가 없다', no not in await pg.inner_text('#g') and await pg.locator('#f-how').count() == 0)
    await pg.goto(U + 'admin'); await pg.wait_for_selector('#dp-quote'); ok('TC-A15-HOW 대시보드 견적이력은 시스템과 수기로 나뉘고 구매이력에는 수기가 없다', (await pg.inner_text('#dp-quote')).split() == ['시스템', '0', '수기', '1'] and await pg.inner_text('#dc-buy .dc-month') == '0', await pg.inner_text('#dash-cards'))
    await pg.goto(U + 'admin/manual-quotes'); await tab('quote', '#mq-quo tr:has(.qno)')
    await pg.click('#mq-quo .btn:has-text("신청서 보기")'); await pg.wait_for_selector('#mq-app tr:has(.qno)'); await W(pg, 500); await shot('apps')
    ok('TC-A18-15 신청서 이력은 물질마다 마지막 버전', await pg.locator('#mq-app tr:has(.qno)').count() == 2 and await pg.locator('#mq-app .btn:has-text("신청서 다운로드")').count() == 2)
    await pg.locator('#mq-app .btn:has-text("고치기")').first.click(); await pg.wait_for_selector('#mq-ok')
    ok('TC-A18-16 [고치기]는 지난번에 적은 값으로 연다', await pg.input_value('#mq-addr') == '부산시 시험구 2' and await pg.input_value('#mq-ceo') == '이대표' and await pg.input_value('#mq-party') == 'PARTY')
    async def traits(): await pg.goto(U + 'admin/manual-quotes'); await tab('app', '#mq-app tr:has(.qno)'); await pg.locator('#mq-app .btn:has-text("고치기")').first.click(); await pg.wait_for_selector('#mq-quoted tbody tr'); return [(await r.locator('td').all_inner_texts())[1:3] for r in await pg.locator('#mq-quoted tbody tr').all()]
    seed = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/tb_product.json'), encoding='utf-8'))
    first = await traits(); heads = await pg.locator('#mq-quoted thead th').all_inner_texts(); product = await pg.evaluate("seed => { const k = 'loadb:tb_product', old = localStorage.getItem(k), t = JSON.parse(old) || seed; t.rows.forEach(p => { p.carc_yn = p.simple_yn = 'Y'; p.noncarc_yn = 'N' }); localStorage.setItem(k, JSON.stringify(t)); return old }", seed)
    after = await traits(); await pg.evaluate("old => old ? localStorage.setItem('loadb:tb_product', old) : localStorage.removeItem('loadb:tb_product')", product); await traits()
    ok('TC-A18-31 견적서 표에 물질마다 발암·간소화 여부, 상품을 바꿔도 발급한 때의 값', heads[1:3] == ['발암 여부', '간소화 여부'] and first == after == [['비발암', '비대상']] * 2, [heads, first, after])
    await pg.click('#mq-back'); await W(pg, 400)
    await pg.evaluate("() => { const k = 'loadb:tb_manual_quote', t = JSON.parse(localStorage.getItem(k)); t.rows[0].valid_until = '2026-01-02'; localStorage.setItem(k, JSON.stringify(t)); }")
    await pg.goto(U + 'admin/manual-quotes'); await tab('quote', '#mq-quo tr:has(.qno)'); row = await pg.inner_text('#mq-quo tr:has(.qno) >> nth=0'); await tab('app', '#mq-app tr:has(.qno)')
    ok('TC-A18-17 유효기간이 지나면 고칠 수 없고 받은 문서는 다시 받을 수 있다', '만료' in row and await pg.locator('#mq-app .btn:has-text("고치기")').count() == 0 and await pg.locator('#mq-app .btn:has-text("신청서 다운로드")').count() == 2, row)
    await tab('issue', '#mq-size'); await fill('줄마다화학(주)'); await pg.click('#mq-save'); await W(pg, 700); await tab('cart', '#mq-cart-empty'); ok('TC-A18-24 카트는 고객사마다 따로', await stored('tb_manual_customer') == 2)
    await pg.select_option('#mq-customer', label=next(t for t in await pg.locator('#mq-customer option').all_inner_texts() if '수기시험' in t)); await pg.wait_for_selector('#mq-items tbody tr'); await W(pg, 400)
    ok('TC-A18-25 유효기간이 지난 견적서의 줄은 다시 발급', await pg.locator('#mq-items [data-issue]').count() == 2)
    for word in ('7440-02-0', '108-88-3'): await line(word).locator('[data-issue]').click(); await pg.wait_for_selector('.modal .qdoc'); await pg.locator('.modal footer .btn.ghost').first.click(); await W(pg, 500)
    ok('TC-A18-19 물질마다 줄에서 발급하면 견적서가 따로 나온다', await stored('tb_manual_quote') == 3)
    await line('108-88-3').locator('[data-del]').click(); await pg.click('#mq-del-ok'); await W(pg, 500); ok('TC-A18-26 카트에서 삭제해도 견적서는 남는다', await stored('tb_manual_cart_item') == 1 and await stored('tb_manual_quote') == 3)
    await tab('issue', '#mq-size'); await pg.fill('#mq-ceo', '바꾼대표'); await pg.click('#mq-new'); await W(pg, 500); ok('TC-A18-27 고치던 회사정보가 있으면 묻고 바꾼다', any('고객사를 바꿀까요' in a for a in asked) and await pg.input_value('#mq-ceo') == '', asked)
    ok('TC-A18-18 회원·견적 이력·구매요청에는 남지 않는다', [await stored(n) for n in untouched] == before, before)

async def try_login(v, uid, path='admin/login'):
    await v.goto(U + path); await v.fill('#aid', uid); await v.fill('#apw', 'test1234!'); await v.click('#alogin .btn.primary'); await W(v, 900)

# ── 관리자 사이트 중지 안내 (FR-80, 12-31)
async def admin_stop(c, pg):
    asked = []; pg.on('dialog', lambda d: asked.append(d.message))
    await admin_login(pg, 'lead'); await pg.goto(U + 'admin/notices?tab=svc'); await pg.wait_for_selector('#svc-t-admin'); await pg.fill('#svc-s', dt(100)); await pg.fill('#svc-e', dt(200)); await pg.press('#svc-e', 'Tab'); buyer = [await pg.input_value('#svc-s'), await pg.input_value('#svc-e')]
    await pg.click('#svc-s'); await pg.wait_for_selector('.dtp-box'); day = await pg.get_attribute('.dtp-days button:not(.out) >> nth=14', 'data-day'); await pg.click(f'[data-day="{day}"]')
    await pg.click('.dtp-half >> text=오후'); await pg.click('[data-part=hour] button:text-is("2")'); await pg.click('[data-part=minute] button:text-is("30")'); before = await pg.input_value('#svc-s'); await pg.click('.modal .btn.ghost >> text=취소'); kept = await pg.input_value('#svc-s')
    await pg.click('#svc-s'); await pg.click(f'[data-day="{day}"]'); await pg.click('.dtp-half >> text=오후'); await pg.click('[data-part=hour] button:text-is("2")'); await pg.click('[data-part=minute] button:text-is("30")'); await pg.click('[data-pick]')
    ok('TC-A7-S15 날짜와 시간 고르기: [취소]는 그대로, [확인]을 눌러야 들어감', before == kept == buyer[0] and await pg.input_value('#svc-s') == day + ' 14:30', [before, kept, await pg.input_value('#svc-s')]); await pg.fill('#svc-s', buyer[0])
    await pg.click('#svc-t-admin'); await pg.click('#svc-same'); same = [await pg.input_value('#svc-s'), await pg.input_value('#svc-e')]
    ok('TC-A7-S8 [구매자 사이트와 같은 시간으로]', same == buyer, same)
    await pg.select_option('#svc-kind', 'URGENT'); await pg.click('#svc-preset'); await pg.check('#svc-on'); await pg.click('#svc-save'); await W(pg, 900)
    ok('TC-A7-S9 예고: 어느 사이트인지 묻고 관리자 사이트에만 띠', '관리자 사이트를 중지합니다' in asked[-1] and '예고' in await pg.inner_text('#svc-state') and '예정' in await pg.inner_text('#a-svc-bar'), asked)
    v = await c.new_page(); await v.goto(U); await W(v, 1000); ok('TC-A7-S10 구매자 사이트에는 띠도 안내도 없음', await v.locator('#svc-bar').count() == 0 and 'maintenance' not in v.url)
    await try_login(v, 'kim'); code = await v.inner_text('.tcode'); await v.fill('#acodev', code); await v.click('#acode .btn.primary'); await v.wait_for_selector('#dash-cards'); ok('TC-A7-S11 예고 중에는 실무 담당자도 씀', await v.locator('#a-svc-bar').count() == 1)
    # 로그인은 브라우저 탭마다 따로다(sessionStorage). pg = 본부장, v = 실무 담당자
    await pg.fill('#svc-s', dt(-5)); await pg.click('#svc-save'); await W(pg, 900)
    ok('TC-A7-S12 바로 중지되면 한 번 더 알리고, 본부장/팀장은 빨간 띠와 함께 계속 씀', '바로 중지' in asked[-1] and '본부장/팀장만' in await pg.inner_text('#a-svc-bar.stop'), asked[-1:])
    await pg.click('.a-nav a:has-text("회원 목록")'); await pg.wait_for_selector('#g .ag-row'); ok('TC-A7-S13 중지 중 본부장/팀장은 다른 화면도 씀', '/admin/members' in pg.url)
    await v.goto(U + 'admin/products'); await W(v, 1000); ok('TC-A1-M1 실무 담당자는 어느 화면을 열어도 안내', '/admin/maintenance' in v.url and '긴급 점검' in await v.inner_text('#svc-card'), v.url)
    await v.click('#am-retry'); await W(v, 600); ok('TC-A1-M2 중지 중에는 [다시 확인]을 눌러도 그대로', '/admin/maintenance' in v.url)
    w = await c.new_page(); await w.goto(U + 'admin'); await W(w, 900); a = w.url; await w.click('#am-login'); await w.wait_for_selector('#alogin'); await w.fill('#aid', 'kim'); await w.fill('#apw', 'wrong-pw'); await w.click('#alogin .btn.primary'); await W(w, 900); wrong = await w.inner_text('#aerr')
    await w.fill('#apw', 'test1234!'); await w.click('#alogin .btn.primary'); await W(w, 900)
    ok('TC-A1-M3 실무 담당자 로그인: 비밀번호가 틀리면 보통 안내, 맞으면 중지 안내', '/admin/maintenance' in a and '확인해 주세요' in wrong and '/admin/maintenance' in w.url, [a, wrong, w.url])
    await w.click('#am-login'); await w.wait_for_selector('#alogin'); await w.fill('#aid', 'lead'); await w.fill('#apw', 'test1234!'); await w.click('#alogin .btn.primary'); await w.wait_for_selector('.tcode'); await w.fill('#acodev', await w.inner_text('.tcode')); await w.click('#acode .btn.primary')
    await w.wait_for_selector('#dash-cards'); ok('TC-A1-M4 본부장/팀장은 안내 화면의 링크로 로그인', True); await w.close()
    await pg.goto(U + 'admin/notices?tab=svc'); await pg.click('#svc-t-admin'); await pg.check('input[name=svc-use][value=N]'); await pg.click('#svc-save'); await W(pg, 900)
    await v.click('#am-retry'); await W(v, 1200); ok('TC-A1-M5 중지를 끄면 [다시 확인]으로 가려던 화면', v.url.endswith('/admin/products'), v.url); await v.close()
    await pg.goto(U + 'admin/audit'); await W(pg, 1000); ok('TC-A7-S14 감사로그에 어느 사이트인지 남음', '서비스 중지 안내(관리자 사이트)' in await pg.inner_text('main'))

# ── 관리자에게만 보이는 공지와 팝업 (FR-08, FR-48, 12-31)
async def admin_notice(c, pg):
    await admin_login(pg, 'kim'); await pg.goto(U + 'admin/notices'); await pg.click('#new'); await pg.click('#n-site-admin')
    ok('TC-A7-N1 관리자 사이트를 고르면 패치 안내와 팝업이 켜지고 공개 대상은 없음', await pg.is_checked('input[name=n-kind][value=PATCH]') and await pg.is_checked('#npop') and await pg.locator('#n-target').count() == 0)
    await pg.fill('#n-title', '새 판 안내'); await pg.fill('#n-content', '첫 줄\n둘째 줄'); await pg.set_input_files('#nfiles', {'name': '안내.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 test'}); await pg.click('#n-save'); await W(pg, 1000)
    row = await pg.locator('#g .ag-row', has_text='새 판 안내').inner_text(); ok('TC-A7-N2 목록에 보이는 곳', '관리자 사이트' in row and '패치' in row, row)
    await admin_login(pg, 'lee'); await pg.wait_for_selector('#notice-layer .notice'); box = await pg.inner_text('#notice-layer'); tall = await pg.eval_on_selector('#notice-layer .body p', 'e => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)')
    await pg.wait_for_selector('#notice-layer .att a')
    ok('TC-A15-POP 로그인하면 팝업: 패치 안내 표시, 줄바꿈, 첨부', '패치 안내' in box and '새 판 안내' in box and tall > 1.5, [box, tall])
    await pg.click('#notice-layer .foot button:has-text("오늘 하루")'); await pg.reload(); await W(pg, 1200); ok('TC-A15-POP2 [오늘 하루 보지 않기]를 누르면 다시 뜨지 않음', await pg.locator('#notice-layer .notice').count() == 0)
    v = await c.new_page(); await v.goto(U); await W(v, 1200); home = await v.inner_text('body'); await v.goto(U + 'notices'); await W(v, 900); guest = await v.inner_text('body')
    await member_login(v); await v.goto(U + 'notices'); await W(v, 900); member = await v.inner_text('body')
    ok('TC-P6-ADM 구매자(비회원·회원)에게는 팝업도 목록도 없음', all('새 판 안내' not in x for x in (home, guest, member))); await v.close()

# ── 관리자 매뉴얼과 버전 (FR-93, 12-31)
async def guide(c, pg):
    await admin_login(pg, 'kim'); await pg.wait_for_selector('.a-nav .a-new'); ver = await pg.inner_text('#a-ver'); ok('TC-A20-01 메뉴에 NEW, 맨 아래에 버전', re.search(r'\d+\.\d+\.\d+', ver), ver)
    await pg.click('.a-nav a:has-text("관리자 매뉴얼")'); await pg.wait_for_selector('#gd-body'); await W(pg, 900)
    while await pg.locator('#gd-toc .new-tag').count(): await pg.locator('#gd-toc .new-tag').first.click(); await W(pg, 900)
    ok('TC-A20-02 바뀐 장을 모두 읽으면 NEW가 사라지고 최근 바뀐 내용은 남음', await pg.locator('.a-new, #gd-toc .new-tag').count() == 0 and await pg.locator('#gd-recent button').count() >= 1)
    n = await pg.locator('#gd-toc button[data-c]').count(); bad = []
    for i in range(n - 1):
        await pg.locator('#gd-toc button[data-c]').nth(i).click(); await W(pg, 120)
        if len(await pg.inner_text('#gd-effect')) < 20 or '**' in await pg.inner_text('#gd-body') or not await pg.evaluate("document.documentElement.scrollWidth <= innerWidth"): bad.append(await pg.inner_text('#gd-body h2'))
    ok('TC-A20-03 모든 장에 구매자 화면에 미치는 영향이 있고 옆으로 넘치지 않음', n > 20 and not bad, [n, bad])
    await pg.fill('#gd-find', '시험자료 비우면'); await pg.wait_for_selector('.mn-hit'); await pg.locator('.mn-hit', has_text='② 가격').click(); await W(pg, 300)
    ok('TC-A20-04 찾아서 열기', '② 가격' in await pg.inner_text('#gd-body h2')); await pg.click('#gd-go'); await W(pg, 1000); ok('TC-A20-05 [이 화면 열기]', '/admin/products' in pg.url, pg.url)
    await pg.click('#a-ver'); await pg.wait_for_selector('#gd-release'); ok('TC-A20-06 버전을 누르면 버전 기록', re.search(r'\d+\.\d+\.\d+', ver).group() in await pg.inner_text('#gd-release'))
    await admin_login(pg, 'lee'); await W(pg, 800); ok('TC-A20-07 다른 관리자에게는 NEW가 남아 있음', await pg.locator('.a-new').count() == 1)

# 주제마다 새 브라우저에서 로그인부터 시작하므로 하나만 골라 돌려도 된다: python tests/run_all.py --only ops --part stop
PARTS = {'stop': service_stop, 'adminstop': admin_stop, 'adminnotice': admin_notice, 'guide': guide, 'owner': owner, 'substances': substances, 'subexcel': substances_excel, 'import': import_form, 'excel': excel_button, 'traffic': traffic, 'manual': manual}
INIT = "try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,'2999-01-01'))}catch(e){}"
asyncio.run(run_parts(PARTS, U, ok, R, INIT))
