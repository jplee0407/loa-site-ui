# 새 서버(빈 DB)를 처음 여는 날의 순서: 비밀번호 찾기 → 로그인 → 새 비밀번호 → 신청서 양식 4종 (FR-49, FR-51, FR-58)
#   운영서버 조건(빈 DB)과 개발서버 조건(시험 자료가 있는 DB) 모두에 쓴다. 양식 버전은 운영 v1, 개발은 시험 자료의 번호다
#   새로 켠 임시 서버에만 돌린다(관리자 admin / first@example.com). 켜는 법은 docs/dev/test-cases.md
import asyncio
from playwright.async_api import async_playwright
from common import *
NEW_PW = 'test1234!'
FORMS = [(reg, org) for reg in ('후발등록', '변경등록') for org in ('화산협 양식', '티오이십일 양식')]


async def first_login(p):
    await p.goto(U + 'admin/find'); await p.click('button:text-is("비밀번호 찾기")')
    await p.fill('#t-pw input:not([type=email])', 'admin'); await p.fill('#t-pw input[type=email]', 'first@example.com')
    await p.click('#t-pw button.primary'); await p.wait_for_selector('.tcode')
    temporary = (await text(p, '.tcode')).strip()
    ok('비밀번호 찾기: 기본 아이디 admin으로 임시 비밀번호를 받음', len(temporary) >= 8)
    await p.goto(U + 'admin/login'); await p.fill('#aid', 'admin'); await p.fill('#apw', temporary); await p.click('#alogin button.primary')
    await p.fill('#acodev', await mail_code(p, '#acode .tcode')); await p.click('#acode button.primary')
    await p.fill('#np1', NEW_PW); await p.fill('#np2', NEW_PW); await p.click('#newpw button.primary')
    ok('새 비밀번호를 정하면 관리자 화면으로', await until_true(p, "() => /\\/admin(\\/dashboard)?$/.test(location.pathname)", None), p.url)
    ok('권한은 본부장/팀장', await wait(p, 'body', '본부장/팀장'))


async def forms(p):
    await p.goto(U + 'admin/forms'); await p.wait_for_selector('#f-ver')
    for reg, org in FORMS:
        await p.click(f'button:text-is("{reg}")'); await p.click(f'button:text-is("{org}")'); await p.wait_for_timeout(300)
        rows = await p.evaluate("[...document.querySelectorAll('[data-fb]')].map(e => e.value)")
        mark = await until_true(p, "() => [...document.querySelectorAll('.two img')].some(i => i.naturalWidth > 50)", None)
        ok(f'{reg} {org}: 본문과 워터마크가 들어 있음', re.fullmatch(r'v[1-9]\d*', await text(p, '#f-ver')) and len(rows) > 55 and mark, (len(rows), mark))
        ok(f'{reg} {org}: 시험 문구 없음', not any('테스트' in r for r in rows) and '테스트 ' not in await text(p, '#f-hist'))
    ok('버전 이력에 기본 양식', '기본 양식' in await text(p, '#f-hist'), await text(p, '#f-hist'))
    if SHOTS: await p.screenshot(path=os.path.join(SHOTS, 'fresh-forms.png'))


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); errors = []
        p = await new_page(b, errors)
        await first_login(p); await forms(p)
        await close(b); finish(errors)
asyncio.run(main())
