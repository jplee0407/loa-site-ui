# 서버(loa-site-api)에 연결한 화면의 자동 테스트 공통 부분 (2026-12-24)
#   먼저 띄울 것: 서버(8080, start.ps1), 화면(npm run dev:server -- --port 5180)
#   실행: python tests/server/e2e_buyer.py  /  python tests/server/e2e_admin.py   (주소를 바꾸려면 뒤에 붙임)
# 노트북의 시험 DB에 회원·견적서·신청서를 새로 만든다. 운영 서버에 대고 돌리지 않는다
import json, os, random, re, sys
sys.stdout.reconfigure(encoding='utf-8')
U = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://localhost:5180/loa-site-ui/app/')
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
    return p


async def call(p, op, payload=None):
    """화면의 연결부로 기능을 바로 부름 (준비·확인용)"""
    return await p.evaluate("""async ([op, payload]) => { const { api } = await import('/loa-site-ui/app/src/api/index.js');
      try { return await api[op](payload) } catch (e) { return { ERR: e.code || String(e), message: e.message } } }""", [op, payload])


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
        if c.pages: await c.pages[0].evaluate("""async () => { const { API_BASE } = await import('/loa-site-ui/app/src/config.js');
          for (const area of ['ADMIN', 'MEMBER']) await fetch(API_BASE + '/auth/logout?area=' + area, { method: 'POST', credentials: 'include' }) }""")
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
    try:
        await p.wait_for_function("([s, w]) => [...document.querySelectorAll(s)].some(e => e.innerText.includes(w))", arg=[sel, words], timeout=ms)
        return True
    except Exception:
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
