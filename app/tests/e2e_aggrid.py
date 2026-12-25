# 관리자 목록 AG Grid(components/AgList.vue, 2026-12-21) 자동 테스트 (로컬 데이터 모드)
# 감사로그 1,500건을 브라우저 저장소에 넣고: 페이지 크기·머리글 정렬·칸 필터(머리글 아래 입력 줄)·엑셀(걸러진 줄)·찾기·기간 조회
# + 관리자 목록 전체가 AG Grid, 구매자 화면에는 AG Grid 모양이 안 실림, 칸 안 버튼이 잘리지 않음
import asyncio, sys, io, os, time, openpyxl
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target
U = target()
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
ROWS = '#g .ag-row[row-index]'
_DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data')
def SEED(n):  # 저장소의 시험 데이터(data/*.json) — 브라우저 저장소에 아직 없는 표는 이 값을 씀
    import json; return json.load(open(os.path.join(_DATA, n + '.json'), encoding='utf-8'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 600); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")
        await pg.goto(U); await W(pg, 800)
        n_ag = await pg.evaluate("[...document.styleSheets].reduce((n, s) => { try { return n + [...s.cssRules].filter(r => !(r.media && r.media.mediaText === 'print') && (r.cssText || '').includes('.ag-')).length } catch (e) { return n } }, 0)")
        ok('TC-AG-00 구매자 첫 화면에는 AG Grid 모양이 실리지 않음(감사로그를 열 때만)', n_ag == 0, n_ag)
        # 관리자 로그인
        await pg.goto(U + 'admin/login'); await W(pg, 500)
        await pg.fill('#alogin input[autocomplete=username]', 'lead'); await pg.fill('#apw', 'test1234!'); await pg.click('#alogin .btn.primary'); await W(pg, 700)
        code = (await pg.inner_text('.tcode')).strip(); await pg.fill('#acodev', code); await pg.click('#acode .btn.primary'); await W(pg, 1200)
        # 감사로그 1,500건 넣기: 최근 1,000건(1분 간격) + 오래된 500건(400일 전), 30건마다 로그인 실패, 777번은 찾기용 표시
        await pg.evaluate("""() => { const k = 'loadb:tb_audit_log'; const t = JSON.parse(localStorage.getItem(k) || '{"table":"tb_audit_log","next_id":1,"rows":[]}'); const z = x => ('0' + x).slice(-2);
            const f = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; const A = ['LOGIN', 'MENU', 'UPDATE', 'DOWNLOAD', 'MAIL'];
            for (let i = 0; i < 1500; i++) { const d = new Date(Date.now() - (i < 1000 ? i * 60e3 : 400 * 864e5 + i * 60e3)); const fail = i % 30 === 0;
              t.rows.unshift({ log_id: 50000 + i, reg_dt: f(d), actor_type_cd: i % 3 ? 'ADMIN' : 'MEMBER', actor_id: 'user' + (i % 7), action_cd: fail ? 'LOGIN_FAIL' : A[i % 5], target: i === 777 ? '자동시험-777 찾기 대상' : '시험 기록 ' + i, ip_addr: '10.0.0.' + (i % 250), result_cd: fail ? 'FAIL' : 'OK' }); }
            t.next_id = Math.max(t.next_id, 52000); localStorage.setItem(k, JSON.stringify(t)); }""")
        t0 = time.time(); await pg.goto(U + 'admin/audit'); await pg.wait_for_selector(ROWS); ms = int((time.time() - t0) * 1000); await W(pg, 500)
        total = await pg.evaluate("JSON.parse(localStorage.getItem('loadb:tb_audit_log')).rows.length")
        async def prange(): return (await pg.inner_text('#g .prange')).strip()
        pt = await prange()
        ok('TC-AG-01 1,500건 넘는 감사로그: 한 쪽 20줄, 아래 쪽 이동 막대(구매자 화면과 같은 모양)', await pg.locator(ROWS).count() == 20 and pt == f'1 ~ 20 / {total}' and await pg.locator('#g .psize').count() == 1, [ms, pt])
        n_ag = await pg.evaluate("[...document.styleSheets].reduce((n, s) => { try { return n + [...s.cssRules].filter(r => !(r.media && r.media.mediaText === 'print') && (r.cssText || '').includes('.ag-')).length } catch (e) { return n } }, 0)")
        ok('TC-AG-02 감사로그를 열면 AG Grid 모양이 실림(사이트 색)', n_ag > 0, n_ag)
        await pg.select_option('#g .psize', '100'); await W(pg, 600)
        ok('TC-AG-03 페이지 크기 100 → 한 쪽 100줄', await pg.locator(ROWS).count() == 100 and (await prange()).startswith('1 ~ 100 /'), await prange())
        # 머리글 정렬: 누르면 오래된 순, 한 번 더 누르면 최근 순
        async def first_dt(): return (await pg.inner_text('#g .ag-row[row-index="0"] [col-id=c0]')).strip()
        d_new = await first_dt(); await pg.click('#g .ag-header-cell[col-id=c0] .ag-header-cell-label'); await W(pg, 500); d_a = await first_dt(); await pg.click('#g .ag-header-cell[col-id=c0] .ag-header-cell-label'); await W(pg, 500); d_b = await first_dt()
        ok('TC-AG-04 머리글(일시) 누르면 오래된 순 ↔ 최근 순', d_a < d_new and d_b >= d_new, [d_new, d_a, d_b])
        # 머리글 모양(12-23 상무 확인, 시범 v0.57 모양): 머리글마다 정렬 아이콘 + 필터 아이콘(깔때기), 머리글 아래 입력 줄은 없음
        nh = await pg.locator('#g .ag-header-row-column .ag-header-cell').count(); nfb = await pg.locator('#g .ag-header-cell-filter-button').count()
        ok('TC-AG-14 머리글마다 필터 아이콘(깔때기)·정렬 아이콘, 머리글 아래 입력 줄 없음', nh > 0 and nfb == nh and await pg.locator('#g .ag-floating-filter').count() == 0 and await pg.locator('#g .ag-header-cell .ag-sort-indicator-container').count() == nh, [nh, nfb])
        # 칸 필터: '구분' 칸(4번째) 머리글의 필터 아이콘 → '로그인 실패'
        await pg.click('#g .ag-header-cell[col-id=c3] .ag-header-cell-filter-button'); await W(pg, 500)
        await pg.fill('.ag-popup .ag-filter-body input', '로그인 실패'); await W(pg, 900); await pg.keyboard.press('Escape'); await W(pg, 300)
        acts = await pg.eval_on_selector_all('#g .ag-row[row-index] [col-id=c3]', 'e => e.map(x => x.innerText.trim())')
        pt = await prange()
        ok('TC-AG-05 칸 필터(구분 칸에 "로그인 실패") → 그 줄만, 쪽 막대 건수도 줄고 [칸 필터 지우기] 나타남', acts and all(a == '로그인 실패' for a in acts) and pt.endswith(f'/ {len(acts)}') and await pg.locator('#g .ag-clear').count() == 1, [len(acts), pt])
        nf = len(acts)
        async with pg.expect_download() as dl: await pg.click('#g button:has-text("엑셀 다운로드")')
        d = await dl.value; wb = openpyxl.load_workbook(io.BytesIO(open(await d.path(), 'rb').read())); ws = wb.active; data = [r for r in ws.iter_rows(min_row=2, values_only=True) if any(r)]
        ok('TC-AG-06 엑셀 = 칸 필터로 걸러진 줄 그대로', len(data) == nf and all(r[3] == '로그인 실패' for r in data), [len(data), nf])
        await pg.click('#g .ag-clear'); await W(pg, 600)
        ok('TC-AG-07 [칸 필터 지우기] → 전체로 돌아감(필터 아이콘 표시도 꺼짐)', await pg.locator('#g .ag-clear').count() == 0 and (await prange()).endswith(f'/ {total}') and await pg.locator('#g .ag-header-cell-filtered').count() == 0, await prange())
        # 찾기·기간 조회
        await pg.fill('#g .gq', '자동시험-777'); await W(pg, 600); n1 = await pg.locator(ROWS).count(); await pg.fill('#g .gq', ''); await W(pg, 400)
        ok('TC-AG-08 표 안에서 찾기 → 1줄', n1 == 1, n1)
        await pg.click('#g .dq button >> text=1개월'); await W(pg, 600); pt = await prange()
        await pg.click('#g .dq button >> text=전체'); await W(pg, 600); pt2 = await prange()
        ok('TC-AG-09 기간 [1개월] → 400일 전 기록 500건 빠짐, [전체] → 다시 전부', pt.endswith(f'/ {total - 500}') and pt2.endswith(f'/ {total}'), [pt, pt2])
        await pg.select_option('#f-r', 'FAIL'); await W(pg, 600); rs = await pg.eval_on_selector_all('#g .ag-row[row-index] [col-id=c8]', 'e => e.map(x => x.innerText.trim())'); await pg.select_option('#f-r', ''); await W(pg, 300)
        ok('TC-AG-10 위 조건 칸(결과 = 실패)도 함께 동작', rs and all(x == '실패' for x in rs), len(rs))
        # 관리자 목록 전체가 AG Grid (예전 표 없음)
        miss = []
        for path, sel in [('admin/dashboard', '#dash-mine'), ('admin/requests', '#g'), ('admin/quotes', '#g'), ('admin/inquiries', '#g'), ('admin/products', '#g'), ('admin/members', '#g'), ('admin/mails', '#g'), ('admin/sys-mails', '#g'), ('admin/notices', '#g'), ('admin/forms', '#f-fields'), ('admin/fx', '#fx-hist'), ('admin/seller', '#s-hist'), ('admin/admins', '#g'), ('admin/audit', '#g')]:
            await pg.goto(U + path); await W(pg, 1000)
            if path == 'admin/forms':  # 구매자 입력 항목은 접힌 채로 시작 (FR-49, 12-24), 양식을 바꿔도 같음
                shut = await pg.locator('#f-fields').count() == 0; await pg.click('#fregs button >> nth=1'); await W(pg, 600); shut = shut and await pg.locator('#f-fields').count() == 0; await pg.click('#f-fields-tg'); await W(pg, 700); ok('TC-AG-16 양식 관리: 구매자 입력 항목은 [펼치기]를 눌러야 보임', shut)
            if await pg.locator(sel + ' .ag-root').count() != 1 or await pg.locator(sel + ' table.grid').count(): miss.append(path)
        ok('TC-AG-11 관리자 목록 14개 화면 모두 AG Grid', not miss, miss)
        # 칸 안 버튼이 잘리지 않음: 관리자 계정(잠긴 park 줄은 버튼 3개), 회원 목록 사업자등록증(보기·내려받기)
        await pg.goto(U + 'admin/admins'); await W(pg, 1500)
        cut = await pg.eval_on_selector_all('#g .ag-cell', 'e => e.filter(c => c.scrollWidth > c.clientWidth + 1).map(c => c.getAttribute("col-id") + ":" + c.innerText.trim())')
        nb = await pg.locator('#g .ag-row:has-text("park") button').count()
        ok('TC-AG-12 관리자 계정: 칸 글자·버튼이 칸 밖으로 넘치지 않음, 잠긴 줄 버튼 3개(수정·잠금 해제·삭제)', not cut and nb == 3, [cut, nb])
        await pg.goto(U + 'admin/members'); await W(pg, 1500)
        bt = await pg.eval_on_selector_all('#g .ag-row >> nth=0 >> [col-id=c7] button', 'e => e.map(x => x.innerText.trim())') if await pg.locator('#g .ag-row').count() else []
        ok('TC-AG-13 회원 목록: 한 칸에 버튼이 둘이면 둘 다 보임(보기·내려받기)', bt == ['보기', '내려받기'], bt)
        # 긴 견적(물질 여러 개 → CAS·물질명·톤수 글자가 긺)이 있어도 금액·견적번호 칸이 화면 밖으로 밀리지 않음 (12-23 상무 발견)
        await pg.evaluate("""([P, M, Q0, QI0]) => { const g = k => JSON.parse(localStorage.getItem('loadb:' + k) || 'null');
            const Q = g('tb_quote') || Q0, QI = g('tb_quote_item') || QI0;
            for (let n = 0; n < 3; n++) { const id = 990000 + n; Q.rows.push({ quote_id: id, quote_no: 'Q-LONG-' + n, member_id: M.rows[0].member_id, total_krw: 93150000, alpha_yn: 'Y', issue_dt: '2026-12-23T10:0' + n + ':00', kind_cd: 'QUOTE' });
              P.rows.concat(P.rows).forEach((p, i) => QI.rows.push({ quote_item_id: id * 100 + i, quote_id: id, product_id: p.product_id, band_no: 1 + (i % 4) })); }
            localStorage.setItem('loadb:tb_quote', JSON.stringify(Q)); localStorage.setItem('loadb:tb_quote_item', JSON.stringify(QI)); }""", [SEED('tb_product'), SEED('tb_member'), SEED('tb_quote'), SEED('tb_quote_item')])
        await pg.goto(U + 'admin/quotes'); await W(pg, 2000)
        fit = await pg.evaluate("""() => { const r = document.querySelector('#g .ag-root').getBoundingClientRect(); const hs = [...document.querySelectorAll('#g .ag-header-row-column .ag-header-cell')];
            return { out: hs.filter(h => h.getBoundingClientRect().right > r.right + 1).map(h => h.innerText.trim()), n: hs.length, long: document.querySelectorAll('#g .ag-row .nm1[title*="~"]').length } }""")
        ok('TC-AG-15 긴 견적이 있어도 견적발급 이력 8개 칸이 모두 표 안에 보임(긴 칸은 … + 마우스 올리면 전체)', fit['n'] == 8 and not fit['out'] and fit['long'] > 0, fit)
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
