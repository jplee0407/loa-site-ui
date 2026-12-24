# 견적서·신청서 PDF 점검 도구 (12-24): 두 양식(화산협·티오이십일) × 후발·변경등록의 PDF 10개를 실제로 내려받아 쪽수와 쪽 경계에서 잘린 글자를 본다.
# 실행: python tests/tools/check_pdf.py [대상 주소] [webkit|firefox] [--full]   (기본은 크롬. webkit 은 아이폰 크기 + 화면이 밀린 상태를 흉내)
#   webkit·firefox 는 한 번 설치해야 한다: python -m playwright install webkit firefox  /  PDF 읽기: pip install pymupdf numpy
# 기본은 샘플(화산협 후발등록 견적서·신청서 2개). 10개 전부는 --full 을 붙인다.
# 기대 쪽수: 견적서 1쪽, 화산협 신청서 8쪽, 티오이십일 신청서 7쪽. PDF 는 임시 폴더 loa-check 에 남으니 눈으로도 본다.
import asyncio, os, sys

import numpy as np
import pymupdf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check_phone import ENGINE, FULL, LOCAL, OUT, U, W, async_playwright, detail, member, save_app

PAGES = {'108-88-3': 8, '50-00-0': 7}  # 물질(화산협 / 티오이십일) → 신청서 쪽수
MARGIN_MM = {'견적서': 14, '신청서': 24}
# 아이폰에서 화면이 밀리거나 확대되면 요소 위치가 어긋나 빈 쪽이 생기던 상황을 흉내
SHIFT = """(() => { if (window.shifted) return; window.shifted = true;
  const original = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { const r = original.call(this);
    return this.ownerDocument === document && this.closest('.html2pdf__overlay') ? new DOMRect(r.x, r.y - 37.4, r.width, r.height) : r } })()"""


def cut_text(path, margin):
    """쪽 경계에 걸린 검은 글자가 있는 쪽 (가로로 긴 표 테두리는 뺌)"""
    found = []
    for number, page in enumerate(pymupdf.open(path), 1):
        pix = page.get_pixmap(dpi=254, colorspace='gray')  # 1mm = 10점
        ink = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)[:, 200:-200] < 110
        for y in (margin * 10 + 2, (297 - margin) * 10 - 7):
            count = int(ink[y:y + 4].sum())
            longest = max((len(run) for run in ''.join('1' if x else '0' for x in ink[y:y + 4].any(axis=0)).split('0')), default=0)
            if count > 25 and longest < 300: found.append(number)
    return found


async def check(p, cas):
    browser = await getattr(p, ENGINE).launch()
    phone = {k: v for k, v in p.devices['iPhone 15 Pro Max'].items() if k != 'default_browser_type'}
    context = await browser.new_context(**(phone if ENGINE == 'webkit' else {'viewport': {'width': 1400, 'height': 1000}}))
    await context.add_init_script(LOCAL)
    g = await context.new_page(); g.set_default_timeout(25000); bad = 0

    async def download(kind, name, pages):
        nonlocal bad
        if ENGINE == 'webkit': await g.evaluate(SHIFT)
        async with g.expect_download(timeout=50000) as event: await g.click('.modal footer .btn.primary')
        path = f'{OUT}/pdf-{ENGINE}-{cas}-{kind}-{name}.pdf'; await (await event.value).save_as(path)
        count, cut = len(pymupdf.open(path)), cut_text(path, MARGIN_MM[kind])
        good = count == pages and not cut; bad += not good
        print('PASS' if good else 'FAIL', ENGINE, cas, kind, name, f'{count}쪽(기대 {pages})', f'잘린 쪽 {cut}' if cut else '')
        await W(g, 300); await g.locator('.modal footer .btn.ghost').first.click(); await W(g, 300)

    await member(g)
    for reg in ('NEW', 'CHG') if FULL else ('NEW',):
        await detail(g, cas); await g.check(f'input[name=reg][value={reg}]'); await W(g, 300)
        if reg == 'CHG': await g.check('input[name=from][value="0"]')
        await g.check('input[name=band][value="1"]'); await W(g, 300); await g.click('.modal [data-act=add]'); await W(g, 900)
        if await g.locator('[data-dup=add]').count(): await g.click('[data-dup=add]'); await W(g, 700)
    for reg in ('후발등록', '변경등록') if FULL else ('후발등록',):
        await g.goto(U + 'cart'); await W(g, 1300)
        row = g.locator(f'#cart tbody tr:has-text("{cas}"):has-text("{reg}")').first
        await row.locator('[data-quote-one]').click(); await W(g, 1800); await download('견적서', reg, 1)
        await row.locator('a.btn').click(); await W(g, 1800); await save_app(g); await W(g, 1300)
        await g.click('#preview'); await W(g, 1800); await download('신청서', reg, PAGES[cas])
    if not FULL:
        await browser.close(); return bad
    await g.goto(U + 'cart'); await W(g, 1300); await g.check('#chk-all'); await g.locator('[data-quote=all]').first.click(); await W(g, 1800)
    await download('견적서', '통합', 1); await browser.close(); return bad


async def main():
    async with async_playwright() as p: bad = sum(await asyncio.gather(*(check(p, cas) for cas in (PAGES if FULL else ['108-88-3']))))
    print(f'문제 {bad}건. PDF: {OUT}'); sys.exit(1 if bad else 0)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    asyncio.run(main())
