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
import os, sys

DEFAULT_URL = 'http://localhost:4173/loa-site-ui/app/'


def target():
    u = next((a for a in sys.argv[1:] if a.startswith('http')), None) or os.environ.get('APP_URL') or DEFAULT_URL
    return u if u.endswith('/') else u + '/'


# 관리자 목록(AG Grid, 2026-12-21) 읽기: 줄 = '.ag-row', 칸 = '.ag-cell'(칸 id c0, c1 …), 머리글 = '.ag-header-row-column .ag-header-cell'
# 줄 글자는 예전 표(<tr>)의 innerText 처럼 칸을 탭으로 이어서 돌려줌 → row.split('\t')[n] 이 n번째 칸
ROW_JS = "x => [...x.querySelectorAll('.ag-cell')].map(c => c.innerText.trim()).join('\\t')"
ROWS_JS = "e => e.map(" + ROW_JS + ")"
HEADS_JS = "e => e.map(x => x.innerText.trim())"


# 신청서 저장: 견적서와 조건이 다르면 견적서를 다시 받은 뒤(FR-24, 12-24) 저장
async def save_app(pg):
    await pg.wait_for_timeout(200)
    if await pg.locator('#requote').count():
        await pg.click('#requote'); await pg.wait_for_selector('.modal .qdoc'); await pg.locator('.modal footer .btn.ghost').click(); await pg.wait_for_timeout(200)
    await pg.click('#save'); await pg.wait_for_timeout(250)


# 신청서 PDF 받기: [신청서 다운로드] → 내용 확인 창 → [PDF 다운로드] (FR-24, 12-25)
async def pdf_down(pg):
    await pg.click('#pdf'); await pg.click('#pdf-ok')
