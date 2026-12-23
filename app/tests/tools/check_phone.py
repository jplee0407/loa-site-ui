# 휴대폰(360·390px) 점검 도구 (12-24): 구매자 화면 24개에서 글자 겹침, 화면 밖으로 나간 글, 옆 스크롤을 찾는다.
# 실행: npm run build; npx vite preview --port 4173 을 띄운 뒤  python tests/tools/check_phone.py [대상 주소]
# 문제가 있으면 그 화면 이름과 글자를 보여 주고 사진을 남긴다. 옆으로 미는 표 안의 가려진 글은 문제로 보지 않는다.
import asyncio, os, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from playwright.async_api import async_playwright
from conf import save_app
from e2e_order import U, W, detail, member

OUT = os.path.join(tempfile.gettempdir(), 'loa-check')  # 사진을 두는 곳(저장소 밖)
LOCAL = """try { localStorage.setItem('loa.datamode', 'local');
  Object.keys(localStorage).filter(k => k.startsWith('loa.notice')).forEach(k => localStorage.setItem(k, '2999-01-01')) } catch (e) {}"""

FIND_JS = r"""root=>{const top=document.querySelector(root)||document.body,vw=document.documentElement.clientWidth,T=[];
const skip=e=>e.closest('.proto-bar,.scr-badge,[data-proto],.a4doc .seal,.qseal')||[...function*(x){while(x&&x!==top.parentElement){yield x;x=x.parentElement}}(e)].some(x=>getComputedStyle(x).position==='fixed'&&!x.matches('.modal-back'));
const w=document.createTreeWalker(top,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(!n.textContent.trim())continue;const e=n.parentElement,cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.opacity==='0'||e.closest('option,select,script,style')||skip(e))continue;const g=document.createRange();g.selectNodeContents(n);
 // 가로 스크롤 상자 밖으로 잘린 부분은 보이는 만큼만
 let c={l:-1e9,r:1e9,t:-1e9,b:1e9};for(let p=e;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX;if(o!=='visible'){const b=p.getBoundingClientRect();c.l=Math.max(c.l,b.left);c.r=Math.min(c.r,b.right);if(o!=='clip'&&p.scrollHeight>p.clientHeight+1&&!p.matches('.modal')){c.t=Math.max(c.t,b.top);c.b=Math.min(c.b,b.bottom)}}}
 for(const r of g.getClientRects()){const l=Math.max(r.left,c.l),R=Math.min(r.right,c.r);if(R-l>1&&r.height>2&&r.top<c.b-3&&r.bottom>c.t+3)T.push({e,t:n.textContent.trim().slice(0,22),l,r:R,y:r.top+r.height*.22,b:r.bottom-r.height*.22})}}
const O=new Set();T.sort((a,b)=>a.y-b.y);for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length&&T[j].y<T[i].b;j++){const a=T[i],b=T[j];if(a.e===b.e)continue;const x=Math.min(a.r,b.r)-Math.max(a.l,b.l),y=Math.min(a.b,b.b)-Math.max(a.y,b.y);if(x>2&&y>2)O.add(a.t+' × '+b.t)}
const over=[...new Set(T.filter(t=>t.r>vw+1).map(t=>t.t))];return {겹침:[...O].slice(0,8),화면밖:over.slice(0,6),옆스크롤:document.documentElement.scrollWidth-vw}}"""

async def run(p,w):
    b=await p.chromium.launch(); c=await b.new_context(viewport={'width':w,'height':800},is_mobile=True,has_touch=True); await c.add_init_script(LOCAL)
    g=await c.new_page(); g.set_default_timeout(15000); bad=0; n=0
    async def chk(nm,root='body'):
        nonlocal bad,n
        r=await g.evaluate(FIND_JS,root); n+=1
        if r['겹침'] or r['화면밖'] or r['옆스크롤']>0: bad+=1; print(w,nm,r); await g.screenshot(path=f'{OUT}/phone-{w}-{nm}.png')
    for nm,u in (('첫화면',''),('검색','search?q=108-88-3'),('로그인','login'),('가입','signup'),('찾기','find'),('공지','notices'),('안내','guide/loa'),('약관','terms'),('개인정보','privacy')):
        await g.goto(U+u); await W(g,700); await chk(nm)
    await member(g); await detail(g,'108-88-3'); await chk('물질상세','.modal')
    await g.check('input[name=reg][value=CHG]'); await W(g,400); await chk('물질상세-변경','.modal'); await g.check('input[name=reg][value=NEW]'); await g.check('input[name=band][value="1"]'); await W(g,300); await g.click('.modal [data-act=add]'); await W(g,900); await chk('담은뒤안내','.modal')
    await g.goto(U+'cart'); await W(g,1200); await chk('카트')
    await g.locator('[data-quote-one]').first.click(); await W(g,1800); await chk('견적서개별','.modal'); await g.locator('.modal footer .btn.ghost').click(); await W(g,300)
    await g.locator('[data-quote=all]').first.click(); await W(g,1800); await chk('견적서통합','.modal'); await g.locator('.modal footer .btn.ghost').click(); await W(g,300)
    await g.locator('#cart a.btn:has-text("신청서")').first.click(); await W(g,1800); await chk('신청서작성')
    await save_app(g); await W(g,1200); await g.click('#preview'); await W(g,1500); await chk('신청서미리보기','.modal'); await g.locator('.modal footer .btn.ghost').first.click()
    for cas in ('108-88-3','50-00-0'):
        await detail(g,cas); await g.check('input[name=reg][value=CHG]'); await W(g,300); await g.check('input[name=from][value="0"]'); await g.check('input[name=band][value="1"]'); await W(g,300); await g.click('.modal [data-act=add]'); await W(g,900)
        if await g.locator('[data-dup=add]').count(): await g.click('[data-dup=add]'); await W(g,700)
        await g.goto(U+'cart'); await W(g,1200); r=g.locator(f'#cart tbody tr:has-text("{cas}"):has-text("변경등록")'); await r.locator('[data-quote-one]').click(); await W(g,1500); await g.locator('.modal footer .btn.ghost').first.evaluate('e=>e.click()'); await W(g,300)
        await r.locator('a.btn').click(); await W(g,1700); await chk('변경신청작성'+cas); await save_app(g); await W(g,1200); await g.click('#preview'); await W(g,1500); await chk('변경신청서'+cas,'.modal'); await g.locator('.modal footer .btn.ghost').first.click()
    for nm,u in (('마이페이지','mypage'),('내문의','myinquiries'),('내정보','myinfo')):
        await g.goto(U+u); await W(g,1100); await chk(nm)
    print(f'{w}px: 화면 {n}개, 문제 {bad}건'); await b.close(); return bad


async def main():
    async with async_playwright() as p: bad = await asyncio.gather(run(p,360),run(p,390))
    if sum(bad): print('문제 화면 사진:', OUT)
    sys.exit(1 if sum(bad) else 0)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    asyncio.run(main())
