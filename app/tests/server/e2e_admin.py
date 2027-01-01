# 관리자: 목록(검색·정렬·기간·내 담당·페이지), 엑셀, 상세·PDF, 회원, 상품, 양식, 설정, 공지 (서버 연결)
import asyncio, io, time, zipfile
from playwright.async_api import async_playwright
from common import *
ROWS = "e => e.map(x => [...x.querySelectorAll('.ag-cell')].sort((a, b) => a.getAttribute('col-id').slice(1) - b.getAttribute('col-id').slice(1)).map(c => c.innerText.trim()))"


async def rows(p, box='#g'):
    return await p.eval_on_selector_all(box + ' .ag-row', ROWS)


async def open_list(p, path, box='#g'):
    await p.goto(U + 'admin/' + path); await p.wait_for_selector(box + ' .ag-row', timeout=15000); await p.wait_for_timeout(400)
    return await rows(p, box)


async def after(p, act, box='#g'):
    """조건을 바꾸고 서버 답이 온 뒤의 줄"""
    async with p.expect_response(lambda r: '/api/admin/' in r.url and 'page=' in r.url) as got:
        await act
    r = await got.value; await p.wait_for_timeout(300)
    return await rows(p, box), (await r.json())['data']


async def requests(p):
    first = await open_list(p, 'requests'); ok('구매요청 목록', first and first[0][5].endswith('원'), first[:1])
    got, d = await after(p, p.select_option('#f-st', 'UPLOAD_WAIT')); ok('구매요청: 상태', d['total'] > 0 and all(r[6] == '날인본 대기' for r in got), got[:2])
    got, d = await after(p, p.fill('#f-cas', '7440')); ok('구매요청: 상태 + CAS', all('7440' in r[2] and r[6] == '날인본 대기' for r in got) and d['total'] == len(got), (d['total'], got[:2]))
    await after(p, p.select_option('#f-st', '')); got, d = await after(p, p.fill('#f-cas', ''))
    got, d = await after(p, p.click('#g .ag-header-cell[col-id=c2] .ag-header-cell-label')); cas = [r[2] for r in got]; ok('구매요청: CAS 정렬', cas == sorted(cas) and len(set(cas)) > 1, cas)
    got, d = await after(p, p.check('.mine')); mine = d['total']; ok('구매요청: 내 담당', all(r['owner_admin_id'] == 1 for r in d['rows']), d['rows'][:1]); await after(p, p.uncheck('.mine'))
    await p.click('#xls'); await p.wait_for_selector('.modal'); await p.check('.modal input[type=checkbox]')
    name, xl = await download(p, '.modal footer .btn.primary'); d = await call(p, 'settlementRows', {'from': '', 'to': '', 'include_cancel': True}); ok('정산 보고서 엑셀(서버 자료)', xl[:2] == b'PK' and '정산' in name, name)
    ok('정산 보고서: 항목 합계 = 신청서 금액, 취소 포함', d['apps'] and all(sum(l['krw'] for l in a['lines']) == a['total_krw'] for a in d['apps']) and {a['status'] for a in d['apps']} == {'접수완료', '취소'}, d['apps'][:1])
    dash = await call(p, 'getDashboard'); ok('대시보드 내 담당 건수 = 목록 건수', sum(dash['mine_counts'].values()) == mine, (dash['mine_counts'], mine))


async def request_detail(p):
    await open_list(p, 'requests'); await p.fill('#g .gq', '서버시험'); await p.wait_for_timeout(900)
    await p.click('#g .ag-cell[col-id=c8] a >> nth=0'); await p.wait_for_selector('#info'); info = await text(p, '#info')
    ok('구매요청 상세', '용도' in info and '원' in info, info); own = (await text(p, '#owner')).strip(); ok('구매요청 상세: 담당자는 보여 주기만', own and await p.locator('main select').count() == 0, own)
    await p.click('button:has-text("신청서 보기")'); await p.wait_for_selector('.modal img.doc-page', timeout=30000); n = await p.locator('.modal img.doc-page').count(); ok('발행한 신청서 보기(쪽 그림)', n >= 3, n)
    if SHOTS: await p.screenshot(path=os.path.join(SHOTS, 'doc_pages.png'))
    await p.click('.modal header button')
    name, pdf = await download(p, 'button:has-text("PDF")'); ok('신청서 PDF', name.startswith('참조권 구매신청서_') and pdf[:4] == b'%PDF', name)


async def other_lists(p):
    got = await open_list(p, 'quotes'); ok('견적서 발급이력', got and got[0][6].endswith('원'), got[:1])
    got, d = await after(p, p.fill('#f-cas', '108-88')); ok('견적: CAS', got and all('108-88' in r[3] for r in got), got[:1])
    await p.click('#g a.qno >> nth=0'); ok('견적서 보기', await wait(p, '.modal .qdoc', '견적')); await p.click('.modal footer .btn.ghost')
    got = await open_list(p, 'inquiries'); ok('문의 이력', got and '서버시험' in ''.join(got[0]), got[:1])
    await p.click('#g [data-user] >> nth=0'); ok('문의자 상세', await wait(p, '.modal', '서버시험'))
    got = await open_list(p, 'mails'); ok('업무메일 이력', bool(got)); got, d = await after(p, p.select_option('#f-k', 'INQUIRY')); ok('메일: 구분', got and all(r[2] == '문의' for r in got), got[:1])
    ok('메일: 결과 칸', all(r[1] in ('보냄', '실패', '보내는 중', '기록만') for r in got), got[:1]); got, d = await after(p, p.select_option('#f-result', 'FAIL')); ok('메일: 실패만', all(r['send_status_cd'] == 'FAIL' for r in d['rows']), d['rows'][:1])
    got = await open_list(p, 'sys-mails'); ok('시스템 메일', bool(got))


async def audit(p):
    got = await open_list(p, 'audit'); ok('감사로그 20줄씩', len(got) == 20, len(got)); total = int((await text(p, '#g .prange')).split('/')[1])
    next1, d = await after(p, p.click('#g .pnav button[aria-label=다음]')); ok('감사로그: 다음 페이지', next1[0] != got[0] and (await text(p, '#g .prange')).startswith('21 ~ 40'), await text(p, '#g .prange'))
    got, d = await after(p, p.select_option('#g .psize', '1000')); ok('감사로그: 1,000줄씩', len(d['rows']) == min(1000, d['total']), len(d['rows']))
    got, d = await after(p, p.select_option('#f-r', 'FAIL')); ok('감사로그: 실패만', all(r['result_cd'] == 'FAIL' for r in d['rows']), d['total'])
    await after(p, p.select_option('#f-r', '')); got, d = await after(p, p.select_option('#f-a', 'LOGIN')); n = d['total']; ok('감사로그: 구분', n and all(r['action_cd'] == 'LOGIN' for r in d['rows']))
    name, xl = await download(p, 'button:has-text("엑셀 다운로드")'); sheet = zipfile.ZipFile(io.BytesIO(xl)).read('xl/worksheets/sheet1.xml').decode()
    ok('감사로그 엑셀: 조건에 맞는 전체', sheet.count('<row ') in (n + 1, n + 2), (sheet.count('<row '), n, total))
    await after(p, p.select_option('#f-a', '')); await p.click('#g .ag-header-cell[col-id=c2] .ag-header-cell-filter-button'); await p.wait_for_selector('.ag-filter input[type=text]')
    got, d = await after(p, p.locator('.ag-filter input[type=text]').first.fill('hong')); ok('감사로그: 칸 찾기(서버)', d['total'] and all('hong' in r['actor_id'] for r in d['rows']), d['total'])
    await p.keyboard.press('Escape'); got, d = await after(p, p.click('.ag-clear')); ok('칸 필터 지우기', d['total'] > n, d['total'])
    got, d = await after(p, p.fill('#g .d1', '2030-01-01')); ok('감사로그: 기간', d['total'] == 0 and await wait(p, '#g', '조건에 맞는 자료가 없습니다'))


async def members(p):
    got = await open_list(p, 'members'); ok('회원 목록', bool(got)); got, d = await after(p, p.fill('#f-co', '서버 시험')); ok('회원: 회사명(띄어쓰기 무시)', got and all('서버시험' in r[0] for r in got), got[:1])
    await p.click('#g [data-ed] >> nth=0'); await p.fill('#me-pos', '차장' + str(random.randint(1, 999))); await p.click('#me-save'); ok('회원 정보 수정', await wait(p, 'body', '저장했습니다: 직책'))
    await p.wait_for_timeout(500); await p.click('#g [data-ed] >> nth=0'); await p.click('#me-temp-btn'); mail = await text(p, '.modal >> nth=-1'); ok('임시 비밀번호: 등록된 이메일 안내', '@example.com' in mail, mail)
    await p.click('#me-temp-ok-btn'); await p.wait_for_selector('#me-temp-ok'); ok('임시 비밀번호 발송', True); await p.locator('.modal footer .btn.ghost').first.click()
    await p.click('#m-view button >> nth=1'); await p.wait_for_selector('#gc .ag-row'); await p.fill('#gc .gq', '예시화학'); await p.wait_for_selector('#gc [data-co="123-45-67890"]'); got = await rows(p, '#gc'); ok('회사별 보기', got and any('예시화학' in r[0] for r in got), got[:2])
    await p.click('#gc [data-co="123-45-67890"]'); ok('회사 소속 회원', await wait(p, '#co-members', 'hong01'))


async def products(p):
    await open_list(p, 'products'); n = int((await p.inner_text('#g .prange')).split('/')[-1].replace(',', '')); ok('상품 목록', n >= 7, n)
    got, d = await after(p, p.check('.mine')); ok('상품: 내 담당', d['total'] < n and all(r['owner_admin_id'] == 1 for r in d['rows']), d['rows'][:1]); await after(p, p.uncheck('.mine'))
    got, d = await after(p, p.click('#p-stopped')); ok('상품: 판매중지만 따로 보기', all(r['status_cd'] == 'STOPPED' for r in d['rows']), d['total']); n_all = n + d['total']; got, d = await after(p, p.click('#p-stopped')); ok('상품: 판매중만', d['total'] == n and all(r['status_cd'] == 'ON_SALE' for r in d['rows']), d['total'])
    for sel, value, col, want in (('#f-k', 'N', 3, '비판매'),):
        got, d = await after(p, p.select_option(sel, value)); ok(f'상품: {sel}={value}', all(r[col].startswith(want) for r in got), [r[col] for r in got]); await after(p, p.select_option(sel, ''))
    got, d = await after(p, p.select_option('#f-c', 'Y')); ok('상품: 화산협만', d['rows'] and all(r['kcia_yn'] == 'Y' for r in d['rows']), d['rows'][:1]); await after(p, p.select_option('#f-c', ''))
    await after(p, p.fill('#g .gq', '7440-02-0')); await p.wait_for_timeout(400)  # 상품이 많으면 첫 쪽에 없다
    sel = '#g .ag-row:has-text("7440-02-0") >> .owner-sel'; own = await p.input_value(sel); other = next(v for v in await p.eval_on_selector_all(sel + ' >> option', 'e => e.map(o => o.value)') if v not in (own, ''))
    for who in (other, own):  # 물질의 담당자를 바꿨다가 되돌림. 목록을 다시 읽은 뒤에 다음 것을 고른다
        await p.select_option(sel, who); await p.wait_for_selector('#owner-confirm'); t = await text(p, '#owner-confirm'); await after(p, p.click('#owner-ok')); await p.wait_for_timeout(500); now = await p.input_value(sel); ok('상품: 담당자 변경 저장', now == who, (now, who))
    ok('상품: 담당자 변경 확인 창(건수·물질)', '구매요청 ' in t and '건과 문의' in t and '→' in t, t)
    await p.click('#p-xls'); ok('상품 엑셀 창: 전체 수', await wait(p, '.modal .xl', f'{n_all}개')); name, xl = await download(p, '#px-go'); ok('상품 엑셀', xl[:2] == b'PK' and len(xl) > 5000, name)
    await p.click('#g a.btn >> nth=0'); began = time.time(); await p.wait_for_selector('#p-owner', timeout=15000); took = time.time() - began; await p.wait_for_timeout(300)
    names = await p.eval_on_selector_all('main input', 'e => e.map(x => x.value)'); ok('상품 수정 화면', any(re.match(r'\d+-\d\d-\d$', v) for v in names), names[:6]); ok('상품 수정 화면: 3초 안에 열림', took < 3, f'{took:.1f}초')
    d = await call(p, 'adminDocData'); ok('미리보기 자료', len(d['products']) == n_all and d['COMMONAPP']['kc']['notes'] and d['ALPHA']['nc'] and d['APPFORMS']['toc']['head'], str(d)[:200])


async def settings(p):
    await p.goto(U + 'admin/forms'); await p.wait_for_selector('.a4doc'); a4 = await text(p, '.a4doc >> nth=0'); ok('양식 관리: 미리보기', '참조권' in a4 and '[별지 2]' in a4, a4[:200])
    ok('양식 관리: 버전 이력', await p.locator('#f-hist li').count() >= 1)
    got = await open_list(p, 'fx', 'main'); ok('환율 이력', bool(got))
    got = await open_list(p, 'accounts', 'main') if False else None
    for path, word in (('seller', '티오이십일'), ('quote-setting', '견적'), ('admins', 'lead'), ('me', 'lead')):
        await p.goto(U + 'admin/' + path); await p.wait_for_timeout(1500); body = await text(p, 'body'); vals = ' '.join(await p.eval_on_selector_all('input,textarea', 'e => e.map(x => x.value)'))
        ok('화면 열림: ' + path, word in body + vals and '일시적인 오류' not in body, body[:200])


async def december_fields(p):
    """12-30에 더한 칸이 서버에 저장되고 다시 열어도 그대로인지 보고, 끝나면 되돌린다 (FR-41·64·85)"""
    other = '#q-valid-other '
    async def save_months(n):
        await p.goto(U + 'admin/quote-setting'); await p.wait_for_selector(other + '.n'); old = await p.input_value(other + '.n'); await p.check(other + 'input[value=M]'); await p.fill(other + '.n', n)
        await p.click('#qform .btn.primary'); await wait(p, '.toast', '저장했습니다'); await p.reload(); await p.wait_for_selector(other + '.n'); return old, await p.input_value(other + '.n')
    old, now = await save_months('3'); ok('비화산협 견적유효기간 저장', now == '3', now); await save_months(old)
    toluene = next(x for x in (await call(p, 'adminDocData'))['products'] if x['cas'] == '108-88-3'); path = U + f"admin/products/{toluene['id']}"
    async def marks():
        await p.goto(path); await p.wait_for_selector('#p-carc'); await p.wait_for_timeout(500); return await p.is_checked('#p-noncarc'), await p.is_checked('#p-carc')
    before = await marks(); await p.click('#p-carc'); await p.click('[data-sec=가격]'); await wait(p, '.toast', '저장'); after_save = await marks(); ok('비발암과 발암을 함께 표시', after_save == (True, not before[1]), (before, after_save))
    await p.click('#p-carc'); await p.click('[data-sec=가격]'); await wait(p, '.toast', '저장')
    await p.goto(path); await p.wait_for_selector('#p-keco'); first = await p.input_value('#p-keco'); await p.fill('#p-keco', '환경공단 안내 시험'); await p.click('[data-sec=견적]'); await wait(p, '.toast', '저장'); await p.goto(path); await p.wait_for_selector('#p-keco'); await p.wait_for_timeout(500); ok('환경공단 안내 문구 저장', await p.input_value('#p-keco') == '환경공단 안내 시험')
    await p.fill('#p-keco', ''); await p.click('[data-sec=견적]'); await wait(p, '.toast', '저장'); await p.goto(path); await p.wait_for_selector('#p-keco'); await p.wait_for_timeout(500); ok('환경공단 안내를 비우고 저장하면 빈칸 그대로', await p.input_value('#p-keco') == '')
    await p.fill('#p-keco', first); await p.check('[data-f=alpha] input[value=N]'); await p.click('[data-sec=견적]'); await wait(p, '.toast', '저장'); await p.goto(path); await p.wait_for_selector('#p-keco'); await p.wait_for_timeout(500); ok("α 안내 박스 '표시 안 함' 저장, 환경공단 안내는 처음대로", await p.is_checked('[data-f=alpha] input[value=N]') and await p.input_value('#p-keco') == first)
    await p.check('[data-f=alpha] input[value=Y]'); await p.click('[data-sec=견적]'); await wait(p, '.toast', '저장')
    # 견적 담당자는 ① 상품에서 저장하고 ③ 견적 저장으로는 바뀌지 않는다. 금액은 9자리까지 (2027-01-01)
    async def quoter(pick, sec): await p.goto(path); await p.wait_for_selector('#q-name'); await p.wait_for_timeout(500); was = await p.input_value('#q-name'); await p.select_option('#q-name', pick); await p.click(f'[data-sec={sec}]'); await wait(p, '.toast', '저장'); await p.goto(path); await p.wait_for_selector('#q-name'); await p.wait_for_timeout(500); return was, await p.input_value('#q-name')
    was, now = await quoter('3', '상품'); ok('견적 담당자: [상품 저장]으로 저장', now == '3', (was, now)); _, kept = await quoter('4', '견적'); ok('견적 담당자: [견적 저장]으로는 그대로', kept == '3', kept); await quoter(was, '상품')
    over = await call(p, 'saveProduct', {'section': 'PRICE', 'product': {'product_id': toluene['id']}, 'prices': [{'item_cd': 'OP', 'price_amt': '1000000000', 'currency_cd': 'KRW'}]}); ok('가격 10자리는 서버가 거절', '9자리까지' in over.get('message', ''), over)
    old = await call(p, 'listAlphas'); common = {k: old[k] for k in ('cn', 'cc', 'cb')}; await p.goto(U + 'admin/forms'); await p.wait_for_selector('#alpha-text'); await p.check('input[name=alpha-kind][value=cn]'); await p.fill('#alpha-text', '서버 시험 {비발암 금액}'); await p.click('#alpha-save'); await wait(p, '.toast', '저장')
    ok('α 공통 문구 저장', (await call(p, 'listAlphas'))['cn'] == ['서버 시험 {비발암 금액}']); await call(p, 'saveAlphaTexts', {'texts': common}); ok('α 공통 문구 되돌림', (await call(p, 'listAlphas'))['cn'] == common['cn'])
    await p.goto(U + 'admin/quote-setting'); await p.wait_for_selector('#q-prev-all')
    for k in ('one', 'all'): await p.click('#q-prev-' + k); await p.wait_for_selector('.modal .qdoc'); ok('견적서 양식 미리보기: ' + k, '견적번호 : 미리보기' in await text(p, '.modal')); await p.locator('.modal footer .btn.ghost').click()


async def fx_fetch(p):
    """[지금 환율 가져오기]: 은행 대신 정해 둔 답으로 안내 문구를 본다(실제 은행 연결은 서버 시험과 손으로 확인)"""
    await p.goto(U + 'admin/fx'); await p.wait_for_selector('#fx-fetch'); t = await text(p, '#fx-cur')
    c = await call(p, 'getFxCurrent'); line = await p.locator('#fx-cur dd:has(#fx-src)').inner_text(); nm = c.get('reg_admin_nm'); ok('은행명 줄: 버튼·직접 입력은 관리자 이름, 자동은 API 가져오기만', (nm in line and 'API 가져오기' not in line) if nm else 'API 가져오기' in line, line)
    ok('환율: 업데이트 시간·자동 시각·살 때·팔 때', all(w in t for w in ('영업일 오전 11시 전후', '11:10 (실패하면 11:40 · 13:00 · 15:00에 다시 시도)', '살 때', '팔 때')) and '기대 고시일' not in t, t)
    answers = [(200, {'data': {'status': 'SAVED', 'notice_dt': '2026-12-24'}}, '12-24 환율로 갱신했습니다'), (200, {'data': {'status': 'SAME', 'notice_dt': '2026-12-24'}}, '이미 최신 환율'),
               (200, {'data': {'status': 'NOT_YET', 'notice_dt': '2026-12-24'}}, '아직 나오지 않아'), (503, {'code': 'FX_FETCH_FAIL', 'message': '연결하지 못했습니다.'}, '연결하지 못했습니다')]
    for status, body, words in answers:
        await p.route('**/api/admin/fx/fetch', lambda route: route.fulfill(status=status, json=body)); await p.click('#fx-fetch'); ok('환율 가져오기 안내: ' + words, await wait(p, '#fx-fetch-msg', words)); await p.unroute('**/api/admin/fx/fetch')
    await until_true(p, "() => !document.querySelector('#fx-fetch').disabled", None)
    await p.click('#fx-feed-off'); ask = await text(p, '.modal'); await p.click('.modal footer .btn:not(.primary)'); ok('가져오기 중단: 확인 창, 취소하면 그대로', '중단할까요' in ask and '적용 환율' in ask and await p.locator('#fx-feed-off').count() == 1, ask)
    try:
        await p.click('#fx-feed-off'); await p.click('#fx-feed-ok'); await p.wait_for_selector('#fx-feed-on'); await wait(p, '#fx-chip', '가져오기 중단 중')
        ok('가져오기 중단: 맨 위 표시·누가 언제·버튼 막힘', '가져오기 중단 중' in await text(p, '#fx-chip') and '에 중단' in await text(p, '#fx-feed') and await p.is_disabled('#fx-fetch'), await text(p, '#fx-cur'))
        if SHOTS: await p.screenshot(path=os.path.join(SHOTS, 'fx-stopped.png'))
        got = await call(p, 'fetchFxRate'); ok('가져오기 중단: 서버도 거절', '중단되어' in got.get('message', ''), got)
        await p.reload(); ok('가져오기 중단: 새로 열어도 유지', await wait(p, '#fx-feed', '중단됨'))
    finally:
        await call(p, 'switchFxFeed', {'on': True})
    await p.reload(); ok('가져오기 다시 시작', await wait(p, '#fx-feed', '켜짐') and '중단 중' not in await text(p, '#fx-chip'))


async def notices(p):
    title = '서버 시험 공지 ' + str(random.randint(1000, 9999)); await open_list(p, 'notices'); await p.click('#new'); await p.fill('#n-title', title); await p.fill('#n-content', '본문입니다')
    await p.set_input_files('#nfiles', {'name': '안내.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 n'}); await p.click('#n-save'); ok('공지 등록', await wait(p, '#g', title))
    await p.locator(f'#g .ag-row:has-text("{title}") [data-ed]').click(); await p.wait_for_selector('#nlist')
    ok('공지 수정 창: 본문·첨부', await p.input_value('#n-content') == '본문입니다' and '안내.pdf' in await text(p, '#nlist'))
    await p.fill('#n-title', title + '!'); await p.click('#n-save'); ok('공지 수정', await wait(p, '#g', title + '!'))
    await p.locator(f'#g .ag-row:has-text("{title}") [data-ed]').click(); await p.click('.modal .btn.danger'); await p.wait_for_timeout(900); ok('공지 삭제', title not in await text(p, '#g'))


async def dashboard(p):
    await p.goto(U + 'admin'); await p.wait_for_selector('#dash-cards'); ok('대시보드', await p.locator('.dash-card').count() == 3)
    ok('대시보드 칩', '전체' in await text(p, '.dash-chips'), await text(p, '.dash-chips'))


async def main():
    errors = []; steps = [dashboard, requests, request_detail, other_lists, audit, members, products, settings, december_fields, fx_fetch, notices]
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); p = await new_page(b, errors); await login(p, True, 'lead')
        for step in steps:
            try:
                await step(p)
            except Exception as e:
                ok(step.__name__ + ' 진행 중 멈춤', False, (p.url, str(e)[:300])); await p.screenshot(path=os.path.join(os.environ.get('SHOTS', '.'), f'fail_{step.__name__}.png'))
        await close(b)
    finish(errors)
asyncio.run(main())
