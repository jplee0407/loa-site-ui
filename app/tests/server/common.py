# 서버(loa-site-api)에 연결한 화면의 자동 테스트 공통 부분 (2026-12-24)
#   먼저 띄울 것: 서버(8080, start.ps1), 화면(npm run dev:server -- --port 5180)
#   실행: python tests/server/e2e_buyer.py  /  python tests/server/e2e_admin.py   (뒤에 화면 주소를 꼭 붙인다)
# 노트북의 시험 DB에 회원·견적서·신청서를 새로 만든다. 운영 서버에 대고 돌리지 않는다
#   운영용 파일로: npm run build:prod 뒤 아래를 띄우고, 시험 명령 뒤에 --prod 를 붙인다 (할 일 나13)
#     $env:VITE_BASE='/'; npx vite preview --outDir dist-prod --port 4174
#     화면은 운영용 파일(4174)로 보고, 준비·확인용 기능 호출(call)만 개발 화면(5180)에서 한다. 로그인 쿠키는 포트가 달라도 함께 쓰인다
import asyncio, json, os, random, re, sys, time
sys.stdout.reconfigure(encoding='utf-8')
PROD = '--prod' in sys.argv
given = next((a for a in sys.argv[1:] if a.startswith('http')), '')
DEV_URL = os.environ.get('DEV_URL', '' if PROD else given)
if not DEV_URL: sys.exit('시험할 개발 화면의 주소를 적어 주세요. 이 시험은 그 서버의 자료를 바꿉니다. 예: python tests/server/e2e_states.py http://localhost:5183/loa-site-ui/app/ (--prod는 DEV_URL로)')  # 적지 않으면 쓰고 있는 노트북 서버(5180)의 자료를 바꾸는 일이 있어 처음 값을 두지 않는다(12-31)
U = given or ('http://localhost:4174/' if PROD else DEV_URL)
assert re.match(r'http://(localhost|127\.0\.0\.1)[:/]', U), '노트북에서 띄운 화면에만 돌린다'
R = []
PHONE = '--phone' in sys.argv  # 휴대폰 크기(390px, 손가락 누르기)로 돌리고 화면마다 겹침·넘침도 본다. 구매자 화면만
ENGINE = 'webkit' if 'webkit' in sys.argv else 'chromium'  # webkit = 아이폰 사파리와 같은 엔진
SHOTS = os.environ.get('SHOTS', '')  # 사진을 둘 폴더(비우면 찍지 않음)
if PHONE:
    sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('tools', '')]
    from check_phone import FIND_JS


def ok(name, cond, info=''):
    R.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name, '' if cond else str(info)[:400], flush=True)


def finish(errors):
    ok('화면 오류(pageerror) 없음', not errors, errors)
    print(f'결과: {sum(R)} / {len(R)} 통과'); sys.exit(0 if all(R) else 1)


async def new_page(browser, errors, **options):
    size = {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True} if PHONE else {'viewport': {'width': 1400, 'height': 900}}
    c = await browser.new_context(accept_downloads=True, **size, **options)
    await c.add_init_script("sessionStorage.setItem('loa.notice.seen', JSON.stringify([...Array(200).keys()]))")  # 공지 팝업은 이미 본 것으로
    p = await c.new_page(); p.set_default_timeout(12000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    if PROD: p.on('response', lambda r: asyncio.ensure_future(keep_code(p, r)))
    return p


CODES = {}  # 운영용 화면은 인증코드를 보여 주지 않으므로 노트북 서버의 응답에서 꺼내 둔다


async def keep_code(p, res):
    if '/api/' not in res.url or res.request.method != 'POST': return
    try:
        code = ((await res.json()).get('data') or {}).get('test_code')
    except Exception:
        return
    if code: CODES[p] = code


async def mail_code(p, box):
    """메일로 갈 인증코드. 테스트 화면은 안내 상자에서 읽고, 운영용 화면은 상자가 없는지 보고 응답에서 읽는다"""
    if not PROD:
        await p.wait_for_selector(box); return (await text(p, box)).strip()
    until = time.time() + 12
    while p not in CODES and time.time() < until: await p.wait_for_timeout(50)
    await p.wait_for_timeout(300); ok('운영용: 인증코드가 화면에 없음', CODES[p] not in await text(p, 'body') and not await p.locator('.test-note, .tcode').count())
    return CODES.pop(p)


async def call(p, op, payload=None):
    """화면의 연결부로 기능을 바로 부름 (준비·확인용)"""
    page = p
    if PROD:
        page = await p.context.new_page(); await page.goto(DEV_URL + 'favicon.svg')
    try:
        return await page.evaluate(CALL_JS, [op, payload, '/admin/' if re.match(re.escape(U) + 'admin', p.url) else '/'])
    finally:
        if PROD: await page.close()


CALL_JS = """async ([op, payload, path]) => { const { api } = await import('/loa-site-ui/app/src/api/index.js');
      (await import('/loa-site-ui/app/src/api/area.js')).setLoginArea(path);
      try { return await api[op](payload) } catch (e) { return { ERR: e.code || String(e), message: e.message } } }"""


async def login(p, admin, uid, pw='test1234!'):
    await p.goto(U + ('admin/login' if admin else 'login'))
    if admin:
        r = await call(p, 'adminLogin', {'login_id': uid, 'password': pw})
        r = await call(p, 'verifyAdminCode', {'login_id': uid, 'code': r['test_code'], 'force': True})
    else:
        r = await call(p, 'memberLogin', {'login_id': uid, 'password': pw, 'force': True})
    assert not (r or {}).get('ERR'), r
    await p.goto(U + ('admin' if admin else ''))


async def close(browser):
    """모두 로그아웃하고 닫음. 그냥 닫으면 30분 동안 '다른 기기에서 사용 중'으로 남아 사람이 로그인할 때 묻는다"""
    for c in browser.contexts:
        if c.pages: await c.pages[0].evaluate("""async () => {
          for (const area of ['ADMIN', 'MEMBER']) await fetch('/api/auth/logout?area=' + area, { method: 'POST', credentials: 'include' }) }""")
    await browser.close()


async def layout(p, name, root='body'):
    """휴대폰일 때만: 글자 겹침, 화면·카드 밖으로 나간 것, 옆 스크롤이 없는지"""
    if not PHONE: return
    await p.evaluate('scrollTo(0, 0)'); await p.wait_for_timeout(500); r = await p.evaluate(FIND_JS, root)
    if SHOTS: await p.screenshot(path=os.path.join(SHOTS, f'phone-{ENGINE}-{name}.png'))
    ok('휴대폰 모양: ' + name, not (r['상자밖'] or r['겹침'] or r['화면밖'] or r['옆스크롤'] > 0), r)


async def text(p, sel):
    return await p.inner_text(sel)


async def wait(p, sel, words, ms=12000):
    """그 자리에 글자가 나올 때까지 기다림. 안 나오면 False"""
    return await until_true(p, "([s, w]) => [...document.querySelectorAll(s)].some(e => e.innerText.includes(w))", [sel, words], ms)


async def until_true(p, js, arg, ms=12000):
    """조건이 참이 될 때까지 기다림. wait_for_function 은 운영용 화면의 보안 정책(CSP)에 막혀서 쓰지 않는다"""
    until = time.time() + ms / 1000
    while time.time() < until:
        try:
            if await p.evaluate(js, arg): return True
        except Exception as e:  # 기다리는 사이 다른 화면으로 넘어간 경우만 이어서 기다린다
            if 'context was destroyed' not in str(e) and 'navigat' not in str(e): raise
        await asyncio.sleep(0.05)
    return False


async def download(p, click):
    async with p.expect_download(timeout=60000) as d:
        await p.click(click)
    f = await d.value
    return f.suggested_filename, open(await f.path(), 'rb').read()


def biz_no():
    n = [random.randint(1, 9)] + [random.randint(0, 9) for _ in range(8)]
    s = sum(a * b for a, b in zip(n, [1, 3, 7, 1, 3, 7, 1, 3, 5])) + n[8] * 5 // 10
    d = ''.join(map(str, n)) + str((10 - s % 10) % 10)
    return f'{d[:3]}-{d[3:5]}-{d[5:]}'
