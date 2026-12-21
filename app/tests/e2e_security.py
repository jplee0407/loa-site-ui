# 보안 화면 자동 테스트 (로컬 데이터 모드): 회원 잠금·해제, 암호화 저장, 비밀번호 형식, 메일 기록 가림, 자동 로그아웃, 권한
import asyncio, json, re, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target
U = target()  # 대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173 (conf.py)
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
async def raw(pg, table): return json.loads(await pg.evaluate("k => localStorage.getItem(k)", 'loadb:' + table) or 'null')
async def mlogin(pg, uid, pw):
    await pg.goto(U + 'login'); await W(pg, 400); await pg.fill('#uid', uid); await pg.fill('#pw', pw); await pg.click('#login-form .btn.primary'); await W(pg, 1500)
    return (await pg.inner_text('#login-msg')).strip() if await pg.query_selector('#login-msg') else ''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900})
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 500); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")
        # 1) 회원 잠금: 5번 틀리면 잠김
        m = ''
        for i in range(4): m = await mlogin(pg, 'hong01', 'wrong-pass1!')
        ok('TC-S-01 틀린 횟수 안내', '4/5' in m, m)
        m = await mlogin(pg, 'hong01', 'wrong-pass1!'); ok('TC-S-02 5번 틀리면 잠금', '잠겼습니다' in m, m)
        m = await mlogin(pg, 'hong01', 'test1234!'); ok('TC-S-03 잠긴 뒤에는 맞는 비밀번호도 거부', '잠겼습니다' in m, m)
        mem = (await raw(pg, 'tb_member'))['rows'][0]; ok('TC-S-04 잠금 상태 저장(LOCKED, 실패 5회)', mem['status_cd'] == 'LOCKED' and mem['fail_cnt'] == 5, (mem['status_cd'], mem['fail_cnt']))
        # 2) 비밀번호 찾기(임시 비밀번호)로 잠금 해제
        await pg.goto(U + 'find'); await W(pg, 400); await pg.click('.tabs button >> nth=1'); await pg.fill('#fp-id', 'hong01'); await pg.fill('#fp-email', 'HONG@example.com '); await pg.click('#t-pw .btn'); await W(pg, 1500)
        temp = (await pg.inner_text('.tcode')).strip() if await pg.query_selector('.tcode') else ''
        temp = temp.split()[-1] if temp else ''
        ok('TC-S-05 임시 비밀번호(영문·숫자·특수문자 12자, 이메일 대소문자 무관)', re.fullmatch(r'(?=.*[A-Za-z])(?=.*\d)(?=.*[!@#$%^*])[A-Za-z0-9!@#$%^*]{12}', temp) is not None, temp)
        await pg.keyboard.press('Escape'); m = await mlogin(pg, 'hong01', temp); ok('TC-S-06 임시 비밀번호로 로그인 → 잠금 해제', not m and '/login' not in pg.url, m)
        # 3) 저장소에는 암호문만
        mem = (await raw(pg, 'tb_member'))['rows'][0]
        ok('TC-S-07 회원 이름·이메일·휴대폰 암호화 저장', all(str(mem[k]).startswith('enc:v1:') for k in ('member_nm', 'email', 'phone_no')) and len(mem['email_bidx']) == 64)
        ok('TC-S-08 비밀번호 단방향(PBKDF2 60만 회)', mem['pwd_hash'].startswith('pbkdf2_sha256$600000$'), mem['pwd_hash'][:30])
        mails = (await raw(pg, 'tb_mail_log'))['rows']
        ok('TC-S-09 메일 기록 받는 주소·본문 암호화', mails and all(m['to_addr'].startswith('enc:v1:') and m['body'].startswith('enc:v1:') for m in mails))
        st = json.dumps(await raw(pg, 'tb_member'), ensure_ascii=False) + json.dumps(mails, ensure_ascii=False)
        ok('TC-S-10 저장소 어디에도 이메일·임시 비밀번호 평문 없음', 'hong@example.com' not in st and temp not in st)
        # 4) 회원 화면: 내 정보는 원래 값으로 보임 (복호화)
        await pg.goto(U + 'myinfo'); await W(pg, 1200); v = await pg.evaluate("() => [...document.querySelectorAll('input')].map(i => i.value).join('|')")
        ok('TC-S-11 내 정보 화면은 원래 값(복호화)', 'hong@example.com' in v and '홍길동' in v, v[:80])
        # 5) 자동 로그아웃 (30분)
        await pg.evaluate("() => { const s = JSON.parse(sessionStorage.getItem('loa.session')); s.last = Date.now() - 31 * 60000; sessionStorage.setItem('loa.session', JSON.stringify(s)); }")
        await W(pg, 16500); ok('TC-S-12 30분 미사용 → 자동 로그아웃·로그인 화면', '/login' in pg.url and '자동으로 로그아웃' in await pg.inner_text('body'), pg.url)
        await pg.goto(U + 'mypage'); await W(pg, 800); ok('TC-S-13 로그아웃 뒤 회원 화면 차단', '/login' in pg.url)
        # 6) 관리자 메일 기록 화면: 인증코드·임시 비밀번호는 ****** 로 가림
        await pg.goto(U + 'admin/login'); await W(pg, 500); await pg.fill('#alogin input[autocomplete=username]', 'lead'); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 1500)
        code = (await pg.inner_text('.tcode')).strip() if await pg.query_selector('.tcode') else ''
        code = re.sub(r'\D', '', code); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1500)
        await pg.goto(U + 'admin/sys-mails'); await W(pg, 1500); t = await pg.inner_text('#g')  # 임시 비밀번호는 시스템 메일 화면 (12-21)
        await pg.click('#g tbody tr:has-text("임시 비밀번호") >> nth=0 >> button.link'); await W(pg, 500); body = await pg.inner_text('.modal')
        ok('TC-S-14 메일 기록: 받는 주소는 원래 값, 임시 비밀번호는 ****** 로 가림', 'hong@example.com' in t and '******' in body and temp not in body, body[:80])
        adm = (await raw(pg, 'tb_admin'))['rows']; lead = [a for a in adm if a['login_id'] == 'lead'][0]
        ok('TC-S-15 관리자 이메일·전화 암호화, 비밀번호 PBKDF2', lead['email'].startswith('enc:v1:') and lead['pwd_hash'].startswith('pbkdf2_sha256$'))
        ok('페이지 오류 없음', not errs, errs[:3]); await b.close()
    bad = [t for t, s in R if not s]; print('결과:', len(R) - len(bad), '/', len(R), '통과'); sys.exit(1 if bad else 0)
asyncio.run(main())
