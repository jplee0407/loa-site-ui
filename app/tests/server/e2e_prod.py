# 운영용 화면 파일(npm run build:prod)에 테스트 전용 안내와 화면이 나오지 않는지 (할 일 나13). 로그인하지 않고 본다
#   실행: python tests/server/e2e_prod.py --prod   (띄울 것은 common.py 맨 위)
import asyncio
from playwright.async_api import async_playwright
from common import *
WORDS = ['테스트 버전', '테스트 계정', '데이터 연결', '노트북 서버', 'test1234', '시험용 번호']


async def main():
    assert PROD, '--prod 를 붙여 실행한다'
    errors = []; blocked = []; outside = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); p = await new_page(b, errors)
        p.on('console', lambda m: blocked.append(m.text) if 'Content Security Policy' in m.text else None)
        p.on('request', lambda r: outside.append(r.url) if r.url.startswith('http') and not r.url.startswith(U) else None)
        await p.goto(U); await p.evaluate("localStorage.setItem('loa.datamode', 'local')")  # 브라우저 값으로 테스트 자료를 켜려고 해도 안 됨
        for path in ('', 'login', 'signup', 'find', 'search?q=7440', 'notices', 'guide/faq', 'admin/login', 'admin/find', 'connect', 'todo/x'):
            await p.goto(U + path); await p.wait_for_selector('main, form'); await p.wait_for_timeout(500)
            if path == 'signup': await p.check('#agree-all'); await p.click('.step >> nth=0 >> .btn.primary'); await p.wait_for_selector('#bizno')
            body = await text(p, 'body'); ok('테스트 안내 없음: /' + path, not [w for w in WORDS if w in body] and not await p.locator('.test-note, .mock-bar').count(), body[:200])
            if path in ('connect', 'todo/x'): ok('테스트 화면이 열리지 않음: /' + path, not await p.locator('input[type=password]').count() and '준비 중' not in body, (p.url, body[:200]))
        r = await p.request.get(U + 'seed/files/seal.png'); ok('시험 파일(직인 그림)이 없음', 'image' not in r.headers.get('content-type', ''), r.headers)
        ok('보안 정책(CSP)에 막힌 것 없음', not blocked, blocked[:3]); ok('다른 사이트로 나가는 요청 없음', not outside, outside[:3])
        await b.close()
    finish(errors)
asyncio.run(main())
