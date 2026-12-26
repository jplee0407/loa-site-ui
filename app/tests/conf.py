# 화면 자동 테스트 공통 설정: 시험할 대상 주소 (2026-12-21, 이관 준비 8-2 #4)
#
# 대상 주소를 정하는 순서 (앞의 것이 있으면 그것을 씀)
#   1) 명령 뒤에 준 주소       python tests/e2e_buyer.py http://localhost:5173/loa-site-ui/app/
#   2) 환경변수 APP_URL        $env:APP_URL = 'https://staging.example.com/'   (PowerShell)
#   3) 기본값                  http://localhost:4173/loa-site-ui/app/  (npx vite preview --port 4173)
#
# 지금 테스트는 '로컬 데이터 모드'(브라우저 localStorage = 파일 DB)에서 돌며, 일부 검사는 저장된 표를
# localStorage 에서 직접 읽어 확인한다. 운영(REST) 서버를 대상으로 할 때는 그 검사를 테스트 환경 전용
# 조회 API로 바꿔야 한다 → docs/dev/test-cases.md '대상 주소 바꿔 실행'.
import asyncio, os, sys, time

DEFAULT_URL = 'http://localhost:4173/loa-site-ui/app/'


def target():
    u = next((a for a in sys.argv[1:] if a.startswith('http')), None) or os.environ.get('APP_URL') or DEFAULT_URL
    return u if u.endswith('/') else u + '/'


# 관리자 목록(AG Grid, 2026-12-21) 읽기: 줄 = '.ag-row', 칸 = '.ag-cell'(칸 id c0, c1 …), 머리글 = '.ag-header-row-column .ag-header-cell'
# 줄 글자는 예전 표(<tr>)의 innerText 처럼 칸을 탭으로 이어서 돌려줌 → row.split('\t')[n] 이 n번째 칸
ROW_JS = "x => [...x.querySelectorAll('.ag-cell')].map(c => c.innerText.trim()).join('\\t')"
ROWS_JS = "e => e.map(" + ROW_JS + ")"
HEADS_JS = "e => e.map(x => x.innerText.trim())"


# 조건이 참이 될 때까지 기다리기. Playwright 의 wait_for_function 은 화면 안에서 eval 을 써서 보안 정책(CSP)에 막힌다 (12-26)
async def wait_js(pg, expr, timeout=30000):
    until = time.time() + timeout / 1000
    while time.time() < until:
        try:
            if await pg.evaluate(expr): return
        except Exception as e:
            if 'context was destroyed' not in str(e): raise
        await asyncio.sleep(0.05)
    raise TimeoutError('기다린 조건이 참이 되지 않음: ' + expr[:120])


# 신청서 저장: 견적서와 조건이 다르면 견적서를 다시 받은 뒤(FR-24, 12-24) 저장
async def save_app(pg):
    await pg.wait_for_timeout(200)
    if await pg.locator('#requote').count():
        await pg.click('#requote'); await pg.wait_for_selector('.modal .qdoc'); await pg.locator('.modal footer .btn.ghost').click(); await pg.wait_for_timeout(200)
    if await pg.is_disabled('#save') and await pg.is_enabled('#pdf'): return  # 고친 것이 없으면 [저장]은 꺼져 있다 (FR-24)
    await pg.click('#save'); await pg.wait_for_timeout(250)


# 받은 견적서를 모두 만료시킴: 카트의 버튼이 [견적서 받기]로 돌아가 새로 발급할 수 있다 (FR-16, 12-26). 뒤에 화면을 다시 열어야 반영된다
async def expire_quotes(pg):
    await pg.evaluate("() => { const k = 'loadb:tb_quote', t = JSON.parse(localStorage.getItem(k) || 'null'); if (!t) return; t.rows.forEach(q => { q.issue_dt = '2026-01-02T10:00:00'; }); localStorage.setItem(k, JSON.stringify(t)); }")


# 신청서 PDF 받기: [신청서 다운로드] → 내용 확인 창 → [PDF 다운로드] (FR-24, 12-25)
async def pdf_down(pg):
    await pg.click('#pdf'); await pg.click('#pdf-ok')


# 화면이 멈출 때까지 기다림 (2026-12-25): 정해진 시간을 다 쓰지 않고, 화면 내용이 QUIET ms 동안 바뀌지 않으면 바로 돌아온다.
# 늦어도 ms 뒤에는 돌아온다(예전 고정 기다림과 같음). 로그인처럼 화면이 멈춘 채 계산하는 곳은 wait_for_selector 로 결과를 직접 기다린다
QUIET = 300
SETTLE_JS = """([quiet, max]) => new Promise(done => {
  const end = () => { clearTimeout(idle); clearTimeout(limit); watch.disconnect(); done() };
  let idle = setTimeout(end, quiet); const limit = setTimeout(end, max);
  const watch = new MutationObserver(() => { clearTimeout(idle); idle = setTimeout(end, quiet) });
  watch.observe(document, { subtree: true, childList: true, attributes: true, characterData: true }) })"""


async def settle(pg, ms):
    if ms <= QUIET:
        await pg.wait_for_timeout(ms); return
    until = time.monotonic() + ms / 1000
    while (left := (until - time.monotonic()) * 1000) > 0:
        try:
            await pg.evaluate(SETTLE_JS, [min(QUIET, left), left]); return
        except Exception as e:  # 기다리는 사이 다른 화면으로 넘어가면 새 화면에서 이어서 기다림
            if 'context was destroyed' not in str(e) and 'navigation' not in str(e): raise
            await pg.wait_for_load_state()


# 할 일이 끝날 때까지 기다림 (2026-12-26): 화면뿐 아니라 뒤에서 도는 일까지 끝났는지 본다.
# IDLE_JS 를 새 창마다 add_init_script 로 넣으면 암호화 계산·통신·짧은 예약(0.8초 이하)을 세고, 화면 변화·스크롤·저장 시각을 적어 둔다.
# idle 은 남은 일이 없고 QUIET_IDLE ms 동안 조용하면 돌아온다. 저장·로그인 뒤에도 쓸 수 있다. 바쁠 때는 정한 시간보다 더(최대 15초) 기다린다
QUIET_IDLE = 150
IDLE_JS = """(() => {
  let busy = 0, last = performance.now();
  const touch = () => { last = performance.now() };
  const track = promise => { busy++; touch(); const end = () => { busy--; touch() }; promise.then(end, end); return promise };
  const subtle = crypto.subtle && Object.getPrototypeOf(crypto.subtle);
  for (const name of ['encrypt', 'decrypt', 'sign', 'digest', 'importKey', 'deriveBits']) {
    const original = subtle && subtle[name];
    if (original) subtle[name] = function (...a) { return track(original.apply(this, a)) };
  }
  const fetch0 = window.fetch; window.fetch = (...a) => track(fetch0(...a));
  const set0 = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { touch(); return set0.apply(this, a) };
  const timer0 = window.setTimeout, clear0 = window.clearTimeout, waiting = new Set();
  const done = id => { if (waiting.delete(id)) { busy--; touch() } };
  window.setTimeout = (fn, ms, ...a) => {
    if (typeof fn !== 'function' || ms > 800) return timer0(fn, ms, ...a);
    const id = timer0(() => { try { fn(...a) } finally { done(id) } }, ms); waiting.add(id); busy++; return id;
  };
  window.clearTimeout = id => { done(id); clear0(id) };
  for (const name of ['scroll', 'transitionrun', 'transitionend']) addEventListener(name, touch, true);
  new MutationObserver(touch).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  window.__idle = (quiet, max) => new Promise(ok => {
    const from = performance.now();
    const look = () => { const now = performance.now(); if ((!busy && now - Math.max(last, from) >= quiet) || now - from > max) ok(busy); else timer0(look, 20) };
    look();
  });
})()"""


async def idle(pg, ms):
    until = time.monotonic() + 15
    while time.monotonic() < until:
        try:
            if await pg.evaluate("([q, m]) => window.__idle ? window.__idle(q, m).then(() => true) : false", [QUIET_IDLE, 15000]): return
            await pg.wait_for_timeout(ms); return  # IDLE_JS 를 넣지 않은 창은 예전처럼 정한 시간만
        except Exception as e:  # 기다리는 사이 다른 화면으로 넘어가면 새 화면에서 이어서
            if 'context was destroyed' not in str(e) and 'navigation' not in str(e): raise
            await pg.wait_for_load_state()


# 묶음을 주제별로 나눠 돌림 (2026-12-25): '--part 이름,이름'이 있으면 그 주제만. 주제마다 새 브라우저 창(빈 자료)에서 시작해 서로 영향을 주지 않는다
async def run_parts(parts, url, ok, results, init):
    from playwright.async_api import async_playwright
    a = sys.argv; pick = a[a.index('--part') + 1].split(',') if '--part' in a[:-1] else list(parts)
    if set(pick) - set(parts):
        print('없는 주제:', ', '.join(set(pick) - set(parts)), '/ 있는 주제:', ', '.join(parts)); sys.exit(2)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name in pick:
            t = time.monotonic(); errs = []
            c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True); await c.add_init_script(init)
            c.on('page', lambda x: (x.on('pageerror', lambda e: errs.append(str(e))), x.on('dialog', lambda d: asyncio.ensure_future(d.accept()))))
            pg = await c.new_page()
            try:
                await pg.goto(url); await parts[name](c, pg)
            except Exception as e:  # 한 주제가 멈춰도 나머지는 계속
                ok(f'{name} 진행 중 멈춤', False, (pg.url, str(e)[:300]))
            ok(f'화면 오류 없음({name})', not errs, errs[:3]); await c.close(); print(f'  [{name}] {time.monotonic() - t:.0f}초')
        await b.close()
    n = sum(1 for _, x in results if x); print(f'결과: {n} / {len(results)} 통과'); sys.exit(0 if n == len(results) else 1)
