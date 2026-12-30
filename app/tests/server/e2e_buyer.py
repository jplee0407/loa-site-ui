# 구매자: 가입 → 로그인 → 검색 → 카트 → 견적서 → 신청서 → PDF → 날인본 → 취소 (서버 연결)
#   휴대폰 크기로: python tests/server/e2e_buyer.py --phone [webkit]
import asyncio, random
from playwright.async_api import async_playwright
from common import *


async def signup(p, uid):
    await p.goto(U + 'signup'); await p.check('#agree-all'); await p.click('.step >> nth=0 >> .btn.primary')
    await p.fill('#bizno', biz_no()); await p.click('#biz-check'); await wait(p, '#biz-msg', '처음 가입')
    await p.fill('#company', '서버시험(주)'); await p.fill('#ceo', '이대표'); await p.select_option('#csize', 'LARGE')
    await p.click('#addr-btn'); await p.fill('#akw', '서초대로 350'); await p.click('#aq .btn'); await p.click('#ares li >> nth=0 >> button'); await p.fill('#addr2', '5층')
    await p.set_input_files('#bizfile', {'name': 'biz.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 test'})
    await p.click('.step >> nth=1 >> .btn.primary')
    await p.fill('#uid', 'hong01'); await p.click('#idcheck'); ok('가입: 이미 있는 아이디', await wait(p, '#idmsg', '이미 사용'))
    await p.fill('#uid', uid); await p.click('#idcheck'); await wait(p, '#idmsg', '사용할 수')
    await p.fill('#pw1', 'testpass12!'); await p.fill('#pw2', 'testpass12!'); await p.fill('#mname', '시험자')
    await p.fill('#phone', '010-1111-2222'); await p.fill('#email', uid + '@example.com')
    await p.click('#code-send')
    await p.fill('#ecode', await mail_code(p, '#ecode-test .tcode')); await p.click('#code-ok'); await wait(p, '#ecode-msg', '인증이 완료'); await layout(p, '가입')
    await p.click('.step >> nth=2 >> .btn.primary'); ok('회원가입 완료', await wait(p, 'main', '회원가입이 완료되었습니다'), await text(p, 'main'))


async def put_in_cart(p, cas):
    await p.goto(U + 'search?q=' + cas); await p.click('#results tbody tr >> nth=0 >> .btn')
    await p.wait_for_selector('.modal [data-item=STAMP]'); await p.click('.modal [data-act=add]')
    ok('카트에 담기 ' + cas, await wait(p, '.modal', '담았습니다'))


async def quote(p):
    await p.goto(U + 'cart'); await p.wait_for_selector('#cart tbody tr >> nth=1')
    amounts = await p.eval_on_selector_all('#cart tbody tr', 'e => e.map(r => r.cells[6].innerText.trim())')
    ok('카트: 견적서를 받기 전', await p.locator('#cart [data-quote-one]').count() == 2 and await p.locator('#cart a.btn').count() == 0)
    ok('카트 금액', len(amounts) == 2 and all(a.endswith('원') for a in amounts), amounts)
    await layout(p, '카트'); await p.check('#chk-all'); await p.click('[data-quote=all]'); await p.wait_for_selector('.modal .qdoc.q2')
    q = await text(p, '.modal .qdoc'); ok('통합 견적서', '서버시험(주)' in q and '7440-02-0' in q and '108-88-3' in q, q[:300])
    await layout(p, '견적서', '.modal'); name, pdf = await download(p, '.modal footer .btn.primary')
    ok('견적서 PDF(서버가 만듦)', re.match(r'견적서_.*_Q-\d{8}-\d{3}\.pdf$', name) and pdf[:4] == b'%PDF', name)
    await p.click('.modal footer .btn.ghost'); await p.wait_for_selector('#cart [data-quote-view] >> nth=1'); ok('카트: 통합 견적서를 받으면 두 줄 모두 [신청서 작성]', await p.locator('#cart tbody a.btn').count() == 2)


async def apply(p):
    await p.locator('#cart tbody tr:has-text("7440-02-0") a.btn').click(); await p.wait_for_selector('#qb-remake')
    old = await text(p, '#qb-no'); await p.click('#qb-remake'); await p.wait_for_selector('#rm-cmp'); await p.fill('#uses-ind', '1'); await p.fill('#uses-con', '1'); await p.uncheck('input[name=o-stamp]')
    await p.wait_for_selector('#rm-issue:not([disabled])'); gap = await text(p, '#rm-cmp .gap'); ok('견적서 재작성: 기존·새 금액의 차이', '▼' in gap, gap)
    await p.click('#rm-issue'); await p.wait_for_selector('.modal .qdoc'); ok('견적서 재작성: 새 번호로 발급', await text(p, '#qb-no') != old, old)
    await p.locator('.modal footer .btn.ghost').click(); await p.wait_for_selector('#save:not([disabled])'); await p.click('#save')
    await p.wait_for_selector('#pdf:not([disabled])'); ok('신청서 저장', True); await layout(p, '신청서작성')
    await p.click('#pdf'); await p.wait_for_selector('.modal .a4doc'); a4 = await text(p, '.modal .a4doc')
    ok('미리보기: 구매자·물질·워터마크', '서버시험(주)' in a4 and '7440-02-0' in a4 and 'url(' in (await p.get_attribute('.modal .a4doc', 'style') or ''), a4[:300])
    await layout(p, '신청서미리보기', '.modal'); name, pdf = await download(p, '#pdf-ok')
    ok('신청서 PDF(서버가 만듦)', re.match(r'참조권 구매신청서_.*-v1\.pdf$', name) and pdf[:4] == b'%PDF', name)


async def no_quote(p):
    """견적서 없이 신청서를 열면 견적서를 먼저 받게 한다"""
    await put_in_cart(p, '67-56-1'); await p.goto(U + 'cart')
    row = p.locator('#cart tbody tr:has-text("67-56-1")'); ok('카트: 견적서를 받기 전에는 [신청서 작성]을 누를 수 없음', await row.locator('a.btn').count() == 0)
    await p.goto(U + 'application?cart=' + await row.locator('[data-quote-one]').get_attribute('data-quote-one')); await p.wait_for_selector('#get-quote')
    ok('견적서가 없으면 확인·다운로드가 막힘', await p.is_disabled('#save') and await p.is_disabled('#pdf') and await p.locator('#qb-remake').count() == 0)


async def mypage(p):
    await p.goto(U + 'mypage'); ok('업로드 대기 1건 안내', await wait(p, '#wait-note', '1건')); await layout(p, '마이페이지')
    await p.click('[data-upl]'); await p.set_input_files('.modal input[type=file]', {'name': '날인본.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 signed'})
    await p.locator('.modal footer .btn.primary').click(); ok('날인본 업로드 → 접수완료', await wait(p, '#buy tbody', '접수완료'))
    await p.locator('.modal footer .btn').last.click(); ok('접수된 물질은 카트에서 빠짐', [r['product']['cas_no'] for r in await call(p, 'listCart')] == ['108-88-3'])
    await p.click('[data-again]'); ok('다시 담기: 이미 신청한 물질이면 먼저 물음', await wait(p, '.modal', '이미 신청한 물질입니다')); await layout(p, '다시담기', '.modal'); await p.click('[data-dup=cancel]')
    await p.click('#buy tbody tr >> nth=0 >> a.btn'); await p.wait_for_selector('#pinfo')
    info = await text(p, '#pinfo'); ok('구매건 상세', '날인본.pdf' in info and '7440-02-0' in info and '산업적(전문적) 1개 · 전문가/소비자 1개' in info, info)
    await layout(p, '구매건상세'); await p.click('#cancel'); await p.click('[data-ok]'); ok('구매신청 취소', await wait(p, '#pinfo', '취소')); ok('취소해도 카트로 돌아오지 않음', len(await call(p, 'listCart')) == 1)
    await p.goto(U + 'mypage'); await p.click('[data-again]'); await wait(p, '.toast', '담았습니다'); again = [r for r in await call(p, 'listCart') if r['product']['cas_no'] == '7440-02-0']
    ok('다시 담기: 신청과 같은 조건, 새 구매라 견적서는 새로 받음', len(again) == 1 and again[0]['order']['cu'] is True and again[0]['order']['con'] == 1 and not again[0].get('quote_no'), again)
    await p.goto(U + 'mypage'); await p.click('button:has-text("견적 이력")'); await p.wait_for_selector('#quo tbody a.qno')
    n = await p.locator('#quo tbody tr').count(); ok('견적 이력 2건', n == 2, n)
    await p.fill('#quo .gq', 'Q-0000'); ok('견적 이력 찾기(서버)', await wait(p, '#quo tbody', '없습니다'))


async def lists(p):
    await p.goto(U + 'notices'); await p.wait_for_selector('#ngrid tbody a'); first = await text(p, '#ngrid tbody tr >> nth=0')
    await p.click('#ngrid th:has-text("번호")'); await until_true(p, 't => document.querySelector("#ngrid tbody tr").innerText !== t', first)
    ok('공지: 번호 정렬(서버)', (await text(p, '#ngrid tbody tr >> nth=0')).startswith('1\t'))
    await p.click('#ngrid tbody a >> nth=0'); ok('공지 상세', await wait(p, '#art', '공지') or await p.locator('#art h2').count())
    await p.goto(U + 'notices/999999'); ok('없는 공지 안내', await wait(p, 'main', '공개가 종료된 공지'))
    await p.goto(U + 'search?q=71-43-2'); await p.click('#results tbody tr >> nth=0 >> .btn'); await p.click('.modal [data-act=ask]'); await p.click('.modal [data-act=ask-send]')
    ok('문의하기', await wait(p, '.modal', '접수되었습니다'))
    await p.goto(U + 'myinquiries'); await p.click('#inq [data-inq]'); ok('보낸 문의 메일', await wait(p, '#inq-mail', '71-43-2'))
    await p.goto(U + 'myinfo'); await p.wait_for_selector('main input'); ok('내 정보', '서버시험(주)' in await p.eval_on_selector_all('main input', 'e => e.map(x => x.value)'))
    await p.fill('#mi-email', 'moved' + str(random.randint(100000, 999999)) + '@example.com'); await p.click('form.save .btn.primary >> nth=0'); ok('이메일 변경: 현재 비밀번호 필요', await wait(p, 'body', '현재 비밀번호를 입력해'))
    await layout(p, '내정보이메일변경'); await p.fill('#mi-pw', 'testpass12!'); await p.click('form.save .btn.primary >> nth=0'); await p.wait_for_selector('#mi-pw', state='detached'); ok('이메일 변경: 비밀번호가 맞으면 저장', True)
    link = p.locator('main a[href*="/files/"]'); ok('사업자등록증: 올린 사람에게는 링크가 보임', await link.count() == 1, await text(p, 'main'))
    ok('사업자등록증: 올린 사람은 열 수 있음', await link.count() == 1 and (await p.request.get(await link.evaluate('a => a.href'))).ok)
    await p.click('#withdraw'); await p.check('#wd-ok'); await p.fill('#wd-pw', 'wrongpass1!'); await p.click('.modal [data-ok]'); ok('탈퇴: 틀린 비밀번호는 거절', await wait(p, '#wd-err', '일치하지'))
    await layout(p, '탈퇴', '.modal'); await p.click('.modal footer .btn.ghost'); await p.wait_for_selector('.modal', state='detached')


async def upgrade(p):
    """톤수 상향의 용도 신규추가가 화면 → 카트 → 견적서 → 신청서까지 이어지고 금액이 다르다 (FR-83·84)"""
    await p.goto(U + 'search?q=108-88-3'); await p.click('#results tbody tr >> nth=0 >> .btn'); await p.wait_for_selector('.modal [data-item=STAMP]')
    await p.check('input[name=reg][value=CHG]'); await p.check('input[name=from][value="1"]'); await p.check('input[name=band][value="2"]'); await p.check('input[name=o-exp]'); await p.wait_for_timeout(700)
    same = await text(p, '.modal [data-item=EXP]'); await p.check('input[name=usekind][value=ADD]'); await p.wait_for_timeout(700); add = await text(p, '.modal [data-item=EXP]')
    ok('톤수 상향: 용도 변경없음과 용도 신규추가의 금액이 다름', same != add and '원' in await text(p, '.modal .order-lines'), (same, add))
    await p.click('.modal [data-act=add]')
    if await wait(p, '.modal', '이미'): await p.locator('[data-dup=add]').click()
    await p.wait_for_timeout(900); line = next(r for r in await call(p, 'listCart') if r['order']['reg'] == 'UP'); ok('카트에 고른 용도가 남음', line['order']['use_kind'] == 'ADD', line['order'])
    await p.goto(U + 'cart'); await p.locator('#cart tbody tr:has-text("변경등록") [data-quote-one]').click(); await p.wait_for_selector('.modal .qdoc'); q = await text(p, '.modal .qdoc'); ok('견적서에 용도 신규추가', '용도 신규추가' in q, q[:400])
    await p.locator('.modal footer .btn.ghost').click(); await p.locator('#cart tbody tr:has-text("변경등록") a.btn').click(); await p.wait_for_selector('#save:not([disabled])'); bar = await text(p, '.regbar-v'); await p.click('#save'); await p.wait_for_selector('#pdf:not([disabled])'); ok('신청서에 용도 신규추가, 저장됨', '용도 신규추가' in bar, bar)
    await p.goto(U + 'mypage'); await p.click('#buy tbody tr >> nth=0 >> a.btn'); await p.wait_for_selector('#pinfo'); info = await text(p, '#pinfo'); ok('구매건 상세에 용도 신규추가', '용도 신규추가' in info, info)


async def pdf_failure(p):
    await p.route('**/api/quotes/*/pdf', lambda r: r.fulfill(status=503, content_type='application/json', body=json.dumps({'code': 'PDF_FAIL', 'message': 'PDF를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.'})))
    await p.goto(U + 'mypage'); await p.click('button:has-text("견적 이력")'); await p.click('#quo tbody a.qno >> nth=0'); await p.wait_for_selector('.modal .qdoc')
    await p.click('.modal footer .btn.primary'); ok('PDF 만들기 실패 안내', await wait(p, 'body', 'PDF를 만들지 못했습니다'))


async def file_failure(p):
    """파일 받기가 실패하면 오류 글자가 든 새 창이나 파일 대신 안내 문구를 보여 준다 (NFR-13)"""
    link = 'main a[href*="/files/"]'; await p.goto(U + 'myinfo'); await p.wait_for_selector(link)
    name, body = await download(p, link); ok('사업자등록증 내려받기: 원래 이름과 내용', name == 'biz.pdf' and body.startswith(b'%PDF'), (name, body[:40]))
    saved = []; p.on('download', lambda d: saved.append(d.suggested_filename))
    await p.route('**/api/files/**', lambda r: r.fulfill(status=502, content_type='text/html', body='<h1>502 Bad Gateway</h1>'))
    await p.click(link); shown = await wait(p, '.toast', '일시적인 오류로'); t = await text(p, 'body')
    ok('파일 받기 실패: 번호 없는 안내만', shown and '502' not in t and 'Gateway' not in t and not saved and len(p.context.pages) == 1, (saved, len(p.context.pages))); await p.unroute('**/api/files/**')


async def favorites(p):
    """관심물질: 별표로 등록, 검색창 위에서 눌러 넣기, 삭제 (FR-92)"""
    await p.goto(U + 'search?q=7440-02-0;108-88-3'); await p.wait_for_selector('.fav-star')
    for i in range(2): await p.locator('.fav-star').nth(i).click(); await until_true(p, f"() => document.querySelectorAll('.fav').length === {i + 1}", None)
    await p.goto(U); await p.wait_for_selector('.fav')
    for i in range(2): await p.locator('.fav-cas').nth(i).click()
    q = await p.input_value('#q'); ok('관심물질을 눌러 검색어로', q == '7440-02-0;108-88-3', q); await layout(p, '관심물질')
    await p.locator('.fav-x').first.click(); await until_true(p, "() => document.querySelectorAll('.fav').length === 1", None); ok('관심물질 삭제', [f['cas_no'] for f in await call(p, 'listFavorites')] == ['108-88-3'])


async def temp_password(p, uid):
    """임시 비밀번호로 로그인하면 새 비밀번호부터 정한다 (FR-12)"""
    mail = (await call(p, 'getMyInfo'))['email']; await call(p, 'logout'); r = await call(p, 'resetPassword', {'login_id': uid, 'email': mail})
    await p.goto(U + 'login'); await p.fill('#uid', uid); await p.fill('#pw', r['test_temp']); await p.click('#login-form .btn.primary'); await p.wait_for_selector('#newpw'); ok('임시 비밀번호로 로그인 → 새 비밀번호 화면', '/new-password' in p.url, p.url)
    await layout(p, '새비밀번호'); await p.goto(U + 'mypage'); await p.wait_for_selector('#newpw'); e = await call(p, 'listCart'); ok('바꾸기 전에는 다른 화면·기능을 쓸 수 없음', '/new-password' in p.url and e.get('ERR') == 'PW_CHANGE', (p.url, e))
    await p.fill('#np1', 'changed12!'); await p.fill('#np2', 'changed12!'); await p.click('#newpw .btn.primary'); await p.wait_for_url('**/mypage'); ok('바꾸면 가려던 화면으로', await wait(p, 'body', '마이페이지'))


async def main():
    errors = []
    async with async_playwright() as pw:
        b = await getattr(pw, ENGINE).launch(); p = await new_page(b, errors); uid = 'srv' + str(random.randint(100000, 999999))
        for step in (lambda: signup(p, uid), lambda: login(p, False, uid, 'testpass12!'), lambda: put_in_cart(p, '7440-02-0'), lambda: put_in_cart(p, '108-88-3'),
                     lambda: quote(p), lambda: apply(p), lambda: mypage(p), lambda: no_quote(p), lambda: lists(p), lambda: upgrade(p), lambda: pdf_failure(p), lambda: file_failure(p), lambda: favorites(p), lambda: temp_password(p, uid)):
            try:
                await step()
            except Exception as e:
                ok('진행 중 멈춤', False, (p.url, str(e)[:300])); await p.screenshot(path=os.path.join(os.environ.get('SHOTS', '.'), 'fail_buyer.png')); break
        await close(b)
    finish([e for e in errors if 'PDF를 만들지 못했습니다' not in e])  # 일부러 낸 오류는 뺌


asyncio.run(main())
