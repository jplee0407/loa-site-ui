# 관리자 메일 인증코드를 끈 서버(LOA_ADMIN_MAIL_CODE=false)에서만 돌린다 (FR-61)
import asyncio
from playwright.async_api import async_playwright
from common import *


async def type_password(p, pw='test1234!'):
    await p.goto(U + 'admin/login'); await p.fill('#aid', 'lee'); await p.fill('#apw', pw); await p.click('#alogin .btn.primary')


async def main():
    errors = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); first, second = await new_page(b, errors), await new_page(b, errors)
        await type_password(first, 'wrong'); await until_true(first, "() => !!document.querySelector('#aerr')?.innerText", None); ok('틀린 비밀번호는 안내', '확인해 주세요' in await text(first, '#aerr'))
        await type_password(first); await first.wait_for_timeout(1200)
        if await first.locator('#in-use-ok').count(): await first.click('#in-use-ok')
        await first.wait_for_selector('#anav'); ok('비밀번호만으로 들어감', not await first.locator('#acode').count())
        await type_password(second); await second.wait_for_selector('#in-use-ok'); ok('다른 기기에서 쓰는 중이면 묻기', '/admin/login' in second.url)
        await second.click('#in-use-ok'); await second.wait_for_selector('#anav'); ok('계속하면 들어감', second.url.rstrip('/').endswith(('/admin', '/admin/dashboard')), second.url)
        await close(b)
    finish(errors)

asyncio.run(main())
