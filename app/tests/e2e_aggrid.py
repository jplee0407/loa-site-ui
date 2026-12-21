# AG Grid 무료판 시범 화면(감사로그, 2026-12-21) 자동 테스트 (로컬 데이터 모드)
# 감사로그 1,500건을 브라우저 저장소에 넣고: 페이지 크기·머리글 정렬·칸 필터·엑셀(걸러진 줄)·찾기·기간 조회·AG Grid 모양 파일이 다른 화면에 안 실리는지
import asyncio, sys, io, os, time, openpyxl
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conf import target
U = target()
R = []
def ok(tc, cond, info=''): R.append((tc, bool(cond))); print(('PASS ' if cond else 'FAIL ') + tc, info)
async def W(pg, ms=800): await pg.wait_for_timeout(ms)
ROWS = '#g .ag-row[row-index]'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        await c.add_init_script("try{localStorage.setItem('loa.datamode','local');Object.keys(localStorage).filter(k=>k.startsWith('loa.notice')).forEach(k=>localStorage.setItem(k,new Date().toISOString().slice(0,10)))}catch(e){}")
        pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await W(pg, 600); await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('loadb:')||k.startsWith('loadf:')).forEach(k=>localStorage.removeItem(k)); sessionStorage.clear()")
        await pg.goto(U); await W(pg, 800)
        n_ag = await pg.evaluate("[...document.styleSheets].reduce((n, s) => { try { return n + [...s.cssRules].filter(r => (r.cssText || '').includes('.ag-')).length } catch (e) { return n } }, 0)")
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
        pt = (await pg.inner_text('#g .ag-paging-panel')).replace('\n', ' ')
        ok('TC-AG-01 1,500건 넘는 감사로그: 한 쪽 20줄, 아래에 전체 건수·쪽 이동(한국어)', await pg.locator(ROWS).count() == 20 and f'{total:,}' in pt and '페이지 크기' in pt, [ms, pt])
        n_ag = await pg.evaluate("[...document.styleSheets].reduce((n, s) => { try { return n + [...s.cssRules].filter(r => (r.cssText || '').includes('.ag-')).length } catch (e) { return n } }, 0)")
        ok('TC-AG-02 감사로그를 열면 AG Grid 모양이 실림(사이트 색)', n_ag > 0, n_ag)
        # 페이지 크기 100
        await pg.click('#g .ag-paging-page-size .ag-picker-field-wrapper'); await W(pg, 300); await pg.click('.ag-select-list .ag-list-item:has-text("100")'); await W(pg, 600)
        ok('TC-AG-03 페이지 크기 100 → 한 쪽 100줄', await pg.locator(ROWS).count() == 100 and '1~100' in (await pg.inner_text('#g .ag-paging-panel')).replace(' ', ''), await pg.locator(ROWS).count())
        # 머리글 정렬: 처음 = 일시 최근 순, 누르면 오래된 순
        async def first_dt(): return (await pg.inner_text('#g .ag-row[row-index="0"] [col-id=reg_dt]')).strip()
        d_new = await first_dt(); await pg.click('#g .ag-header-cell[col-id=reg_dt] .ag-header-cell-label'); await W(pg, 500); d_a = await first_dt(); await pg.click('#g .ag-header-cell[col-id=reg_dt] .ag-header-cell-label'); await W(pg, 500); d_b = await first_dt()
        ok('TC-AG-04 머리글(일시) 누르면 오래된 순 ↔ 최근 순(처음 = 최근 순)', d_new > d_a and d_b == d_new, [d_new, d_a, d_b])
        # 칸 필터: 구분 = '로그인 실패'
        await pg.click('#g .ag-header-cell[col-id=action] .ag-header-cell-filter-button'); await W(pg, 400)
        await pg.fill('.ag-filter-body input', '로그인 실패'); await W(pg, 900); await pg.keyboard.press('Escape'); await W(pg, 300)
        acts = await pg.eval_on_selector_all('#g .ag-row[row-index] [col-id=action]', 'e => e.map(x => x.innerText.trim())')
        pt = (await pg.inner_text('#g .ag-paging-panel')).replace('\n', ' ')
        ok('TC-AG-05 칸 필터(구분에 "로그인 실패") → 그 줄만, [칸 필터 지우기] 나타남', acts and all(a == '로그인 실패' for a in acts) and await pg.locator('#g .ag-clear').count() == 1, [len(acts), pt])
        nf = len(acts)
        async with pg.expect_download() as dl: await pg.click('#g button:has-text("엑셀 다운로드")')
        d = await dl.value; wb = openpyxl.load_workbook(io.BytesIO(open(await d.path(), 'rb').read())); ws = wb.active; data = [r for r in ws.iter_rows(min_row=2, values_only=True) if any(r)]
        ok('TC-AG-06 엑셀 = 칸 필터로 걸러진 줄 그대로', len(data) == nf and all(r[3] == '로그인 실패' for r in data), [len(data), nf])
        await pg.click('#g .ag-clear'); await W(pg, 500)
        ok('TC-AG-07 [칸 필터 지우기] → 전체로 돌아감', await pg.locator('#g .ag-clear').count() == 0 and f'{total:,}' in await pg.inner_text('#g .ag-paging-panel'))
        # 찾기·기간 조회
        await pg.fill('#g .gq', '자동시험-777'); await W(pg, 600); n1 = await pg.locator(ROWS).count(); await pg.fill('#g .gq', ''); await W(pg, 400)
        ok('TC-AG-08 표 안에서 찾기 → 1줄', n1 == 1, n1)
        await pg.click('#g .dq button >> text=1개월'); await W(pg, 600); pt = (await pg.inner_text('#g .ag-paging-panel')).replace('\n', ' ')
        await pg.click('#g .dq button >> text=전체'); await W(pg, 600); pt2 = (await pg.inner_text('#g .ag-paging-panel')).replace('\n', ' ')
        ok('TC-AG-09 기간 [1개월] → 400일 전 기록 500건 빠짐, [전체] → 다시 전부', f'{total - 500:,}' in pt and f'{total:,}' in pt2, [pt, pt2])
        await pg.select_option('#f-r', 'FAIL'); await W(pg, 600); rs = await pg.eval_on_selector_all('#g .ag-row[row-index] [col-id=result]', 'e => e.map(x => x.innerText.trim())'); await pg.select_option('#f-r', ''); await W(pg, 300)
        ok('TC-AG-10 위 조건 칸(결과 = 실패)도 함께 동작', rs and all(x == '실패' for x in rs), len(rs))
        # 비교 전환(테스트 버전 전용): 기존 방식 ↔ AG Grid, 고른 방식 기억
        await pg.click('#grid-cmp [data-mode=old]'); await W(pg, 800)
        old_ok = await pg.locator('#g table.grid').count() == 1 and await pg.locator('#g .ag-root').count() == 0 and f'/ {total}' in await pg.inner_text('#g .prange')
        await pg.select_option('#f-r', 'FAIL'); await W(pg, 400); n_old = int((await pg.inner_text('#g .prange')).split('/')[1]); await pg.select_option('#f-r', ''); await W(pg, 300)
        await pg.reload(); await W(pg, 1500); kept = await pg.locator('#g table.grid').count() == 1
        await pg.click('#grid-cmp [data-mode=ag]'); await W(pg, 800)
        ok('TC-AG-11 [기존 방식] ↔ [AG Grid] 전환: 같은 기록·같은 조건 결과, 고른 방식은 새로 열어도 유지', old_ok and n_old == len(rs) and kept and await pg.locator('#g .ag-root').count() == 1, [old_ok, n_old, len(rs), kept])
        ok('화면 오류 없음', not errs, errs[:3])
        await b.close()
    n = sum(1 for _, x in R if x); print(f'결과: {n} / {len(R)} 통과'); sys.exit(0 if n == len(R) else 1)
asyncio.run(main())
