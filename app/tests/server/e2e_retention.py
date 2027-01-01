# 보관정보 삭제(FR-94, SCR-A-21)를 서버에 연결해 끝까지: 메뉴와 권한 → 예약과 취소 → 지금 바로 → 결과 → 돌아오면 갱신
#   개발 화면의 연결부를 쓰지 않으므로 빌드한 화면(vite preview)에도 돌릴 수 있다
#   임시 DB 구역에 미리 넣을 것(지울 대상): docs/dev/test-cases.md '보관정보 삭제 연결 시험'
from common import *
from playwright.async_api import async_playwright

MENU = '.a-nav >> text=보관정보 삭제'


async def admin_login(p, uid):
    await p.goto(U + 'admin/login'); await p.fill('#aid', uid); await p.fill('#apw', 'test1234!'); await p.click('#alogin .btn.primary')
    await p.wait_for_selector('.tcode'); await p.fill('#acodev', (await text(p, '.tcode')).strip()); await p.click('#acode .btn.primary'); await p.wait_for_url('**/admin/dashboard')


async def turn_on(p, item, later=False):
    await p.click(f'#rt-{item} .rt-switch'); await p.wait_for_selector('.modal')
    if later: await p.check('#to-later')
    await p.click('.modal [data-ok]'); await p.wait_for_selector('.modal', state='detached')


async def turn_off(p, item): await p.click(f'#rt-{item} .rt-switch[aria-checked=true]'); await p.wait_for_selector(f'#rt-{item} .rt-switch[aria-checked=false]')


async def number(p, item): return int((await text(p, f'#rt-{item} .rt-cnt b')).replace(',', '').rstrip('건'))


async def reserve(p):
    await turn_on(p, 'MAIL', later=True); row = await text(p, '#rt-runs tbody tr >> nth=0')
    ok('예약하면 표에 예약됨과 예약 시간', '시스템 메일 이력' in row and '예약됨' in row and '02:00' in row, row)
    ok('스위치 옆에도 예약 시간', '예약됨' in await text(p, '#rt-MAIL') and '02:00' in await text(p, '#rt-MAIL'))
    await p.reload(); await p.wait_for_selector('#rt-MAIL'); ok('새로 열어도 예약이 남음', '예약됨' in await text(p, '#rt-MAIL'))
    await turn_off(p, 'MAIL'); ok('끄면 예약이 사라지고 대상은 그대로', '예약됨' not in await text(p, 'main, .a-main') and await number(p, 'MAIL') > 0)


async def delete_now(p):
    count = await number(p, 'AUTH_CODE'); assert count > 0, '지울 인증 기록을 먼저 넣어야 한다'
    await turn_on(p, 'AUTH_CODE'); await p.click('.a-nav >> text=감사로그'); await p.wait_for_timeout(1500); await p.click(MENU)
    ok('다른 화면에 갔다 오면 결과가 나옴', await wait(p, '#rt-runs tbody tr', '모두 성공'))
    row = (await text(p, '#rt-runs tbody tr >> nth=0')).split('\t'); ok('대상과 성공 건수', [x.strip() for x in row[5:]] == [str(count), str(count), '0'], row)
    ok('지운 뒤 0건, 스위치는 켜진 채', await number(p, 'AUTH_CODE') == 0 and await p.get_attribute('#rt-AUTH_CODE .rt-switch', 'aria-checked') == 'true')
    await turn_off(p, 'AUTH_CODE')


async def main():
    errors = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); p = await new_page(b, errors)
        await admin_login(p, 'sysadmin'); await p.click(MENU); await p.wait_for_selector('#rt-MAIL')
        ok('항목 여섯, 처음에는 모두 꺼짐', await p.locator('.rt-row').count() == 6 and await p.locator('.rt-switch[aria-checked=true]').count() == 0)
        await reserve(p); await delete_now(p)
        if SHOTS: await p.screenshot(path=os.path.join(SHOTS, 'retention.png'))
        await p.goto(U + 'admin/admins'); await p.click('#new'); ok('권한 고르기에 시스템관리자', '시스템관리자' in await text(p, '#ad-role'))
        q = await new_page(b, errors); await admin_login(q, 'lead'); ok('본부장에게는 메뉴가 없음', '보관정보 삭제' not in await text(q, '.a-nav'))
        await q.goto(U + 'admin/retention'); await q.wait_for_url('**/admin/dashboard'); ok('주소를 쳐도 대시보드로', True)
        await q.goto(U + 'admin/admins'); await q.wait_for_selector('[data-ed=sysadmin]'); ok('본부장은 시스템관리자 계정을 고칠 수 없음', await q.is_disabled('[data-ed=sysadmin]') and await q.is_disabled('[data-delac=sysadmin]') and await q.is_enabled('[data-ed=kim]'))
        await close(b)
    finish(errors)


asyncio.run(main())
