# 견적서 통일 양식(임시 확정) 엑셀 만들기 — 견적서_통일샘플.html 과 같은 모양
# 실행:  python quotesample/make_quote_xlsx.py   →  quotesample/견적서_통일샘플.xlsx
# 시트: [기본정보] 입력값(공급자·구매자·견적 조건·환율)  [물질별 견적서]  [통합 견적서]
# 금액은 모두 더미(예시) 값. 로고·직인은 목업의 site/full/assets/wm-data.js 이미지를 씀.
import base64, io, json, os
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.properties import PageSetupProperties

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "견적서_통일샘플.xlsx")

FONT = "맑은 고딕"
NAVY, GRAY, LINE, HEAD, TOT, BLUE = "1E3A8A", "475569", "94A3B8", "E8F0FB", "DBE7FB", "1D4ED8"


def f(size=10, bold=False, color="111827", italic=False):
    return Font(name=FONT, size=size, bold=bold, color=color, italic=italic)


thin, med = Side(style="thin", color=LINE), Side(style="medium", color="111827")
navy = Side(style="medium", color=NAVY)
light = Side(style="thin", color="CBD5E1")
dash = Side(style="dashed", color="CBD5E1")
L = Alignment(horizontal="left", vertical="center", wrap_text=True)
R = Alignment(horizontal="right", vertical="center", wrap_text=True)
C = Alignment(horizontal="center", vertical="center", wrap_text=True)
DIST = Alignment(horizontal="distributed", vertical="center")  # 항목 이름 균등 배분(양쪽 맞춤)
NUM = '#,##0'


def img(key, height_px):
    s = open(os.path.join(ROOT, "site/full/assets/wm-data.js"), encoding="utf-8").read()
    d = json.loads(s[s.index("{"): s.rindex("}") + 1])
    raw = base64.b64decode(d[key].split(",", 1)[1])
    im = XLImage(io.BytesIO(raw))
    ratio = height_px / im.height
    im.width, im.height = int(im.width * ratio), int(height_px)
    return im


def put(ws, ref, value, font=None, align=None, fmt=None, fill=None):
    c = ws[ref]
    c.value = value
    if font: c.font = font
    if align: c.alignment = align
    if fmt: c.number_format = fmt
    if fill: c.fill = PatternFill("solid", fgColor=fill)
    return c


def merge(ws, rng, value=None, font=None, align=None, fmt=None, fill=None):
    ws.merge_cells(rng)
    return put(ws, rng.split(":")[0], value, font, align, fmt, fill)


def border_row(ws, row, c1, c2, bottom=None, top=None):
    for col in range(c1, c2 + 1):
        cell = ws.cell(row=row, column=col)
        b = cell.border
        cell.border = Border(left=b.left, right=b.right, top=top or b.top, bottom=bottom or b.bottom)


def box(ws, r1, r2, c1, c2, side):
    for r in range(r1, r2 + 1):
        for c in range(c1, c2 + 1):
            cell = ws.cell(row=r, column=c)
            b = cell.border
            cell.border = Border(left=side if c == c1 else b.left, right=side if c == c2 else b.right,
                                 top=side if r == r1 else b.top, bottom=side if r == r2 else b.bottom)


def grid(ws, r1, r2, c1, c2):
    for r in range(r1, r2 + 1):
        for c in range(c1, c2 + 1):
            ws.cell(row=r, column=c).border = Border(left=thin, right=thin, top=thin, bottom=thin)
    box(ws, r1, r2, c1, c2, med)


# ── [기본정보] : 여기만 고치면 두 견적서가 같이 바뀜 ──────────────────────────
wb = Workbook()
info = wb.active
info.title = "기본정보"
info.column_dimensions["A"].width = 24
info.column_dimensions["B"].width = 62
INFO = [
    ("■ 공급자(판매자) — 관리자 [판매자 정보]", None),
    ("회사명", "주식회사 티오이십일"), ("홈페이지", "www.to21.co.kr"), ("사업자번호", "119-81-34254"), ("대표자", "박현수"),
    ("주소1", "(06631) 서울특별시 서초구 서초대로 350, 2층"), ("주소2", "(서초동, 동아빌라트 2타운)"), ("대표 전화", "02-6005-1200"),
    ("대표 이메일(K-REACH)", "kreach@to21.co.kr"),
    ("■ 견적 담당자 — 상품별 지정", None),
    ("담당자 이름·직책", "최팀장 팀장"), ("담당자 전화", "02-0000-1000"), ("담당자 이메일", "lead@example.com"),
    ("■ 공급받는자(구매자) — 회원 정보", None),
    ("회사명", "티오화학주식회사"), ("홈페이지", "www.example.com"), ("사업자번호", "123-45-67890"), ("대표자", "김대표"),
    ("주소1", "(00000) 서울특별시 ○○구 ○○로 123"), ("주소2", "(○○동, ○○빌딩 5층)"), ("대표 전화", "02-000-0000"),
    ("담당자 이름·직책", "홍길동 과장"), ("담당자 휴대폰", "010-0000-0000"), ("담당자 이메일", "user@example.com"),
    ("기업 구분", "중소기업(중기업)"), ("전자수입인지(물질 1개당, 원)", 100000),
    ("■ 견적 조건 — 관리자 [견적서 양식 관리]", None),
    ("용역기간", "계약일부터 등록 통지일까지"), ("대금지불조건", "관련 규정에 준함"), ("견적유효기간", "1 개월"),
    ("견적일자", "2026년 12월 19일"), ("발급일시", "2026-12-19 14:30"),
    ("물질별 견적번호", "Q-20261219-001"), ("통합 견적번호", "Q-20261219-002"),
    ("■ 환율 — 한국수출입은행 매매기준율 (테스트 고정값)", None),
    ("고시일", "2026-12-19"), ("USD (원)", 1350), ("EUR (원)", 1450),
    ("■ 안내", None),
    ("금액", "모든 금액은 더미(예시) 값입니다. 실제 가격이 아닙니다."),
    ("사용 방법", "이 시트의 값과 각 견적서 시트 오른쪽(인쇄 범위 밖) 회색 '입력' 칸만 고치면 됩니다. 나머지는 수식입니다."),
]
for i, (k, v) in enumerate(INFO, start=1):
    if v is None:
        put(info, f"A{i}", k, f(10.5, True, NAVY))
        continue
    put(info, f"A{i}", k, f(10, False, GRAY), L)
    put(info, f"B{i}", v, f(10), L, NUM if isinstance(v, (int, float)) else None, "F8FAFC")


# (구역 제목, 항목 이름) → 기본정보 셀 주소
REF2 = {}
cur = ""
for i, (k, v) in enumerate(INFO, start=1):
    if v is None:
        cur = k
        continue
    REF2[(cur, k)] = f"기본정보!$B${i}"
X = lambda k: REF2[(INFO[34][0], k)]
STAMP = REF2[(INFO[13][0], "전자수입인지(물질 1개당, 원)")]
SIZE = REF2[(INFO[13][0], "기업 구분")]

# ── 견적서 공통 틀 ─────────────────────────────────────────────────────────
WIDTHS = {"A": 11.5, "B": 11, "C": 9.5, "D": 9.5, "E": 3, "F": 11.5, "G": 10, "H": 9, "I": 9, "J": 11}


def setup(ws):
    for col, w in WIDTHS.items():
        ws.column_dimensions[col].width = w
    ws.sheet_view.showGridLines = False
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = "portrait"
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 1
    ws.page_margins.left = ws.page_margins.right = 0.5
    ws.page_margins.top, ws.page_margins.bottom = 0.45, 0.45
    ws.print_options.horizontalCentered = True


def head(ws, no_key):
    """견적번호 · 로고/제목 · 공급받는자/공급자 · 견적 조건 (1~16행)"""
    merge(ws, "F1:J1", '="견적번호 : "&' + REF2[(INFO[26][0], no_key)], f(9.5, True), R)
    ws.add_image(img("qlogo", 30), "A2")
    merge(ws, "G2:J3", "견  적  서", f(26, True), R)
    ws.row_dimensions[2].height = 22
    ws.row_dimensions[3].height = 22
    merge(ws, "A4:E4", "“사람을 먼저 생각하고, 기술에 도전하는 기업”", f(9, True, "1F2937"), L)
    border_row(ws, 4, 1, 10, bottom=Side(style="thick", color=NAVY))
    # 제목
    ws.row_dimensions[5].height = 6
    merge(ws, "A6:D6", "공급받는자  (구매자)", f(13, True, NAVY), L)
    merge(ws, "F6:J6", "공급자  (판매자)", f(13, True, NAVY), L)
    border_row(ws, 6, 1, 4, bottom=navy)
    border_row(ws, 6, 6, 10, bottom=navy)
    # 회사 | 홈페이지 / 담당자 | 전화 | 이메일
    merge(ws, "A7:D7", "=" + REF2[(INFO[13][0], "회사명")][0:] + '&"  |  "&' + REF2[(INFO[13][0], "홈페이지")], f(10.5, True), L)
    merge(ws, "F7:J7", "=" + REF2[(INFO[0][0], "회사명")] + '&"  |  "&' + REF2[(INFO[0][0], "홈페이지")], f(10.5, True), L)
    merge(ws, "A8:D8", "=" + REF2[(INFO[13][0], "담당자 이름·직책")] + '&"  |  "&' + REF2[(INFO[13][0], "담당자 휴대폰")] + '&"  |  "&' + REF2[(INFO[13][0], "담당자 이메일")], f(10), L)
    merge(ws, "F8:J8", "=" + REF2[(INFO[9][0], "담당자 이름·직책")] + '&"  |  "&' + REF2[(INFO[9][0], "담당자 전화")] + '&"  |  "&' + REF2[(INFO[9][0], "담당자 이메일")], f(10), L)
    border_row(ws, 8, 1, 4, bottom=light)
    border_row(ws, 8, 6, 10, bottom=light)
    # 사업자번호 · 대표자 · 주소(2줄) · 전화번호
    rows = [("사업자번호", "사업자번호"), ("대표자", "대표자"), ("주소", "주소1"), ("", "주소2"), ("전화번호", "대표 전화")]
    for n, (lab, key) in enumerate(rows):
        r = 9 + n
        put(ws, f"A{r}", lab, f(9.5, False, GRAY), DIST)
        merge(ws, f"B{r}:D{r}", "=" + REF2[(INFO[13][0], key)], f(9.5), L)
        put(ws, f"F{r}", lab, f(9.5, False, GRAY), DIST)
        val = "=" + REF2[(INFO[0][0], key)] + ('&"   (인)"' if key == "대표자" else "")
        merge(ws, f"G{r}:J{r}", val, f(9.5), L)
    ws.add_image(img("seal", 44), "H9")  # 직인: 대표자 (인) 위에 (위아래 글자에 조금 걸침)
    border_row(ws, 13, 1, 10, bottom=thin)
    # 견적 조건
    cond = [(14, "용역기간", "용역기간", "견적일자", "견적일자"), (15, "납품장소", None, "견적유효기간", "견적유효기간"), (16, "대금지불조건", "대금지불조건", "", None)]
    for r, l1, k1, l2, k2 in cond:
        put(ws, f"A{r}", l1, f(9.5, True), DIST)
        merge(ws, f"B{r}:D{r}", ("=" + REF2[(INFO[13][0], "회사명")]) if k1 is None else ("=" + REF2[(INFO[26][0], k1)]), f(9.5), L)
        if l2:
            put(ws, f"F{r}", l2, f(9.5, True), DIST)
            merge(ws, f"G{r}:J{r}", "=" + REF2[(INFO[26][0], k2)], f(9.5), L)
    border_row(ws, 16, 1, 10, bottom=thin)
    for r in range(6, 17):
        ws.row_dimensions[r].height = 17 if r not in (6,) else 22


def notes_and_foot(ws, r, lines, fx_formula, no_key, end_row):
    """[비고] 상자(바닥글 위까지) · 바닥글 · 문구"""
    top = r
    merge(ws, f"A{r}:J{r}", "[비고]", f(10.5, True), L)
    r += 1
    for t in lines:
        merge(ws, f"A{r}:J{r}", t, f(9.5, False, "1F2937"), L)
        ws.row_dimensions[r].height = 16
        r += 1
    # 환율 문구: 외화 항목이 있을 때만 (수식)
    merge(ws, f"A{r}:J{r}", fx_formula, f(9.5, False, "1F2937"), L)
    border_row(ws, r, 1, 10, top=dash)
    r = max(r + 1, end_row)
    box(ws, top, r - 1, 1, 10, thin)
    # 바닥글
    r += 1
    merge(ws, f"A{r}:H{r}", '="본 견적서는 LOAHUB 참조권 구매사이트에서 발급한 문서입니다."', f(9.5), L)
    merge(ws, f"A{r+1}:H{r+1}", '="견적번호 "&' + REF2[(INFO[26][0], no_key)] + '&"  ·  발급일시 "&' + REF2[(INFO[26][0], "발급일시")], f(9.5), L)
    merge(ws, f"A{r+2}:H{r+2}", '="문의 "&' + REF2[(INFO[0][0], "대표 이메일(K-REACH)")] + '&" (K-REACH 대표 메일)"', f(9.5), L)
    ws.add_image(img("qlogo", 28), f"I{r+1}")
    for k in range(3):
        ws.row_dimensions[r + k].height = 17
    box(ws, r, r + 2, 1, 10, Side(style="thin", color="111827"))
    merge(ws, f"A{r+3}:J{r+3}", "Chemical Management Expert Group, TO21", f(9, True, "1F2937"), L)
    r += 1
    ws.print_area = f"A1:J{r+2}"


FXNOTE = lambda cond: ('=IF(' + cond + ',"※ 환율: 한국수출입은행 매매기준율(영업일 11시 고시, 이전·휴일은 직전 영업일) · "&'
                      + X("고시일") + '&" USD "&TEXT(' + X("USD (원)") + ',"#,##0")&"원, EUR "&TEXT(' + X("EUR (원)") + ',"#,##0")&"원","")')
RATE = lambda cur_cell: f'IF({cur_cell}="USD",{X("USD (원)")},IF({cur_cell}="EUR",{X("EUR (원)")},1))'
SYMF = lambda cur_cell: f'IF({cur_cell}="USD","$ ",IF({cur_cell}="EUR","€ ",""))'
INPUT_FILL = "E5E7EB"

# ── [물질별 견적서] ────────────────────────────────────────────────────────
ws = wb.create_sheet("물질별 견적서")
setup(ws)
head(ws, "물질별 견적번호")
# 입력 칸 안내 (인쇄 범위 밖 L~O열)
for col, w in {"L": 10, "M": 12, "N": 10, "O": 14}.items():
    ws.column_dimensions[col].width = w
put(ws, "L19", "입력: 통화", f(9, True), C, fill=INPUT_FILL)
put(ws, "M19", "입력: 단가", f(9, True), C, fill=INPUT_FILL)
put(ws, "N19", "환율(자동)", f(9, True), C)
put(ws, "O19", "금액(원, 자동)", f(9, True), C)
merge(ws, "A18:F18", None)
merge(ws, "I18:J18", "(단위: 원)", f(9, True, "334155"), R)
# 표 머리
ws.row_dimensions[19].height = 20
merge(ws, "A19:E19", "구분", f(10, True), C, fill=HEAD)
merge(ws, "F19:G19", "단가", f(10, True), C, fill=HEAD)
put(ws, "H19", "건수(종)", f(10, True), C, fill=HEAD)
merge(ws, "I19:J19", "금액(원)", f(10, True), C, fill=HEAD)
ITEMS = [
    ("g", "1. 협의체 참조권 구매 (CAS No. 108-88-3)"),
    ("협의체 운영비용", "KRW", 5000000), ("시험자료 참조권 (10~100톤)", "EUR", 1000),
    ("위해성에 관한 자료 - 유해성 파트(공통)", "KRW", 1000000), ("컨설팅 기관의 참조권 행정비용", "KRW", 1000000),
    ("g", "2. 물질 등록 컨설팅"),
    ("개별등록서류 작성 대행", "KRW", 1000000), ("위해성에 관한 자료 - 노출 시나리오 작성", "KRW", "α"),
    ("g", "3. 전자수입인지(행정수수료)"),
    ("stamp",),
]
r = 20
first = r
for it in ITEMS:
    ws.row_dimensions[r].height = 19
    if it[0] == "g":
        merge(ws, f"A{r}:J{r}", it[1], f(10, True), L, fill="F8FAFC")
    else:
        if it[0] == "stamp":
            name, cur_, val = '="  • 전자수입인지 · "&' + SIZE, "KRW", "=" + STAMP
        else:
            name, cur_, val = "  • " + it[0], it[1], it[2]
        merge(ws, f"A{r}:E{r}", name, f(10), L)
        put(ws, f"L{r}", cur_, f(9.5), C, fill=INPUT_FILL)
        put(ws, f"M{r}", val, f(9.5), R, NUM, fill=INPUT_FILL)
        put(ws, f"N{r}", f"={RATE(f'L{r}')}", f(9.5), R, NUM)
        put(ws, f"O{r}", f'=IF(ISNUMBER(M{r}),M{r}*N{r},0)', f(9.5), R, NUM)
        # 단가: 원래 통화로, 외화면 아래 줄에 × 환율
        merge(ws, f"F{r}:G{r}", f'=IF(ISNUMBER(M{r}),{SYMF(f"L{r}")}&TEXT(M{r},"#,##0")&IF(L{r}="KRW","",CHAR(10)&"× "&TEXT(N{r},"#,##0")&"원"),"α")', f(10), R)
        put(ws, f"H{r}", 1, f(10), C)
        merge(ws, f"I{r}:J{r}", f'=IF(ISNUMBER(M{r}),O{r},"별도 협의(α)")', f(10, True), R, NUM)
        if it[0] != "stamp" and it[1] == "EUR":
            ws.row_dimensions[r].height = 28
    r += 1
last = r - 1
merge(ws, f"A{r}:H{r}", "총   계 (VAT 별도)", f(11, True), C, fill=TOT)
merge(ws, f"I{r}:J{r}", f'=TEXT(SUM(O{first}:O{last}),"#,##0")&IF(COUNTIF(M{first}:M{last},"α")>0," + α","")', f(11, True), R, fill=TOT)
ws.row_dimensions[r].height = 22
grid(ws, 19, r, 1, 10)
put(ws, "A18", f'="견적금액 :  "&I{r}&" 원 (VAT 별도)"', f(12, True, BLUE), L)
ws.row_dimensions[18].height = 24
notes_and_foot(ws, r + 2, [
    '="※ 전자수입인지(행정수수료): 기업 구분 ["&' + SIZE + '&"] 기준 물질 1개당 "&TEXT(' + STAMP + ',"#,##0")&"원 (합계에 포함)"',
    "※ 부가세는 별도입니다. 전자수입인지(행정수수료)는 부가세 대상이 아닙니다.",
    "※ 본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.",
    "※ 시험자료 참조권은 유로(EUR)로 정해진 금액임.",
    "※ 노출 시나리오 작성(α): 등록하려는 용도 수에 따라 별도 협의(예시 문구).",
], FXNOTE(f'COUNTIFS(L{first}:L{last},"<>KRW",L{first}:L{last},"<>")>0'), "물질별 견적번호", 52)

# ── [통합 견적서] ──────────────────────────────────────────────────────────
ws = wb.create_sheet("통합 견적서")
setup(ws)
head(ws, "통합 견적번호")
for col, w in {"L": 16, "M": 12, "N": 10, "O": 10, "P": 12, "Q": 10}.items():
    ws.column_dimensions[col].width = w
for col, t, fill in (("L", "입력: 참조권 원화 항목 합", INPUT_FILL), ("M", "입력: 외화 금액", INPUT_FILL), ("N", "입력: 통화", INPUT_FILL),
                     ("O", "환율(자동)", None), ("P", "참조권(원, 자동)", None), ("Q", "입력: 노출 α", INPUT_FILL)):
    put(ws, f"{col}19", t, f(9, True), C, fill=fill)
merge(ws, "A18:F18", None)
merge(ws, "I18:J18", "(단위: 원)", f(9, True, "334155"), R)
ws.row_dimensions[19].height = 18
ws.row_dimensions[20].height = 26
for rng, t in (("A19:A20", "CAS No."), ("B19:B20", "물질명"), ("C19:C20", "등록톤수"), ("D19:E20", "참조권\n구매비용"),
               ("F19:F20", "수수료\n(정부수입인지)"), ("G19:H19", "컨설팅비용"), ("I19:J20", "금  액")):
    merge(ws, rng, t, f(9.5, True), C, fill=HEAD)
put(ws, "G20", "개별서류\n작성대행", f(9, True), C, fill=HEAD)
put(ws, "H20", "노출\n시나리오", f(9, True), C, fill=HEAD)
MATS = [  # CAS, 물질명, 톤수, 참조권 원화 합, 외화 금액, 통화, 개별서류, 노출α
    ("7440-02-0", "Nickel", "10~100톤", 8000000, 0, "KRW", 1000000, "α"),
    ("108-88-3", "Toluene", "1~10톤", 6000000, 1000, "EUR", 0, ""),
    ("50-00-0", "Formaldehyde", "1~10톤", 6000000, 1000, "USD", 1000000, ""),
]
r = 21
first = r
for cas, nm, band, krwv, fxv, cur_, doc, exp in MATS:
    ws.row_dimensions[r].height = 36
    put(ws, f"A{r}", cas, f(9.5), C)
    put(ws, f"B{r}", nm, f(9.5), L)
    put(ws, f"C{r}", band, f(9.5), C)
    put(ws, f"L{r}", krwv, f(9.5), R, NUM, INPUT_FILL)
    put(ws, f"M{r}", fxv, f(9.5), R, NUM, INPUT_FILL)
    put(ws, f"N{r}", cur_, f(9.5), C, fill=INPUT_FILL)
    put(ws, f"O{r}", f"={RATE(f'N{r}')}", f(9.5), R, NUM)
    put(ws, f"P{r}", f'=L{r}+IF(N{r}="KRW",0,M{r}*O{r})', f(9.5), R, NUM)
    put(ws, f"Q{r}", exp, f(9.5), C, fill=INPUT_FILL)
    merge(ws, f"D{r}:E{r}", f'=TEXT(P{r},"#,##0")&IF(N{r}="KRW","",CHAR(10)&{SYMF(f"N{r}")}&TEXT(M{r},"#,##0")&"×"&TEXT(O{r},"#,##0"))', f(9), R)
    put(ws, f"F{r}", "=" + STAMP, f(9.5), R, NUM)
    put(ws, f"G{r}", doc if doc else "-", f(9.5), R, NUM)
    put(ws, f"H{r}", f'=IF(Q{r}="α","α","-")', f(9.5), R)
    merge(ws, f"I{r}:J{r}", f'=TEXT(P{r}+F{r}+IF(ISNUMBER(G{r}),G{r},0),"#,##0")&IF(Q{r}="α"," + α","")', f(9.5, True), R)
    r += 1
last = r - 1
tot = f'"₩ "&TEXT(SUMPRODUCT(P{first}:P{last})+SUMPRODUCT(F{first}:F{last})+SUM(G{first}:G{last}),"#,##0")&IF(COUNTIF(Q{first}:Q{last},"α")>0," + α","")'
merge(ws, f"A{r}:H{r}", "총   계 (VAT 별도)", f(11, True), C, fill=TOT)
merge(ws, f"I{r}:J{r}", "=" + tot, f(11, True), R, fill=TOT)
ws.row_dimensions[r].height = 22
grid(ws, 19, r, 1, 10)
put(ws, "A18", f'="견적금액 :  "&SUBSTITUTE(I{r},"₩ ","")&" 원 (VAT 별도)"', f(12, True, BLUE), L)
ws.row_dimensions[18].height = 24
merge(ws, f"A{r+1}:J{r+1}", "참조권 구매비용 = 협의체 운영비용 + 시험자료 참조권 + 위해성 자료(유해성 파트, 10톤 이상) + 컨설팅 기관의 참조권 행정비용", f(8.5, False, GRAY), L)
notes_and_foot(ws, r + 3, [
    '="※ 전자수입인지(행정수수료): 기업 구분 ["&' + SIZE + '&"] 기준 물질 1개당 "&TEXT(' + STAMP + ',"#,##0")&"원 (합계에 포함)"',
    "※ 부가세는 별도입니다. 전자수입인지(행정수수료)는 부가세 대상이 아닙니다.",
    "※ 본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.",
    "Nickel (CAS No. 7440-02-0)  ※ 노출 시나리오 작성(α): 등록하려는 용도 수에 따라 별도 협의(예시 문구).",
    "Toluene (CAS No. 108-88-3)  ※ 시험자료 참조권은 유로(EUR)로 정해진 금액임.",
    "Formaldehyde (CAS No. 50-00-0)  ※ 시험자료 참조권은 달러(USD)로 정해진 금액임.",
], FXNOTE(f'COUNTIFS(N{first}:N{last},"<>KRW",N{first}:N{last},"<>")>0'), "통합 견적번호", 52)

wb.active = 1
wb.save(OUT)
print("saved", OUT)
