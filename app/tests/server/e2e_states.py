# 안내 화면: 관리자 로그인(2단계), 다른 기기 로그인, 자동 로그아웃, 서비스 중지 (서버 연결)
import asyncio
from playwright.async_api import async_playwright
from common import *


async def admin_login(p, force):
    await p.goto(U + 'admin/login'); await p.fill('#alogin input >> nth=0', 'lead'); await p.fill('#apw', 'wrong'); await p.click('#alogin .btn.primary')
    ok('관리자 로그인: 틀린 비밀번호', await wait(p, '#aerr', '일치하지 않거나 잠긴'))
    wrong = await text(p, '#aerr'); await p.fill('#alogin input >> nth=0', 'nobody99'); await p.click('#alogin .btn.primary'); await p.wait_for_timeout(200); await wait(p, '#aerr', '일치하지'); ok('없는 관리자 아이디도 같은 안내', await text(p, '#aerr') == wrong and '5회' in wrong, wrong); await p.fill('#alogin input >> nth=0', 'lead')
    await p.fill('#apw', 'test1234!'); await p.click('#alogin .btn.primary'); await p.wait_for_selector('#acodev')
    await p.fill('#acodev', await mail_code(p, '.tcode')); await p.click('#acode .btn.primary')
    if force:
        ok('다른 기기에서 사용 중: 확인 창', await wait(p, '.modal', '다른 기기')); await p.locator('.modal footer .btn.primary, .modal footer .btn.danger').first.click()
    await p.wait_for_selector('#dash-cards'); ok('관리자 로그인 화면으로 들어감' + (' (두 번째 기기)' if force else ''), True)


async def main():
    errors = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); a = await new_page(b, errors)
        await login(a, True, 'lead'); await call(a, 'logout'); await admin_login(a, False)
        second = await new_page(b, errors); await admin_login(second, True)
        await a.goto(U + 'admin/members'); ok('먼저 쓰던 기기: 로그아웃 이유 안내', await wait(a, '.toast', '다른 기기'), await text(a, 'body'))
        await a.wait_for_selector('#alogin'); ok('먼저 쓰던 기기: 로그인 화면으로', 'admin/login' in a.url, a.url)
        third = await new_page(b, errors); await login(third, True, 'lead'); await second.click('a:has-text("회원 목록")')
        await second.wait_for_selector('#alogin'); ok('화면 안에서 이동할 때도 로그인 화면으로', 'admin/login' in second.url, second.url); second = third
        m = await new_page(b, errors); await login(m, False, 'hong01')
        when = lambda minutes: second.evaluate('m => new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + m * 60000).toISOString().slice(0, 16)', minutes)
        await m.goto(U + 'mypage'); await m.wait_for_selector('#buy')
        try:
            now = await when(-1)
            before = await call(second, 'getServiceNotice'); assert not before.get('ERR'), before; r = await call(second, 'saveServiceNotice', {**before, 'site_cd': 'BUYER', 'use_yn': 'Y', 'start_dt': now}); assert not r.get('ERR'), r
            await m.click('#site-head a:has-text("공지사항")'); ok('서비스 중지: 열어 둔 화면에서 이동하면 안내 화면', await wait(m, 'body', '시스템 점검을 진행합니다') and '/maintenance' in m.url, m.url)
            await m.goto(U + 'cart'); ok('서비스 중지: 구매자에게 안내 화면', await wait(m, 'body', '시스템 점검을 진행합니다'), m.url)
            await second.goto(U + 'admin/members'); ok('서비스 중지 중에도 관리자는 사용', bool(await second.wait_for_selector('#g .ag-row')))
            r = await call(second, 'saveServiceNotice', {**before, 'site_cd': 'BUYER', 'use_yn': 'Y', 'start_dt': await when(-60), 'end_dt': await when(-1)}); assert not r.get('ERR'), r
            await m.click('#svc-retry'); ok('끝 시각이 지나면 [다시 확인]으로 가려던 화면(카트)', await wait(m, 'main', '카트') and m.url.endswith('/cart'), m.url)
        finally:
            r = await call(second, 'saveServiceNotice', {**before, 'site_cd': 'BUYER', 'use_yn': 'N', 'start_dt': None}); print('원래대로:', r.get('state'))
        # 관리자 사이트 중지 (FR-80, 12-31): 실무 담당자만 막힘
        staff = await new_page(b, errors); await login(staff, True, 'kim'); await staff.goto(U + 'admin/members'); await staff.wait_for_selector('#g .ag-row')
        stop = {**await call(second, 'getAdminServiceNotice'), 'site_cd': 'ADMIN'}; assert not stop.get('ERR'), stop  # 못 읽었으면 저장하지 않는다(문구가 지워짐)
        try:
            r = await call(second, 'saveServiceNotice', {**stop, 'use_yn': 'Y', 'start_dt': await when(-1), 'end_dt': None}); assert not r.get('ERR'), r
            await staff.click('#arefresh'); ok('관리자 사이트 중지: 쓰던 실무 담당자도 서버가 막아 안내 화면', await wait(staff, 'body', '관리자 사이트를 잠시 멈춥니다') and staff.url.endswith('/admin/maintenance?next=/admin/members'), staff.url)
            await second.goto(U + 'admin/members'); ok('관리자 사이트 중지: 본부장/팀장은 사용', bool(await second.wait_for_selector('#g .ag-row')) and await second.locator('#a-svc-bar.stop').count() == 1)
            await m.goto(U + 'cart'); ok('관리자 사이트 중지: 구매자는 그대로', await wait(m, 'main', '카트'), m.url)
        finally:
            r = await call(second, 'saveServiceNotice', {**stop, 'use_yn': 'N', 'start_dt': None}); print('원래대로(관리자):', r.get('state'))
        await staff.click('#am-retry'); ok('관리자 사이트 중지를 끄면 [다시 확인]으로 돌아감', bool(await staff.wait_for_selector('#g .ag-row')), staff.url); await call(staff, 'logout'); await staff.close()
        await m.goto(U + 'cart'); ok('중지를 끄면 다시 사용', await wait(m, 'main', '카트'), m.url)
        # 한 브라우저에서 관리자와 회원 로그인이 함께 유지됨 (NFR-12, 12-25)
        await second.goto(U + 'admin/members'); tab = await second.context.new_page(); tab.set_default_timeout(12000)
        await tab.goto(U + 'admin'); ok('새 탭에서도 관리자 로그인이 이어짐', bool(await tab.wait_for_selector('#dash-cards')))
        await m.goto(U); await call(m, 'logout'); await login(tab, False, 'hong01'); await tab.goto(U + 'mypage'); await tab.wait_for_selector('#buy')
        await second.reload(); ok('같은 브라우저에서 회원으로 로그인해도 관리자는 유지', bool(await second.wait_for_selector('#g .ag-row')))
        await call(tab, 'logout'); await second.reload(); ok('회원만 로그아웃하면 관리자는 유지', bool(await second.wait_for_selector('#g .ag-row')))
        await tab.goto(U + 'mypage'); await tab.wait_for_selector('#login-form'); ok('로그아웃한 회원은 로그인 화면으로', tab.url.startswith(U + 'login'), tab.url)
        await login(m, False, 'hong01')
        # 30분을 기다릴 수 없어 서버 답만 '시간 지남'으로 바꿔 화면의 안내를 본다(30분 계산은 서버 시험에서 확인)
        await m.route('**/api/**/idle*', lambda x: x.fulfill(json={'data': {'expired': True}}))
        await m.goto(U + 'mypage'); ok('자동 로그아웃 안내', await wait(m, '.toast', '30분 동안 사용하지 않아', 20000), await text(m, 'body'))
        await m.wait_for_selector('main input[type=password]'); ok('자동 로그아웃: 로그인 화면으로', m.url.startswith(U + 'login'), m.url)
        await close(b)
    finish(errors)


asyncio.run(main())
