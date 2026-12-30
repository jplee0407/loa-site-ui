# 견적 수기 발급 (FR-91, SCR-A-18)을 서버에 연결해 끝까지: 발급 → 견적서 PDF → 신청서 확인·PDF → 이력·엑셀 (2026-12-29)
from common import *
import io, openpyxl
from playwright.async_api import async_playwright

LINE = 'tr:has(.qno)'


async def saved(p, selector):
    async with p.expect_download(timeout=60000) as d: await p.click(selector)
    f = await d.value; return f.suggested_filename, open(await f.path(), 'rb').read()


async def add(p, word):
    await p.fill('#mq-q', word); await p.click('.mq-search .btn'); await p.locator(f'#mq-found tr:has-text("{word}") .btn.primary').first.click()
    await p.wait_for_selector('#mq-pick:enabled')


async def issue(p, company):
    await p.goto(U + 'admin/manual-quotes'); await p.click('#mq-new'); await p.check('#mq-size input[value=MEDIUM]')
    await add(p, '7440-02-0'); await p.click('#mq-pick'); await p.wait_for_selector('#mq-items .act .btn')
    await add(p, '108-88-3'); await p.check('#pick-reg input[value=CHG]'); await p.check('#pick-chg input[value=ADD]'); await p.wait_for_timeout(900)
    await p.wait_for_selector('#mq-pick:enabled'); await p.click('#mq-pick'); await p.wait_for_selector('#mq-kind')
    for k, v in [('company', company), ('ceo', '홍길동'), ('bizno', '1198134254'), ('addr', '서울시 시험구 1'), ('name', '김수기'), ('email', 'manual@example.com')]: await p.fill('#mq-' + k, v)
    before = await text(p, '#mq-total'); await p.click('#mq-preview'); await p.wait_for_selector('.modal .qdoc')
    ok('미리보기 통합 1부', await p.locator('.modal .qdoc').count() == 1 and company in await text(p, '.modal')); await p.locator('.modal footer .btn').last.click()
    await p.check('#mq-size input[value=LARGE]'); await p.wait_for_selector('#mq-issue:enabled'); await p.wait_for_timeout(900); large = await text(p, '#mq-total')
    ok('기업 구분을 바꾸면 금액 다시 계산', large != before, [before, large])
    await p.locator('#mq-items tbody tr >> nth=0').locator('.btn:text-is("발급")').click(); await p.wait_for_selector('#mq-items .mq-no'); one = re.search(r'M-\d{8}-\d{3}', await text(p, '#mq-items')); ok('줄의 [발급]은 그 물질만 따로', one is not None)
    await p.click('#mq-issue'); await p.wait_for_selector('#mq-done'); body = await text(p, '#mq-done'); no = re.search(r'M-\d{8}-\d{3}', body).group()
    ok('발급한 금액이 화면에서 본 금액과 같음', await text(p, '#mq-total') == large, body[:200]); return no


async def documents(p, no):
    name, data = await saved(p, '#mq-quote-pdf'); ok('서버가 만든 통합 견적서 PDF 1부', data[:4] == b'%PDF' and no in name, name)
    await p.select_option('#mq-party', 'PARTY'); await p.fill('#mq-ceo', '이대표'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit')
    ok('신청서 번호', no + '-2-v1' in await text(p, '#mq-apps'))
    name, data = await saved(p, '#mq-apps .btn >> nth=1'); ok('신청서 PDF', data[:4] == b'%PDF' and name.endswith('.pdf'), name)
    await p.click('#mq-edit'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit'); same = '-v2' not in await text(p, '#mq-apps')
    await p.click('#mq-edit'); await p.fill('#mq-addr', '부산시 시험구 2'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit'); ok('고친 것만 새 버전', same and no + '-1-v2' in await text(p, '#mq-apps'))


async def history(p, no, company):
    await p.click('#mq-back'); await p.wait_for_selector('#mq-quo ' + LINE); await p.fill('#mq-find', company); await p.click('#mq-go'); await p.wait_for_timeout(900)
    none = await p.locator('#mq-quo ' + LINE).count(); await p.fill('#mq-find', '없는회사이름'); await p.click('#mq-go'); await p.wait_for_timeout(900); ok('없는 이름으로 찾으면 비어 있음', none and not await p.locator('#mq-quo ' + LINE).count())
    await p.fill('#mq-find', company); await p.click('#mq-go'); await p.wait_for_timeout(900); row = await text(p, '#mq-quo ' + LINE + ' >> nth=0'); ok('견적서 이력에서 업체명으로 찾기(줄 발급과 통합 2건)', await p.locator('#mq-quo ' + LINE).count() == 2 and no in row and '외 1건' in row and '신청서 보기' in row, row)
    await p.click(f'#mq-quo .qno:has-text("{no}")'); await p.wait_for_selector('.modal .qdoc'); ok('이력에서 견적서 보기', await p.locator('.modal .qdoc').count() == 1); await p.locator('.modal footer .btn.ghost').click()
    name, data = await saved(p, '#mq-xls'); ws = openpyxl.load_workbook(io.BytesIO(data)).active; ok('엑셀은 물질마다 한 줄', ws.max_row == 4, ws.max_row)
    await p.click('#mq-quo .btn:has-text("신청서 보기")'); await p.wait_for_selector('#mq-app ' + LINE); await p.wait_for_timeout(700)
    ok('신청서 이력은 마지막 버전만', await p.locator('#mq-app ' + LINE).count() == 2, await text(p, '#mq-app'))
    await p.locator('#mq-app .btn:has-text("고치기")').first.click(); await p.wait_for_selector('#mq-ok')
    ok('[고치기]에 지난번 값', [await p.input_value('#mq-' + k) for k in ('addr', 'ceo', 'party')] == ['부산시 시험구 2', '이대표', 'PARTY'])


async def issued_list(p, no, company):
    await p.goto(U + 'admin/quotes'); await p.wait_for_selector('#g .ag-row'); await p.select_option('#f-how', 'MANUAL'); await p.wait_for_timeout(900)
    row = await text(p, f'#g .ag-row:has-text("{no}")'); kinds = set(await p.eval_on_selector_all('#g .ag-row .tag', 'e => e.map(x => x.innerText)'))
    ok('견적발급 이력에서 [수기]만 보기: 업체명, 담당자, 두 물질', company in row and '김수기' in row and '니켈, 톨루엔' in row and kinds == {'수기'}, [row, kinds])
    await p.click(f'#g [data-qno="{no}"]'); await p.wait_for_selector('.modal .qdoc'); ok('견적발급 이력에서 수기 견적서 열기', company in await text(p, '.modal')); await p.locator('.modal footer .btn.ghost').click()
    await p.select_option('#f-how', 'SYSTEM'); await p.wait_for_timeout(900); ok('[시스템]만 보면 수기는 없음', no not in await text(p, '#g'))
    await p.goto(U + 'admin'); await p.wait_for_selector('#dp-quote'); part = [int(x) for x in re.findall(r'\d+', await text(p, '#dp-quote'))]; total = int((await text(p, '#dc-quote .dc-month')).replace(',', ''))
    ok('대시보드 견적이력: 합계 = 시스템 + 수기', len(part) == 2 and sum(part) == total and part[1] > 0 and await p.locator('#dp-buy').count() == 0, [part, total])


async def main():
    errors = []; company = '수기시험' + str(random.randint(10000, 99999)) + '(주)'
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); p = await new_page(b, errors); await login(p, True, 'kim')
        try:
            no = await issue(p, company); await documents(p, no); await history(p, no, company); await issued_list(p, no, company)
        except Exception as e:
            ok('진행 중 멈춤', False, (p.url, str(e)[:300])); await p.screenshot(path=os.path.join(os.environ.get('SHOTS', '.'), 'fail_manual.png'))
        await close(b)
    finish(errors)
asyncio.run(main())
