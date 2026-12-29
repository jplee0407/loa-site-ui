# 유입 통계 (FR-89): 실제 브라우저로 들어온 경로, 쿠키, 견적 기록, 관리자 화면 (서버 연결)
import asyncio, re, time
from playwright.async_api import async_playwright
from common import *
PERSON = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
QUOTE = {'kind': 'SINGLE', 'items': [{'product_id': 1, 'reg': 'NEW', 'band': 1, 'uses': 1, 'cu': False, 'opt': {'exp': True, 'doc': True, 'f26': True, 'stamp': True}}]}


async def counts(lead):
    """경로마다 (방문자, 견적) 과 오늘 방문자"""
    d = await call(lead, 'getTraffic', {'from': '', 'to': ''})
    return {c['channel']: (c['visitors'], c['quotes']) for c in d['channels']}, d['days'][-1]['visitors'], d


def grown(before, after):
    return {k: (after[0][k][0] - before[0][k][0], after[0][k][1] - before[0][k][1]) for k in after[0] if after[0][k] != before[0][k]}


async def enter(browser, errors, path='', agent=PERSON, referer=None):
    """새 방문자가 들어옴. 방문 기록을 보낸 내용도 돌려준다"""
    p = await new_page(browser, errors, user_agent=agent) if agent else await new_page(browser, errors)
    sent = []; p.on('request', lambda r: sent.append(r.post_data_json) if r.url.endswith('/api/visits') else None)
    await p.goto(U + path, referer=referer); await p.wait_for_load_state('networkidle')
    return p, sent


async def visits(b, errors, lead):
    was = await counts(lead)
    p, sent = await enter(b, errors, referer='https://search.naver.com/search.naver?query=secret')
    now = await counts(lead); ok('네이버에서 들어오면 네이버 1명', grown(was, now) == {'NAVER': (1, 0)} and now[1] == was[1] + 1, grown(was, now))
    ok('사이트 이름과 ? 앞까지의 주소만 보냄(검색어 없음)', len(sent) == 1 and sent[0]['ref_host'] == 'search.naver.com' and '?' not in sent[0]['ref_url'] and 'secret' not in str(sent), sent)
    cookie = next((c for c in await p.context.cookies() if c['name'] == 'LOA_VISIT'), {}); days = (cookie.get('expires', 0) - time.time()) / 86400
    ok('쿠키: 경로·첫 방문일·마지막 방문일만 90일', re.fullmatch(r'NAVER/(\d{4}-\d\d-\d\d)/\1', cookie.get('value', '')) and 89.9 < days <= 90.01 and cookie['httpOnly'], cookie)
    await p.reload(); await p.wait_for_load_state('networkidle'); await p.goto(U + 'notices', referer='https://www.google.com/'); await p.wait_for_load_state('networkidle')
    ok('같은 날 다시 와도 그대로', (await counts(lead))[0] == now[0])
    return p


async def others(b, errors, lead):
    was = await counts(lead)
    await enter(b, errors, '?utm_source=chatgpt.com'); await enter(b, errors, 'notices'); await enter(b, errors, referer='https://www.bing.com/')
    now = await counts(lead); ok('ChatGPT 표시·직접 접속·기타', grown(was, now) == {'CHATGPT': (1, 0), 'DIRECT': (1, 0), 'ETC': (1, 0)}, grown(was, now))
    ok('기타는 사이트 이름', any(s['site'] == 'bing.com' for s in now[2]['sites']), now[2]['sites'])
    p, sent = await enter(b, errors, 'admin/login'); ok('관리자 화면은 보내지 않음', sent == [], sent)
    await enter(b, errors, agent='Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'); ok('검색 로봇은 세지 않음', (await counts(lead))[0] == now[0])


async def quote(p, lead):
    await login(p, False, 'test01')
    # 통계를 켜기 전이나 쿠키 없이 받은 견적이 있어도 새 견적은 세어야 한다 (12-26 상무 발견)
    await p.wait_for_load_state('networkidle'); saved = await p.context.cookies(); await p.context.clear_cookies(name='LOA_VISIT'); was = await counts(lead)
    r0 = await call(p, 'issueQuote', QUOTE); ok('방문 쿠키가 없으면 견적을 세지 않음', r0.get('quote_no') and grown(was, await counts(lead)) == {}, r0.get('ERR'))
    await p.context.add_cookies([c for c in saved if c['name'] == 'LOA_VISIT'])
    r1 = await call(p, 'issueQuote', QUOTE); once = grown(was, await counts(lead)); r2 = await call(p, 'issueQuote', QUOTE); twice = grown(was, await counts(lead))
    # 같은 DB에서 다시 돌리면 이 회원은 이미 센 사람이라 늘지 않는다
    ok(f'견적을 두 번 받아도 1명까지만 늘어남(이번 {len(once)}명)', r1.get('quote_no') and r2.get('quote_no') and once == twice and once in ({}, {'NAVER': (0, 1)}), (once, twice))


async def failure(b, errors):
    p = await new_page(b, errors, user_agent=PERSON); await p.route('**/api/visits', lambda r: r.abort()); await p.goto(U + 'search?q=7440-02-0'); await p.wait_for_selector('#results tbody tr:has-text("7440-02-0")')
    ok('기록이 실패해도 검색은 됨', '7440-02-0' in await text(p, '#results'))


async def screen(b, errors, lead):
    d = (await counts(lead))[2]; await lead.goto(U + 'admin/traffic'); await lead.wait_for_selector('#traffic-tiles'); tiles = await text(lead, '#traffic-tiles')
    ok('화면의 방문자 수 = 서버, 견본 표시 없음', f"{d['total']['visitors']:,}" in tiles and not await lead.locator('#traffic-sample').count(), tiles)
    await lead.click('#traffic-sites'); ok('기타의 사이트 이름', 'bing.com' in await text(lead, '#traffic-sources'))
    if SHOTS: await lead.screenshot(path=os.path.join(SHOTS, 'traffic.png'), full_page=True)
    await lead.fill('.drange .d1', '2025-01-01'); await lead.press('.drange .d1', 'Tab'); ok('1년이 넘으면 안내', await wait(lead, '#traffic-error', '최대 1년'))
    kim = await new_page(b, errors); await login(kim, True, 'kim'); r = await call(kim, 'getTraffic', {'from': '', 'to': ''}); ok('실무 담당자도 봄', len(r.get('channels', [])) == 9, r)


async def detail(b, errors, lead):
    was = await counts(lead)
    p, sent = await enter(b, errors, 'card'); now = await counts(lead)
    ok('명함 QR: 첫 화면이 열리고 명함 QR 1명', p.url == U and grown(was, now) == {'CARD': (1, 0)}, (p.url, sent, grown(was, now)))
    await p.reload(); await p.wait_for_load_state('networkidle'); await p.goto(U + 'notices', referer='https://www.google.com/'); await p.wait_for_load_state('networkidle')
    await lead.goto(U + 'admin/traffic'); await lead.click('#t-tabs button:has-text("세부 이력")'); await lead.wait_for_selector('#visit-log tbody tr td'); await lead.wait_for_timeout(600)
    seen = [await r.locator('td').all_inner_texts() for r in (await lead.locator('#visit-log tbody tr').all())[:2]]
    ok('세부 이력: 다른 사이트에서 다시 온 것은 남고 새로고침은 남지 않음', [r[1] for r in seen] == ['구글', '명함 QR'] and seen[0][2].startswith('https://www.google.com') and seen[1][2] == '-', seen)
    if SHOTS: await lead.screenshot(path=os.path.join(SHOTS, 'visit-log.png'))


async def main():
    errors = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); lead = await new_page(b, errors); await login(lead, True, 'lead')
        try:
            p = await visits(b, errors, lead); await others(b, errors, lead); await quote(p, lead); await failure(b, errors); await detail(b, errors, lead); await screen(b, errors, lead)
        except Exception as e:
            ok('진행 중 멈춤', False, str(e)[:300])
        await close(b)
    finish(errors)
asyncio.run(main())
