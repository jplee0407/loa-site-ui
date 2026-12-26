# 공개 화면을 완성된 HTML로 미리 만들기 (사전 렌더링, NFR-01 — 요구사항 9장 10번 12-19 결정)
# 검색엔진·AI 검색 로봇 대부분은 화면 프로그램(JS)을 실행하지 않으므로, 사람에게 보이는 것과 같은 내용을 HTML로 넣어 둔다.
# 사람에게도 같은 HTML이 먼저 보이고, 곧바로 앱이 그 위에 다시 그린다(내용 동일 → 클로킹 아님).
#
# 실행: npm run build 뒤  python scripts/prerender.py   (Python + Playwright 필요: pip install playwright && playwright install chromium)
# 대상 주소 목록은 scripts/seo-files.mjs 가 만든 dist/.prerender-routes.json (공개 화면만. 회원·관리자·가격 화면은 대상 아님)
# 운영(Spring)에서는 이 결과(dist)를 그대로 올리거나, 같은 방식으로 배포 때 한 번 만든다 (docs/dev/seo.md)
import asyncio, json, os, sys, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.async_api import async_playwright

DIST = Path(__file__).resolve().parent.parent / 'dist'
BASE = os.environ.get('VITE_BASE', '/loa-site-ui/app/')
PORT = int(os.environ.get('PRERENDER_PORT', '4199'))
ROUTES_FILE = DIST / '.prerender-routes.json'
SHELL = (DIST / 'index.html').read_text(encoding='utf-8')  # 미리 만들기 전 원본 (모든 주소의 시작 화면)


class Handler(SimpleHTTPRequestHandler):
    # BASE 아래 주소 → dist 파일, 없는 주소는 원본 index.html (앱이 주소를 보고 화면을 그림)
    def do_GET(self):
        p = self.path.split('?')[0].split('#')[0]
        if not p.startswith(BASE):
            self.send_error(404); return
        rel = p[len(BASE):]
        f = DIST / rel
        if rel and f.is_file():
            return self._send(f.read_bytes(), self.guess_type(str(f)))
        self._send(SHELL.encode('utf-8'), 'text/html; charset=utf-8')

    def _send(self, body, ctype):
        self.send_response(200); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

    def log_message(self, *a):
        pass


async def main():
    routes = json.loads(ROUTES_FILE.read_text(encoding='utf-8'))
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    done, failed = 0, []
    async with async_playwright() as pw:
        br = await pw.chromium.launch()
        ctx = await br.new_context(locale='ko-KR')
        await ctx.add_init_script('window.__PRERENDER__ = true;')  # 공지 팝업·자동 로그아웃 같은 화면 효과는 넣지 않음
        for r in routes:
            pg = await ctx.new_page()
            try:
                await pg.goto(f'http://127.0.0.1:{PORT}{BASE.rstrip("/")}{r}', wait_until='networkidle', timeout=30000)
                await pg.wait_for_timeout(400)
                html = await pg.evaluate("""() => {
                  document.querySelectorAll('.modal-back,.toast,[data-prerender-skip]').forEach(e => e.remove());
                  document.documentElement.setAttribute('data-prerendered', '');
                  return '<!DOCTYPE html>\\n' + document.documentElement.outerHTML; }""")
                html = html.replace(f'http://127.0.0.1:{PORT}', '')  # 브라우저가 붙인 빌드용 주소를 뺀다
                if '<main' not in html:
                    raise RuntimeError('화면이 그려지지 않음')
                out = DIST / (r.strip('/') + '/index.html' if r != '/' else 'index.html')
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(html, encoding='utf-8')
                done += 1
            except Exception as e:  # 한 화면이 실패해도 나머지는 만든다 (실패한 화면은 앱이 그대로 그림)
                failed.append(f'{r}: {e}')
            await pg.close()
        await br.close()
    srv.shutdown()
    ROUTES_FILE.unlink(missing_ok=True)
    print(f'미리 만든 화면 {done}/{len(routes)}개' + (' — 실패: ' + '; '.join(failed) if failed else ''))
    return 1 if failed and not done else 0

if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
