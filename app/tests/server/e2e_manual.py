# 견적 및 신청서 수기 발급 (FR-91, SCR-A-18)을 서버에 연결해 끝까지: 발급 → 견적서 PDF → 신청서 확인·PDF → 이력·엑셀 (2026-12-29)
from common import *
import io, openpyxl
from playwright.async_api import async_playwright

LINE = 'tr:has(.qno)'


async def saved(p, selector):
    async with p.expect_download(timeout=60000) as d: await p.click(selector)
    f = await d.value; return f.suggested_filename, open(await f.path(), 'rb').read()


async def find(p, word):
    await p.fill('#mq-q', word); await p.click('.mq-search .btn'); await p.locator(f'#mq-found tr:has-text("{word}") .btn.primary').first.click(); await p.wait_for_selector('.modal [data-act=add]:enabled')


async def put(p): await p.click('.modal [data-act=add]:enabled'); await p.wait_for_selector('#cart-added')


async def tab(p, name, wait): await p.click('#mq-tab-' + name); await p.wait_for_selector(wait); await p.wait_for_timeout(700)


async def view_number(p):  # 발급하면 바로 열리는 견적서의 번호
    await p.wait_for_selector('.modal .qdoc'); return re.search(r'M-\d{8}-\d{3}', await text(p, '.modal')).group()


async def issue(p, company):
    await p.goto(U + 'admin/manual-quotes'); await p.wait_for_selector('#mq-form'); await p.check('#mq-size input[value=MEDIUM]')
    for k, v in [('company', company), ('ceo', '홍길동'), ('bizno', '1198134254'), ('addr', '서울시 시험구 1'), ('name', '김수기'), ('email', 'manual@example.com')]: await p.fill('#mq-' + k, v)
    await p.click('#mq-save'); await p.wait_for_selector(f'#mq-customer option:checked:has-text("{company}")', state='attached'); ok('고객사 저장', '저장' in await text(p, '#mq-saved'))
    await find(p, '7440-02-0'); await put(p); await p.locator('.modal footer .btn.ghost').first.click()
    await find(p, '108-88-3'); await p.check('#pick-reg input[value=CHG]'); await p.check('#pick-chg input[value=ADD]'); await p.wait_for_timeout(900); await put(p); await p.click('#mq-to-cart'); await p.wait_for_selector('#mq-items tbody tr >> nth=1'); before = await text(p, '#mq-items tbody')
    await tab(p, 'issue', '#mq-size'); await p.check('#mq-size input[value=LARGE]'); await p.click('#mq-save'); await p.wait_for_timeout(900); await tab(p, 'cart', '#mq-items tbody tr'); large = await text(p, '#mq-items tbody')
    ok('기업 구분을 바꿔 저장하면 금액 다시 계산', large != before, [before, large])
    await p.locator('#mq-items tr:has-text("7440-02-0") [data-issue]').click(); one = await view_number(p); await p.locator('.modal footer .btn.ghost').first.click(); await p.wait_for_selector('#mq-items [data-view]'); ok('줄의 [견적서 발급]은 그 물질만', await p.locator('#mq-items [data-view]').count() == 1)
    await p.check('#mq-all'); await p.click('#mq-issue-all'); no = await view_number(p); ok('통합 견적서가 1부로 열림', no != one and await p.locator('.modal .qdoc').count() == 1 and company in await text(p, '.modal'))
    name, data = await saved(p, '.modal footer .btn.primary'); ok('견적서 창에서 PDF 받기', data[:4] == b'%PDF' and no in name, name); await p.locator('.modal footer .btn.ghost').first.click()
    await p.wait_for_timeout(700); await p.locator('#mq-items [data-apply]').first.click(); await p.wait_for_selector('#mq-done'); return no


async def documents(p, no):
    name, data = await saved(p, '#mq-quote-pdf'); ok('서버가 만든 통합 견적서 PDF 1부', data[:4] == b'%PDF' and no in name, name)
    await p.select_option('#mq-party', 'PARTY'); await p.fill('#mq-ceo', '이대표'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit')
    ok('신청서 번호', no + '-2-v1' in await text(p, '#mq-apps'))
    name, data = await saved(p, '#mq-apps .btn >> nth=1'); ok('신청서 PDF', data[:4] == b'%PDF' and name.endswith('.pdf'), name)
    await p.click('#mq-edit'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit'); same = '-v2' not in await text(p, '#mq-apps')
    await p.click('#mq-edit'); await p.fill('#mq-addr', '부산시 시험구 2'); await p.click('#mq-ok'); await p.wait_for_selector('#mq-edit'); ok('고친 것만 새 버전', same and no + '-1-v2' in await text(p, '#mq-apps'))


async def history(p, no, company):
    await p.click('#mq-back'); await tab(p, 'quote', '#mq-quo ' + LINE); await p.fill('#mq-find', company); await p.click('#mq-go'); await p.wait_for_timeout(900)
    none = await p.locator('#mq-quo ' + LINE).count(); await p.fill('#mq-find', '없는회사이름'); await p.click('#mq-go'); await p.wait_for_timeout(900); ok('없는 이름으로 찾으면 비어 있음', none and not await p.locator('#mq-quo ' + LINE).count())
    await p.fill('#mq-find', company); await p.click('#mq-go'); await p.wait_for_timeout(900); row = await text(p, '#mq-quo ' + LINE + ' >> nth=0'); ok('견적서 이력에서 업체명으로 찾기(줄 발급과 통합 2건)', await p.locator('#mq-quo ' + LINE).count() == 2 and no in row and '외 1건' in row and '신청서 보기' in row, row)
    await p.click(f'#mq-quo .qno:has-text("{no}")'); await p.wait_for_selector('.modal .qdoc'); ok('이력에서 견적서 보기', await p.locator('.modal .qdoc').count() == 1); await p.locator('.modal footer .btn.ghost').click()
    name, data = await saved(p, '#mq-xls'); ws = openpyxl.load_workbook(io.BytesIO(data)).active; ok('엑셀은 물질마다 한 줄', ws.max_row == 4, ws.max_row)
    await p.click('#mq-quo .btn:has-text("신청서 보기")'); await p.wait_for_selector('#mq-app ' + LINE); await p.wait_for_timeout(700)
    ok('신청서 이력은 마지막 버전만', await p.locator('#mq-app ' + LINE).count() == 2, await text(p, '#mq-app'))
    await p.locator('#mq-app .btn:has-text("고치기")').first.click(); await p.wait_for_selector('#mq-ok')
    ok('[고치기]에 지난번 값', [await p.input_value('#mq-' + k) for k in ('addr', 'ceo', 'party')] == ['부산시 시험구 2', '이대표', 'PARTY'])


async def issued_list(p, no, company):
    await p.goto(U + 'admin/quotes'); await p.wait_for_selector('#g'); await p.wait_for_timeout(1200); ok('견적발급 이력에 수기 견적서는 없음', no not in await text(p, '#g') and await p.locator('#f-how').count() == 0)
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
