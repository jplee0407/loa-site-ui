# 휴대폰(360·390px) 점검 도구 (12-24): 구매자 화면 30개에서 글자 겹침, 카드 밖으로 나간 입력칸·버튼, 화면 밖으로 나간 글, 옆 스크롤을 찾는다.
# 실행: npm run build; npx vite preview --port 4173 을 띄운 뒤  python tests/tools/check_phone.py [대상 주소] [webkit|firefox] [--full]
#   webkit·firefox 는 한 번 설치해야 한다: python -m playwright install webkit firefox
# 기본은 샘플(390px, 대표 화면 5개: 가입 담당자·카트·견적서·신청서 미리보기·내 정보). 전체(360·390px, 30개씩)는 --full 을 붙인다.
# 문제가 있으면 그 화면 이름과 글자를 보여 주고 사진을 남긴다. 옆으로 미는 표 안의 가려진 글은 문제로 보지 않는다.
import asyncio, os, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from playwright.async_api import async_playwright
from conf import save_app
from e2e_order import U, W, detail, member

ENGINE = next((a for a in sys.argv[1:] if a in ('chromium', 'webkit', 'firefox')), 'chromium')  # webkit = 아이폰 사파리와 같은 엔진
FULL = '--full' in sys.argv
OUT = os.path.join(tempfile.gettempdir(), 'loa-check')  # 사진을 두는 곳(저장소 밖)
LOCAL = """try { localStorage.setItem('loa.datamode', 'local');
  Object.keys(localStorage).filter(k => k.startsWith('loa.notice')).forEach(k => localStorage.setItem(k, '2999-01-01')) } catch (e) {}"""

FIND_JS = r"""root=>{const top=document.querySelector(root)||document.body,vw=document.documentElement.clientWidth,T=[];
const skip=e=>e.closest('.proto-bar,.scr-badge,[data-proto],.a4doc .seal,.qseal')||[...function*(x){while(x&&x!==top.parentElement){yield x;x=x.parentElement}}(e)].some(x=>getComputedStyle(x).position==='fixed'&&!x.matches('.modal-back'));
const w=document.createTreeWalker(top,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(!n.textContent.trim())continue;const e=n.parentElement,cs=getComputedStyle(e);if(!e.checkVisibility()||cs.visibility==='hidden'||cs.opacity==='0'||e.closest('option,select,script,style')||skip(e))continue;const g=document.createRange();g.selectNodeContents(n);
 // 스크롤 상자 밖으로 잘린 부분은 가로·세로 모두 보이는 만큼만
 let c={l:-1e9,r:1e9,t:-1e9,b:1e9};for(let p=e;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX;if(o!=='visible'){const b=p.getBoundingClientRect();c.l=Math.max(c.l,b.left);c.r=Math.min(c.r,b.right);if(o!=='clip'&&p.scrollHeight>p.clientHeight+1&&!p.matches('.modal')){c.t=Math.max(c.t,b.top);c.b=Math.min(c.b,b.bottom)}}}
 // 창 아래에 붙어 있는 불투명한 단추 칸 뒤로 지나가는 글은 가려져 보이지 않으므로 단추 칸 위까지만
 const foot=e.closest('.modal')?.querySelector('footer');if(foot&&!foot.contains(e)&&getComputedStyle(foot).position==='sticky'&&/^rgb\(/.test(getComputedStyle(foot).backgroundColor))c.b=Math.min(c.b,foot.getBoundingClientRect().top);
 for(const r of g.getClientRects()){const l=Math.max(r.left,c.l),R=Math.min(r.right,c.r);if(R-l>1&&r.height>2&&r.top<c.b-3&&r.bottom>c.t+3)T.push({e,t:n.textContent.trim().slice(0,22),l,r:R,y:Math.max(r.top+r.height*.22,c.t),b:Math.min(r.bottom-r.height*.22,c.b)})}}
for(const e of top.querySelectorAll('input,select,textarea')){const r=e.getBoundingClientRect();if(r.width>30&&!['radio','checkbox','file'].includes(e.type)&&!skip(e)&&!e.closest('.grid-wrap'))T.push({e,t:'['+(e.id||e.type)+' 칸]',l:r.left,r:r.right,y:r.top+4,b:r.bottom-4})}
const O=new Set();T.sort((a,b)=>a.y-b.y);for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length&&T[j].y<T[i].b;j++){const a=T[i],b=T[j];if(a.e===b.e)continue;const x=Math.min(a.r,b.r)-Math.max(a.l,b.l),y=Math.min(a.b,b.b)-Math.max(a.y,b.y);if(x>2&&y>2)O.add(a.t+' × '+b.t)}
const over=[...new Set(T.filter(t=>t.r>vw+1).map(t=>t.t))];// 카드·창보다 오른쪽으로 나간 입력칸·버튼 (옆으로 미는 표 안은 제외)
const box=[...top.querySelectorAll('input,select,textarea,button,.btn')].filter(e=>{const r=e.getBoundingClientRect(),p=e.closest('.panel,.modal,.wrap');if(!r.width||!p||skip(e))return false;for(let q=e.parentElement;q&&q!==p;q=q.parentElement)if(getComputedStyle(q).overflowX!=='visible')return false;return r.right>p.getBoundingClientRect().right+1}).map(e=>e.id||e.textContent.trim().slice(0,20)||e.name||e.className);
return {상자밖:[...new Set(box)].slice(0,8),겹침:[...O].slice(0,8),화면밖:over.slice(0,6),옆스크롤:document.documentElement.scrollWidth-vw}}"""

async def signup(g, chk, only_person=False):  # 가입의 모든 단계(약관은 위에서 봄): 처음 가입하는 회사, 이미 있는 회사, 담당자 정보
    for biz, name in ((None, '새회사'), ('123-45-67890', '기존회사'))[1 if only_person else 0:]:
        await g.goto(U); await W(g, 300); await g.goto(U + 'signup'); await W(g, 600)
        await g.check('#agree-all'); await g.click('.step >> nth=0 >> .btn.primary'); await W(g, 300)
        await (g.fill('#bizno', biz) if biz else g.click('#biz-sample')); await g.click('#biz-check'); await W(g, 700)
        if not only_person: await chk('가입-' + name)
    await g.check('#biz-ok'); await g.click('.step >> nth=1 >> .btn.primary'); await W(g, 300)
    await g.click('.step >> nth=2 >> .btn.primary'); await W(g, 300)
    if not only_person: await chk('가입-담당자(빈칸 안내)')
    await g.fill('#uid', 'phone01'); await g.click('#idcheck'); await g.fill('#pw1', 'testpass12!'); await g.fill('#pw2', 'x')
    await g.fill('#mname', '시험자'); await g.fill('#phone', '010-7777-7777'); await g.fill('#email', 'test01@example.com')
    await g.click('#code-send'); await W(g, 900); await chk('가입-담당자(인증코드)')


async def sample(g, chk):  # 대표 화면만
    await signup(g, chk, only_person=True)
    await member(g); await detail(g, '108-88-3'); await g.click('.modal [data-act=add]'); await W(g, 900)
    await g.goto(U + 'cart'); await W(g, 1200); await chk('카트')
    await g.locator('[data-quote-one]').first.click(); await W(g, 1800); await chk('견적서개별', '.modal')
    await g.locator('.modal footer .btn.ghost').click(); await W(g, 300)
    await g.locator('#cart a.btn:has-text("신청서")').first.click(); await W(g, 1800); await save_app(g); await W(g, 1200)
    await g.click('#pdf'); await W(g, 1500); await chk('신청서미리보기', '.modal')
    await g.goto(U + 'myinfo'); await W(g, 1100); await chk('내정보')


async def run(p,w):
    b=await getattr(p,ENGINE).launch(); mobile={} if ENGINE=='firefox' else {'is_mobile':True}; c=await b.new_context(viewport={'width':w,'height':800},has_touch=True,**mobile); await c.add_init_script(LOCAL)
    g=await c.new_page(); g.set_default_timeout(15000); bad=0; n=0
    async def chk(nm,root='body'):
        nonlocal bad,n
        await g.evaluate("document.querySelectorAll('input').forEach(e => { if (!['radio','checkbox','file'].includes(e.type)) e.size = 45 })")  # 아이폰 사파리는 입력칸 기본 폭이 더 넓음(12-24 가입 화면이 넘친 원인)
        r=await g.evaluate(FIND_JS,root); n+=1
        if r['상자밖'] or r['겹침'] or r['화면밖'] or r['옆스크롤']>0: bad+=1; print(w,nm,r); await g.screenshot(path=f'{OUT}/phone-{w}-{nm}.png')
    if not FULL:
        await sample(g, chk); print(f'{w}px 샘플: 화면 {n}개, 문제 {bad}건 (전체는 --full)'); await b.close(); return bad
    for nm,u in (('첫화면',''),('검색','search?q=108-88-3'),('로그인','login'),('가입','signup'),('찾기','find'),('공지','notices'),('안내','guide/loa'),('약관','terms'),('개인정보','privacy')):
        await g.goto(U+u); await W(g,700); await chk(nm)
    await signup(g, chk)
    await g.goto(U + 'find'); await W(g, 500); await g.click('.tabs button >> nth=1'); await chk('비밀번호찾기')
    await g.goto(U + 'connect'); await W(g, 500); await chk('데이터연결')
    await member(g); await detail(g,'108-88-3'); await chk('물질상세','.modal')
    await g.check('input[name=reg][value=CHG]'); await W(g,400); await chk('물질상세-변경','.modal'); await g.check('input[name=reg][value=NEW]'); await g.check('input[name=band][value="1"]'); await W(g,300); await g.click('.modal [data-act=add]'); await W(g,900); await chk('담은뒤안내','.modal')
    await g.goto(U+'cart'); await W(g,1200); await chk('카트')
    await g.locator('[data-quote-one]').first.click(); await W(g,1800); await chk('견적서개별','.modal'); await g.locator('.modal footer .btn.ghost').click(); await W(g,300)
    await g.check('#chk-all'); await g.locator('[data-quote=all]').first.click(); await W(g,1800); await chk('견적서통합','.modal'); await g.locator('.modal footer .btn.ghost').click(); await W(g,300)
    await g.locator('#cart a.btn:has-text("신청서")').first.click(); await W(g,1800); await chk('신청서작성')
    await save_app(g); await W(g,1200); await g.click('#pdf'); await W(g,1500); await chk('신청서미리보기','.modal'); await g.locator('.modal footer .btn.ghost').first.click()
    for cas in ('108-88-3','50-00-0'):
        await detail(g,cas); await g.check('input[name=reg][value=CHG]'); await W(g,300); await g.check('input[name=from][value="0"]'); await g.check('input[name=band][value="1"]'); await W(g,300); await g.click('.modal [data-act=add]'); await W(g,900)
        if await g.locator('[data-dup=add]').count(): await g.click('[data-dup=add]'); await W(g,700)
        await g.goto(U+'cart'); await W(g,1200); r=g.locator(f'#cart tbody tr:has-text("{cas}"):has-text("변경등록")'); await r.locator('[data-quote-one]').click(); await W(g,1500); await g.locator('.modal footer .btn.ghost').first.evaluate('e=>e.click()'); await W(g,300)
        await r.locator('a.btn').click(); await W(g,1700); await chk('변경신청작성'+cas); await save_app(g); await W(g,1200); await g.click('#pdf'); await W(g,1500); await chk('변경신청서'+cas,'.modal'); await g.locator('.modal footer .btn.ghost').first.click()
    for nm,u in (('마이페이지','mypage'),('내문의','myinquiries'),('내정보','myinfo')):
        await g.goto(U+u); await W(g,1100); await chk(nm)
    print(f'{w}px: 화면 {n}개, 문제 {bad}건'); await b.close(); return bad


async def main():
    async with async_playwright() as p: bad = await asyncio.gather(*(run(p, w) for w in ((360, 390) if FULL else (390,))))
    if sum(bad): print('문제 화면 사진:', OUT)
    sys.exit(1 if sum(bad) else 0)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    asyncio.run(main())
