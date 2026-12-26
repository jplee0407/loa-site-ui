# PC 화면 전후 비교 도구 (12-24): 구매자 화면을 1400·1100px 에서 찍어 고치기 전과 한 점도 다르지 않은지 본다.
# 1) 고치기 전 판을 빌드해 띄우고   python tests/tools/check_pc.py before
# 2) 고친 판을 빌드해 띄우고        python tests/tools/check_pc.py after before
# 휴대폰 모양이나 코드 정리처럼 'PC 는 그대로여야 하는' 수정에 쓴다. 다른 사진은 이름을 보여 준다(사진도 남음).
import asyncio, hashlib, json, os, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from playwright.async_api import async_playwright
from conf import save_app
from e2e_order import U, W, detail, member

OUT = os.path.join(tempfile.gettempdir(), 'loa-check')  # 사진을 두는 곳(저장소 밖)
LOCAL = """try { localStorage.setItem('loa.datamode', 'local');
  Object.keys(localStorage).filter(k => k.startsWith('loa.notice')).forEach(k => localStorage.setItem(k, '2999-01-01')) } catch (e) {}"""

NAMES = [a for a in sys.argv[1:] if not a.startswith('http')]
NAME = NAMES[0] if NAMES else 'before'  # 이번에 찍는 사진 묶음 이름
BASE = NAMES[1] if len(NAMES) > 1 else None  # 비교할 묶음 이름
H = {}  # 화면 이름 → 사진 지문


async def run(p,w):
    b=await p.chromium.launch(); c=await b.new_context(viewport={'width':w,'height':1000},reduced_motion='reduce'); await c.add_init_script(LOCAL)
    g=await c.new_page(); g.set_default_timeout(20000); await g.clock.set_fixed_time('2026-12-24T10:00:00')
    async def snap(n,sel=None):
        await W(g,600); await g.add_style_tag(content='*{caret-color:transparent!important;transition:none!important;animation:none!important}.toast{display:none!important}'); await g.mouse.move(0,0); d=await (g.locator(sel).first.screenshot() if sel else g.screenshot(full_page=True)); H[f'{w} {n}']=hashlib.md5(d).hexdigest(); open(f'{OUT}/pc-{NAME}-{w}-{n}.png','wb').write(d)
    await member(g); await detail(g,'108-88-3'); await g.check('input[name=band][value="1"]'); await snap('물질상세'); await g.click('.modal [data-act=add]'); await W(g,900)
    await g.goto(U+'cart'); await W(g,1300); await snap('카트'); await g.check('#chk-all')
    for s,n in (('[data-quote-one]','견적개별'),('[data-quote=all]','견적통합')):
        await g.locator(s).first.click(); await W(g,2000); await snap(n,'.modal .qdoc'); await snap(n+'창'); await g.locator('.modal footer .btn.ghost').click(); await W(g,300)
    await g.locator('#cart a.btn:has-text("신청서")').first.click(); await W(g,1800); await snap('신청서작성')
    await save_app(g); await W(g,2500); await g.click('#pdf'); await W(g,2000); await snap('신청서문서','.modal .a4doc'); await snap('신청서창'); await g.locator('.modal footer .btn.ghost').first.click()
    for n in ('mypage','myinfo','myinquiries'): await g.goto(U+n); await W(g,1200); await snap(n)
    await b.close()


async def main():
    async with async_playwright() as p: await asyncio.gather(run(p,1400),run(p,1100))
    json.dump(H, open(f'{OUT}/pc-{NAME}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'PC 사진 {len(H)}장: {OUT}')
    if not BASE:
        return
    before = json.load(open(f'{OUT}/pc-{BASE}.json', encoding='utf-8'))
    changed = [k for k in sorted(before.keys() | H.keys()) if before.get(k) != H.get(k)]
    print(f'{BASE} 와 다른 사진 {len(changed)}장', changed)
    sys.exit(1 if changed else 0)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    asyncio.run(main())
