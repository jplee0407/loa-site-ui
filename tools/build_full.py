# 전체 목업(B안 C1 블루) 페이지 생성기: python3 tools/build_full.py
import os, re
ROOT = os.path.join(os.path.dirname(__file__), '..', 'site', 'full')
V = '64'
os.makedirs(ROOT, exist_ok=True)

def buyer(sid, title, main, desc='LOA 참조권 구매', extra_body='', popups=False, pre='', post='', noindex=False):
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | LOA 참조권 구매</title>
<meta name="description" content="{desc}">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="../assets/style.css?v={V}">
<link rel="stylesheet" href="assets/full.css?v={V}">
</head>
<body class="c-blue{' fold-foot' if popups else ''}" data-screen="{sid}" data-title="{title}" data-home="SCR-P-01.html" data-index="index.html" data-assets="../assets"{extra_body}>
<header id="site-head"></header>
<main>
{main}
</main>
<footer id="site-foot"></footer>
{'<div id="notice-layer" class="notice-layer"></div>' if popups else ''}
{pre}<script src="../assets/app.js?v={V}"></script>
<script src="assets/forms-data.js?v={V}"></script>
<script src="assets/wm-data.js?v={V}"></script>
<script src="assets/full.js?v={V}"></script>
{post}</body>
</html>
'''

def admin(sid, title, main):
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>{title} | LOAHUB 관리자</title>
<link rel="stylesheet" href="../assets/style.css?v={V}">
<link rel="stylesheet" href="assets/full.css?v={V}">
</head>
<body class="c-blue admin" data-screen="{sid}" data-title="{title}" data-index="index.html">
<div id="a-head"></div>
<div class="a-body"><div id="a-nav"></div>
<main class="a-main">
{main}
</main></div>
<script src="../assets/app.js?v={V}"></script>
<script src="assets/forms-data.js?v={V}"></script>
<script src="assets/wm-data.js?v={V}"></script>
<script src="assets/full.js?v={V}"></script>
</body>
</html>
'''

def page(h1, inner, sub=''):
    return f'<section class="page"><div class="wrap">\n<h1>{h1}{(" <small>"+sub+"</small>") if sub else ""}</h1>\n{inner}\n</div></section>'

SEARCH_SMALL = '''<form id="search-form" class="search" role="search" action="SCR-P-02.html" style="margin:0 0 6px;max-width:720px">
  <label for="q" class="sr">검색어</label>
  <input id="q" name="q" type="search" placeholder="CAS 번호 또는 물질명 (예: 7440-02-0, 니켈)" autocomplete="off" aria-describedby="search-help">
  <button type="submit">검색</button>
</form>
<p id="search-help" class="search-help" style="text-align:left;margin-top:4px">여러 CAS 번호는 세미콜론(;)으로 구분해 한 번에 최대 5개까지 입력할 수 있습니다. 예: 7440-02-0; 108-88-3</p>
<p id="search-msg" class="search-msg" aria-live="polite" style="text-align:left"></p>'''

files = {}

# ---- P-01 메인 (B안 C1 블루와 같은 구성)
src = open(os.path.join(ROOT, '..', 'screens', 'SCR-P-01-B-C1.html'), encoding='utf-8').read()
main_inner = re.search(r'<main>\n(.*?)\n</main>', src, re.S).group(1)
files['SCR-P-01'] = buyer('SCR-P-01', '메인(검색)', main_inner, '화평법 등록에 필요한 LOA 참조권을 CAS 번호나 물질명으로 찾아보세요.', popups=True)
files['SCR-P-03'] = buyer('SCR-P-03', '공지 팝업', main_inner, popups=True,
    pre='<script>try{Object.keys(localStorage).forEach(function(k){if(k.indexOf("mock.notice.hide")===0)localStorage.removeItem(k)})}catch(e){}</script>\n')

# ---- P-02 검색 결과 (+ 로그인 안내, 상세, 문의 완료는 같은 화면 위 팝업)
p02 = page('검색 결과', SEARCH_SMALL + '<p id="rcount" class="muted" style="margin:4px 0 10px"></p><div id="results"></div>')
files['SCR-P-02'] = buyer('SCR-P-02', '검색 결과', p02)
files['SCR-P-02-1'] = buyer('SCR-P-02-1', '로그인 안내 팝업', p02, extra_body=' data-open="login"')
files['SCR-M-04'] = buyer('SCR-M-04', '물질 상세 팝업', p02, extra_body=' data-open="detail"')
files['SCR-M-04-1'] = buyer('SCR-M-04-1', '문의 완료 안내', p02, extra_body=' data-open="ask"')

# ---- P-04, P-05
def policy(t, secs):
    return page(t, '<div class="panel">' + ''.join(f'<h2>{h}</h2><p class="muted">{b}</p>' for h, b in secs) + '<p class="note warn">목업용 자리표시 문구입니다. 실제 문구는 법적 검토 후 확정합니다(NFR-07, NFR-08).</p></div>', '시행일 2027-00-00')
TERMS = open(os.path.join(os.path.dirname(__file__), 'content', 'terms.html'), encoding='utf-8').read()
files['SCR-P-04'] = buyer('SCR-P-04', '이용약관', '<section class="page"><div class="wrap"><div class="lg-tools"><button class="btn sm ghost" type="button" onclick="window.print()">인쇄</button></div>' + TERMS + '</div></section>', 'LOA 참조권 구매 이용약관')
PRIV = open(os.path.join(os.path.dirname(__file__), 'content', 'privacy.html'), encoding='utf-8').read()
files['SCR-P-05'] = buyer('SCR-P-05', '개인정보처리방침', '<section class="page"><div class="wrap"><div class="lg-tools"><button class="btn sm ghost" type="button" onclick="window.print()">인쇄</button></div>' + PRIV + '</div></section>', '㈜티오이십일 개인정보 처리방침')

# ---- P-06, P-06-1 공지사항
files['SCR-P-06'] = buyer('SCR-P-06', '공지사항 목록', page('공지사항', '<div id="ngrid"></div>'))
files['SCR-P-06-1'] = buyer('SCR-P-06-1', '공지사항 상세', page('공지사항', '<article class="article" id="art"></article><ul class="pager" id="pager"></ul><p class="btn-row"><a class="btn" href="SCR-P-06.html">목록</a></p>'),
    post='''<script>var list = window.MOCK_NOTICES, id = +(new URLSearchParams(location.search).get("id") || list[0].id), i = list.findIndex(function (n) { return n.id === id; }); if (i < 0) i = 0; var n = list[i];
document.getElementById("art").innerHTML = '<h2>' + n.title + (n.isNew ? ' <span class="new-badge">New</span>' : '') + '</h2><div class="meta"><span>작성일 ' + n.date + '</span><span>공개 대상 ' + n.target + '</span></div><div class="text"><p>' + n.body + '</p>' + (n.files.length ? '<p style="font-weight:700;margin:20px 0 0">첨부파일</p>' + window.fileLinks(n.files) : '') + '</div>';
var pv = list[i - 1], nx = list[i + 1]; document.getElementById("pager").innerHTML = '<li><span>이전글</span>' + (pv ? '<a href="?id=' + pv.id + '">' + pv.title + '</a>' : '이전 글이 없습니다.') + '</li><li><span>다음글</span>' + (nx ? '<a href="?id=' + nx.id + '">' + nx.title + '</a>' : '다음 글이 없습니다.') + '</li>';</script>\n''')

# ---- M-01 로그인
files['SCR-M-01'] = buyer('SCR-M-01', '로그인', page('로그인', '''<div class="auth panel"><form id="login-form" class="form">
<label for="uid">아이디</label><input id="uid" name="uid" autocomplete="username" value="hong01">
<label for="pw">비밀번호</label><input id="pw" name="pw" type="password" autocomplete="current-password" value="mock">
<p id="login-msg" class="err" style="margin:0"></p>
<button class="btn primary" type="submit">로그인</button></form>
<div class="links"><a href="SCR-M-03.html">아이디·비밀번호 찾기</a><a href="SCR-M-02.html">회원가입</a></div></div>'''))

# ---- M-02 회원가입
TERMS_BOX = open(os.path.join(os.path.dirname(__file__), 'content', 'terms_box.html'), encoding='utf-8').read()
CONSENT = open(os.path.join(os.path.dirname(__file__), 'content', 'consent.html'), encoding='utf-8').read()
PWRULE = '<ul class="pw-rules" data-for="{id}" aria-live="polite"><li data-r="len">8~20자</li><li data-r="alpha">영문 포함</li><li data-r="digit">숫자 포함</li><li data-r="space">공백 없음</li><li data-r="noid">아이디와 다르게</li></ul>'
files['SCR-M-02'] = buyer('SCR-M-02', '회원가입', page('회원가입', '''<ol class="stepper"><li>약관 동의</li><li>기업 정보</li><li>담당자 정보</li><li>완료</li></ol>
<section class="step panel"><h2>약관 동의</h2>
<label class="check agree-all"><input type="checkbox" id="agree-all"> <b>아래 약관에 모두 동의합니다.</b></label>
<div class="agree"><div class="agree-h"><label class="check"><input type="checkbox" class="agree-c" required> <span><b>이용약관 동의</b> <em class="must">(필수)</em></span></label><a href="SCR-P-04.html" target="_blank" rel="noopener">전문 보기</a></div>
<div class="terms-box legal-box" tabindex="0" aria-label="이용약관 내용">''' + TERMS_BOX + '''</div></div>
<div class="agree"><div class="agree-h"><label class="check"><input type="checkbox" class="agree-c" required> <span><b>개인정보 수집·이용 동의</b> <em class="must">(필수)</em></span></label><a href="SCR-P-05.html" target="_blank" rel="noopener">개인정보처리방침</a></div>
<div class="terms-box legal-box" tabindex="0" aria-label="개인정보 수집·이용 동의 내용">''' + CONSENT + '''</div></div>
<p class="muted" style="font-size:13px">두 항목 모두 동의해야 가입할 수 있습니다.</p>
<p class="err"></p><div class="btns end"><button class="btn primary" data-step="1" type="button">다음</button></div></section>
<section class="step panel" hidden><h2>기업 정보 <small class="muted">참조권 구매신청서에 들어갑니다</small></h2><div class="form">
<label class="req" for="bizno">사업자등록번호</label><div class="inline"><input class="field" id="bizno" required placeholder="000-00-00000"><button class="btn sm" id="biz-check" type="button">가입 확인</button></div>
<span class="hint" id="biz-msg">같은 회사에서 담당자마다 각자 아이디로 가입할 수 있습니다. 먼저 [가입 확인]을 눌러 우리 회사가 이미 가입되어 있는지 확인해 주세요. (예시: 123-45-67890은 가입된 회사)</span>
<div id="biz-exist" class="panel" style="grid-column:1/-1;background:#f8fafc;margin:4px 0;display:none"><h3 style="margin:0 0 8px;font-size:15px">기존 회사 정보 <small class="muted">이미 가입한 담당자가 등록한 정보입니다</small></h3><dl class="kv"><dt>업체명</dt><dd>예시화학(주)</dd><dt>대표자</dt><dd>김대표</dd><dt>기업 구분</dt><dd>중소기업(중기업)</dd><dt>사업장 주소</dt><dd>(00000) 서울시 ○○구 ○○로 123 (○○동, ○○빌딩 5층)</dd><dt>회사 대표전화</dt><dd>02-000-0000</dd><dt>회사 홈페이지</dt><dd>www.example.com</dd><dt>사업자등록증</dt><dd>등록됨 (2026-12-18)</dd></dl><div style="display:flex;flex-direction:column;gap:6px;margin-top:10px"><label class="check"><input type="radio" name="biz-mode" id="biz-ok" value="ok"> <b>위 회사 정보가 맞습니다.</b> 이 정보와 등록된 사업자등록증으로 가입합니다.</label><label class="check"><input type="radio" name="biz-mode" id="biz-edit" value="edit"> <b>회사 정보가 바뀌었습니다.</b> 아래에서 직접 고칩니다.</label></div><p class="muted" id="biz-edit-note" style="font-size:13px;margin:6px 0 0;color:#b45309;display:none">고친 회사 정보와 새 사업자등록증은 <b>같은 사업자등록번호로 가입한 다른 담당자 모두에게 함께 반영</b>됩니다.</p></div>
<label class="req" id="bizfile-l">사업자등록증</label><input type="file" id="bizfile" required accept=".pdf,.jpg,.png">
<label class="req">업체명</label><input required><label class="req">대표자명</label><input required>
<label class="req" for="csize">기업 구분</label><select id="csize" required><option value="">선택해 주세요</option><option>중소기업(소기업)</option><option>중소기업(중기업)</option><option>대기업(중견기업)</option></select>
<span class="hint">견적서의 전자수입인지(행정수수료) 금액 기준입니다. 물질 1개당 중소기업(소기업) 4만원, 중소기업(중기업) 10만원, 대기업(중견기업) 20만원.</span>
<label class="req">사업장 주소</label><div class="addr"><div class="inline"><input class="field" id="zip" required readonly placeholder="우편번호" style="max-width:140px"><button class="btn sm" id="addr-btn" type="button">주소 검색</button></div><input class="field" id="addr1" required readonly placeholder="도로명주소 (주소 검색으로 자동 입력)"><input class="field" id="addr2" placeholder="상세주소 (동·층·호)"></div>
<span class="hint">행정안전부 도로명주소 API로 검색합니다. 우편번호와 도로명주소는 자동으로 들어가고 상세주소만 입력합니다. 참고항목(동·건물명)은 상세주소 뒤에 자동으로 붙습니다.</span>
<div style="grid-column:1/-1;border-top:1px dashed var(--line);margin:8px 0 0;padding-top:8px;font-size:13px;color:#64748b"><b>선택 입력</b> · 견적서의 공급받는자 칸에 들어가며, 비워 두면 '-'로 표시됩니다.</div>
<label>회사 대표전화</label><input placeholder="02-000-0000"><label>회사 홈페이지</label><input placeholder="www.company.co.kr"></div>
<p class="err"></p><div class="btns end"><button class="btn ghost" data-step="0" type="button">이전</button><button class="btn primary" data-step="2" type="button">다음</button></div></section>
<section class="step panel" hidden><h2>담당자 정보</h2><div class="form">
<label class="req" for="uid">아이디</label><div class="inline"><input class="field" id="uid" required autocomplete="username" placeholder="영문·숫자 4~20자"><button class="btn sm" id="idcheck" type="button">중복 확인</button></div><span class="hint" id="idmsg">아이디만 다르면 같은 회사도 가입할 수 있습니다. (예시로 hong01은 이미 쓰는 아이디)</span>
<label class="req" for="pw1">비밀번호</label><input id="pw1" type="password" required autocomplete="new-password" data-pw>
<div class="hint">''' + PWRULE.format(id='pw1') + '''</div>
<label class="req" for="pw2">비밀번호 확인</label><input id="pw2" type="password" required autocomplete="new-password" data-pw2="pw1"><span class="hint" id="pw2msg"></span>
<label class="req">이름</label><input required><label class="req">휴대폰</label><input required placeholder="010-0000-0000"><label class="req" for="email">회사 이메일</label><div class="inline"><input class="field" id="email" type="email" required placeholder="name@company.co.kr"><button class="btn sm" id="code-send" type="button">인증코드 받기</button></div><span class="hint">회사 도메인 이메일을 입력해 주세요. 가입 인증과 알림, 아이디·비밀번호 찾기에 쓰입니다.</span><label class="req" for="ecode">인증코드</label><div class="inline"><input class="field" id="ecode" inputmode="numeric" maxlength="6" placeholder="메일로 받은 6자리" disabled style="max-width:180px"><button class="btn sm" id="code-ok" type="button" disabled>확인</button><span class="timer muted" id="ecode-timer"></span></div><span class="hint" id="ecode-msg">로봇 가입을 막기 위해 메일로 받은 인증코드를 확인해야 가입할 수 있습니다. (목업 코드: 123456)</span>
<div style="grid-column:1/-1;border-top:1px dashed var(--line);margin:8px 0 0;padding-top:8px;font-size:13px;color:#64748b"><b>선택 입력</b> · 견적서의 공급받는자 칸에 이름 옆에 표시됩니다.</div>
<label>직책</label><input placeholder="예: 과장"></div>
<p class="err"></p><div class="btns end"><button class="btn ghost" data-step="1" type="button">이전</button><button class="btn primary" data-step="3" type="button">가입하기</button></div></section>
<section class="step panel" hidden><div class="center-msg"><div class="big">🎉</div><h2>회원가입이 완료되었습니다</h2><p>로그인하면 물질 상세, 금액 확인, 견적서 발급을 이용할 수 있습니다.</p><div class="btns center"><a class="btn primary" href="SCR-M-01.html">로그인</a></div></div></section>'''))

files['SCR-M-02-1'] = files['SCR-M-02'].replace('data-screen="SCR-M-02" data-title="회원가입"', 'data-screen="SCR-M-02-1" data-title="주소 검색 팝업" data-open="addr"')

# ---- M-03 찾기
files['SCR-M-03'] = buyer('SCR-M-03', '아이디·비밀번호 찾기', page('아이디·비밀번호 찾기', '''<div class="auth"><div class="tabs"><button class="on" data-tab="t-id" type="button">아이디 찾기</button><button data-tab="t-pw" type="button">비밀번호 찾기</button></div>
<div class="tabpane panel" id="t-id"><form class="form find-form" data-kind="id"><label>이름</label><input required><label>가입한 이메일</label><input type="email" required><button class="btn primary">이메일로 받기</button></form></div>
<div class="tabpane panel" id="t-pw" hidden><form class="form find-form" data-kind="pw"><label>아이디</label><input required><label>가입한 이메일</label><input type="email" required><button class="btn primary">재설정 링크 받기</button></form></div></div>'''))

# ---- M-05 견적 카트 / M-05-1 견적서
cart = page('견적 카트', '''<div class="note">물질을 골라 <b>통합 견적서</b>(여러 물질 한 장) 또는 <b>물질별 견적서</b>를 받을 수 있습니다. 참조권 구매신청서는 물질마다 한 장씩 작성합니다. 같은 물질을 여러 번 신청할 수 있습니다. 날인본을 올린 품목은 <b>신청 완료</b>로 표시되며, 필요 없으면 직접 삭제하세요.</div>
<div id="cart"></div><div class="btns end" style="margin-top:14px"><a class="btn ghost" href="SCR-P-02.html">물질 더 찾기</a><button class="btn" data-quote="each">물질별 견적서</button><button class="btn primary" data-quote="all">통합 견적서</button></div>''')
files['SCR-M-05'] = buyer('SCR-M-05', '견적 카트', cart)
files['SCR-M-05-1'] = buyer('SCR-M-05-1', '견적서 보기', cart, extra_body=' data-open="quote"')

# ---- M-06 참조권 구매신청서
files['SCR-M-06'] = buyer('SCR-M-06', '참조권 구매신청서 작성', page('참조권 구매신청서 작성', '''<div class="note">파란 밑줄 칸과 체크 항목만 입력할 수 있고 나머지 문구는 고칠 수 없습니다. 회원 정보로 미리 채웠습니다. <b>*필수</b> 칸이 비어 있으면 PDF가 발급되지 않습니다. 적용 양식: <b id="tpl"></b></div>
<div id="app"></div><p id="app-msg" class="err" style="margin-top:10px"></p>
<div class="btns end" style="margin-top:10px"><a class="btn ghost" href="SCR-M-05.html">견적 카트</a><button class="btn primary" id="save">저장</button><button class="btn" id="preview" disabled>미리보기</button><button class="btn" id="pdf" disabled>PDF 다운로드</button></div>
<p class="muted right" id="savemsg" style="font-size:13px;margin:6px 0 0"></p>
<div class="panel" style="margin-top:16px"><h2>발급 이력 <small class="muted">다운로드할 때마다 새 문서번호</small></h2><ul class="timeline" id="issued"><li class="muted">아직 내려받은 신청서가 없습니다.</li></ul></div>''', '물질마다 한 장'))

# ---- M-07 구매목록, M-07-1 상세, M-07-2 업로드 완료
files['SCR-M-07'] = buyer('SCR-M-07', '마이페이지 – 구매목록', page('마이페이지', '''<div class="tabs" style="margin-top:-6px"><a class="on" href="SCR-M-07.html">구매목록</a><a href="SCR-M-08.html">내 정보</a></div>
<div class="note" id="wait-note" hidden></div>
<div class="panel subpanel"><div class="seg tabs" role="tablist" aria-label="구매목록 보기"><button class="on" data-tab="buy" type="button" role="tab">구매 이력</button><button data-tab="quo" type="button" role="tab">견적 이력</button></div>
<div class="tabpane" id="buy"></div><div class="tabpane" id="quo" hidden></div></div>'''))
files['SCR-M-07-3'] = files['SCR-M-07'].replace('data-screen="SCR-M-07" data-title="마이페이지 – 구매목록"', 'data-screen="SCR-M-07-3" data-title="날인본 업로드 팝업" data-open="upload"')
detail = page('구매건 자세히 보기', '''<div class="two"><div class="panel"><h2>구매 정보</h2><div id="pinfo"></div><div class="btns"><button class="btn danger" id="cancel" type="button" hidden>구매신청 취소</button></div></div>
<div><div class="panel" id="upload-area"><h2>날인본 업로드</h2><p class="muted" style="font-size:14px">참조권 구매신청서를 출력해 날인한 뒤 스캔본(PDF·JPG)을 올려 주세요. 올리면 담당자에게 알림이 가고 사이트 안의 절차는 끝납니다.</p>
<form id="upform" class="inline"><input class="field" type="file" name="file" accept=".pdf,.jpg,.png"><button class="btn primary">업로드</button></form><p id="upmsg" class="err"></p></div>
<div class="panel"><h2>이력</h2><ul class="timeline" id="hist"><li>참조권 구매신청서 PDF 발급</li></ul></div></div></div>
<p class="btn-row"><a class="btn" href="SCR-M-07.html">구매목록</a></p>''')
files['SCR-M-07-1'] = buyer('SCR-M-07-1', '구매건 자세히 보기', detail)
files['SCR-M-07-2'] = buyer('SCR-M-07-2', '업로드 완료 안내', detail, extra_body=' data-open="done"')

# ---- M-08 내 정보
files['SCR-M-08'] = buyer('SCR-M-08', '내 정보', page('마이페이지', '''<div class="tabs" style="margin-top:-6px"><a href="SCR-M-07.html">구매목록</a><a class="on" href="SCR-M-08.html">내 정보</a></div>
<div class="two"><form class="panel save"><h2>담당자 정보</h2><div class="form" style="grid-template-columns:110px 1fr"><label>아이디</label><input value="hong01" disabled><label>이름</label><input value="홍길동"><label>직책</label><input value="과장" placeholder="선택"><label>휴대폰</label><input value="010-0000-0000"><label>이메일</label><input value="user@example.com"><label>회사 대표전화</label><input value="02-000-0000" placeholder="선택"><label>회사 홈페이지</label><input value="www.example.com" placeholder="선택"></div><p class="muted" style="font-size:12px;margin:8px 0 0">직책·대표전화·홈페이지는 견적서 공급받는자 칸에 들어갑니다. 비워 두면 '-'로 표시됩니다.</p><div class="btns end" style="margin-top:12px"><button class="btn primary">저장</button></div></form>
<form class="panel" id="pwform"><h2>비밀번호 변경</h2><div class="form" style="grid-template-columns:120px 1fr"><label>현재 비밀번호</label><input type="password" id="pw0" autocomplete="current-password"><label>새 비밀번호</label><input type="password" id="pw1" data-pw autocomplete="new-password"><div class="hint">''' + PWRULE.format(id="pw1") + '''</div><label>새 비밀번호 확인</label><input type="password" id="pw2" data-pw2="pw1" autocomplete="new-password"><span class="hint" id="pw2msg"></span></div><p class="err" id="pwerr"></p><div class="btns end" style="margin-top:12px"><button class="btn primary">변경</button></div></form></div>
<div class="panel"><h2>기업 정보</h2><dl class="kv"><dt>업체명</dt><dd>예시화학(주)</dd><dt>사업자등록번호</dt><dd>123-45-67890</dd><dt>대표자</dt><dd>김대표</dd><dt>기업 구분</dt><dd>중소기업(중기업)</dd><dt>사업자등록증</dt><dd>사업자등록증.pdf</dd></dl><p class="muted" style="font-size:13px">기업 정보 변경은 담당자에게 요청해 주세요.</p></div>
<div class="btns end"><button class="btn danger" id="withdraw" type="button">회원 탈퇴</button></div>'''))

# ---- 관리자
files['SCR-A-01'] = f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>관리자 로그인 | LOAHUB</title>
<link rel="stylesheet" href="../assets/style.css?v={V}"><link rel="stylesheet" href="assets/full.css?v={V}"></head>
<body class="c-blue" data-screen="SCR-A-01" data-title="관리자 로그인" data-index="index.html"><div class="a-login"><div class="card">
<h1 style="font-size:22px;margin:0 0 4px"><b style="color:#2563eb">LOA</b>HUB 관리자</h1><p class="muted" style="margin:0 0 18px;font-size:13px">별도 주소 · 검색엔진에 노출되지 않습니다</p>
<form id="alogin" class="form" style="grid-template-columns:1fr"><label>아이디</label><input value="admin" autocomplete="username"><label>비밀번호</label><input id="apw" type="password" value="mock" autocomplete="current-password"><p class="err" id="aerr"></p><button class="btn primary">로그인</button><span class="hint">목업: 비밀번호 mock, 다른 값은 실패로 처리</span></form><form id="acode" class="form" style="grid-template-columns:1fr" hidden><div class="note" style="margin:0">🔐 2단계 인증 · 등록된 관리자 메일 <b>ad***@example.com</b>로 6자리 인증코드를 보냈습니다.</div><label for="acodev">인증코드</label><div class="inline"><input class="field" id="acodev" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6자리"><span class="timer muted" id="atimer">05:00</span></div><p class="err" id="acerr"></p><button class="btn primary">인증하고 로그인</button><div class="btns" style="justify-content:space-between"><button class="link" type="button" id="aresend">코드 다시 받기</button><button class="link" type="button" id="aback">처음으로</button></div><span class="hint">목업 코드: 123456 · 비밀번호와 코드를 합쳐 5번 틀리면 계정이 잠깁니다.</span></form><div id="alocked" hidden><div class="center-msg"><div class="big">🔒</div><h2 style="font-size:18px">계정이 잠겼습니다</h2><p class="muted" style="font-size:14px">비밀번호 또는 인증코드를 5번 틀렸습니다.<br>본부장/팀장에게 잠금 해제를 요청해 주세요.<br>잠금 사실은 등록된 메일로 안내했습니다.</p><button class="btn ghost sm" type="button" id="areset">목업: 잠금 초기화</button></div></div>
<p id="afind" style="text-align:right;margin:12px 0 0;font-size:14px"><a href="SCR-A-01-1.html" style="color:#2563eb">아이디·비밀번호 찾기</a></p>
</div></div><script src="../assets/app.js?v={V}"></script><script src="assets/full.js?v={V}"></script></body></html>
'''
files['SCR-A-01-1'] = files['SCR-A-01'].replace('data-screen="SCR-A-01" data-title="관리자 로그인"', 'data-screen="SCR-A-01-1" data-title="관리자 아이디·비밀번호 찾기"').replace('<title>관리자 로그인 | LOAHUB</title>', '<title>관리자 아이디·비밀번호 찾기 | LOAHUB</title>').replace(
    re.search(r'<form id="alogin".*?<p id="afind".*?</p>', files['SCR-A-01'], re.S).group(0),
    '''<div class="tabs"><button class="on" data-tab="t-id" type="button">아이디 찾기</button><button data-tab="t-pw" type="button">비밀번호 찾기</button></div>
<div class="tabpane" id="t-id"><form class="form find-form" data-kind="id" style="grid-template-columns:1fr"><label>이름</label><input required><label>등록된 회사 이메일</label><input type="email" required><button class="btn primary">이메일로 아이디 받기</button></form></div>
<div class="tabpane" id="t-pw" hidden><form class="form find-form" data-kind="pw" style="grid-template-columns:1fr"><label>아이디</label><input required><label>등록된 회사 이메일</label><input type="email" required><button class="btn primary">재설정 링크 받기</button></form></div>
<p class="muted" style="font-size:12px;margin-top:12px">메일이 오지 않거나 이메일이 바뀐 경우 본부장/팀장에게 요청하세요.</p><p style="text-align:right;margin:8px 0 0;font-size:14px"><a href="SCR-A-01.html" style="color:#2563eb">로그인으로</a></p>''')
files['SCR-A-02'] = admin('SCR-A-02', '구매요청 관리', '<h1>구매요청 관리</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">구매자가 날인본을 올리면 접수완료, 구매자가 취소하면 취소입니다. 실무 담당자는 목록에서 바로 바꿀 수 있고, 바꾸면 새 담당자에게 메일이 갑니다.</p><div id="g"></div>')
files['SCR-A-02-1'] = admin('SCR-A-02-1', '구매요청 상세', '''<h1>구매요청 상세 <span class="tag blue" id="doc"></span></h1>
<div class="two"><div class="panel"><h2>발행한 참조권 구매신청서</h2><div class="preview">참조권 구매신청서 PDF 미리보기<br>(시스템이 발급한 문서번호 기준)</div></div><div class="panel"><h2>고객이 올린 날인본</h2><div class="preview">날인본 스캔 파일 미리보기<br>날인본_예시.pdf</div></div></div>
<div class="two"><div class="panel"><h2>구매 정보</h2><div id="info"></div></div><div class="panel"><h2>구매자 정보 <small class="muted">(신청 시점)</small></h2><div id="buyer"></div></div></div>
<div class="panel"><h2>실무 담당자</h2><div class="inline" style="max-width:420px"><select class="field" id="owner"></select><button class="btn primary" id="owner-save">변경 저장</button></div><p class="muted" id="owner-note" style="font-size:13px"></p></div>
<div class="btns"><a class="btn" href="SCR-A-02.html">목록</a></div>''')
files['SCR-A-03'] = admin('SCR-A-03', '견적발급 이력', '<h1>견적발급 이력</h1><div id="g"></div>')
files['SCR-A-04'] = admin('SCR-A-04', '상품 목록', '<h1>상품 목록</h1><div id="g"></div>')
files['SCR-A-04-3'] = files['SCR-A-04'].replace('data-screen="SCR-A-04" data-title="상품 목록"', 'data-screen="SCR-A-04-3" data-title="가격 변동 이력 팝업" data-open="hist"')
files['SCR-A-04-1'] = admin('SCR-A-04-1', '상품 등록·수정', '''<h1 id="ttl">상품 등록</h1><form id="pform">
<nav class="catnav" aria-label="입력 구분"><a href="#c-prod">① 상품</a><a href="#c-price">② 가격</a><a href="#c-quote">③ 견적</a><a href="#c-app">④ 참조권 구매신청서</a></nav>
<section class="panel cat" id="c-prod"><h2><span class="catno">1</span>상품 <small class="muted">물질 기본 정보와 판매 구분</small><button class="btn sm primary sec-save" type="button" data-sec="상품">상품 저장</button></h2><div class="form">
<label class="req">물질명</label><input id="p-name"><label class="req">CAS No.</label><input id="p-cas"><span class="hint err" id="dup"></span><label class="req">KE 번호</label><input id="p-ke">
<label>판매 구분</label><select id="p-sale"><option>판매</option><option>비판매</option></select>
<label>화산협 구분</label><select id="p-kcia"><option value="화산협">화산협 (한국화학산업협회, KCIA)</option><option value="비화산협">비화산협</option></select><span class="hint">화산협 물질은 화산협 참조권 구매신청서·워터마크, 비화산협 물질은 티오이십일 양식·워터마크를 씁니다.</span>
<label>최대 톤수</label><select id="p-max"><option value="0">1~10톤</option><option value="1">10~100톤</option><option value="2">100~1,000톤</option><option value="3">1,000톤 이상</option></select>
<label>실무 담당자</label><div><select id="p-owner" class="field" style="max-width:200px"><option>김담당</option><option>이담당</option><option>박담당</option></select> <span class="muted" style="font-size:13px">알림 메일·내 담당 필터 기준</span></div></div>
<div class="subpanel" id="p-state" hidden><h3>판매 상태 <span id="p-st"></span></h3><div class="btns"><button class="btn" type="button" id="p-toggle">판매중지</button><button class="btn danger" type="button" id="p-del">상품 삭제</button></div><p class="muted" style="font-size:12px;margin:6px 0 0">판매중지하면 검색 결과에 나오지 않고 상품 목록의 상태가 '판매중지'로 바뀝니다.</p></div></section>
<section class="panel cat" id="c-price"><h2><span class="catno">2</span>가격 <small class="muted">참조권 구매신청서 [별지 2] 참조권 구매항목별 비용 · 판매물질만</small><button class="btn sm primary sec-save" type="button" data-sec="가격">가격 저장</button></h2><div id="prices"></div>
<p class="muted" style="font-size:12px">금액이 없어도 항목은 남고 나중에 넣을 수 있습니다. 시험자료 참조권에서 금액이 없는 구간은 판매하지 않는 구간으로 보고 구매자가 고를 수 없습니다. 견적서·신청서 항목표에는 '-'로 나옵니다.</p></section>
<section class="panel cat" id="c-quote"><h2><span class="catno">3</span>견적 <small class="muted">견적서에 들어가는 정보</small><button class="btn sm primary sec-save" type="button" data-sec="견적">견적 저장</button></h2><div class="form">
<label class="req">견적 담당자</label><div class="inline" style="flex-wrap:wrap"><select class="field" id="q-name" style="max-width:240px"></select><input class="field" id="q-title" readonly placeholder="직책" style="max-width:90px"><input class="field" id="q-tel" readonly placeholder="회사 전화번호" style="max-width:150px"><input class="field" id="q-mail" readonly placeholder="이메일" style="max-width:200px"></div><span class="hint">관리자 계정에서 고르면 직책·회사 전화번호·이메일이 자동으로 들어가고, 구매자가 보는 견적서 오른쪽 위에 표시됩니다(주로 팀장).</span>
<label>견적서 비고</label><div><div id="p-common-note" style="background:#f8fafc;border:1px dashed var(--line);border-radius:6px;padding:8px 10px;margin-bottom:6px;color:#94a3b8;font-size:13px;white-space:pre-wrap;cursor:not-allowed"><small style="display:block;font-weight:600;margin-bottom:2px">공통 비고 · 견적서 양식 관리에서 고칩니다 (여기서는 수정할 수 없음)</small><span id="p-common-txt"></span></div><textarea id="p-memo" placeholder="견적서 [비고]에 위 공통 비고 다음으로 들어갈 물질별 안내 문구" style="min-height:90px;width:100%"></textarea></div><span class="hint">전자수입인지(행정수수료)는 회원의 기업 구분에 따라 견적서에 자동으로 들어갑니다(금액은 견적서 양식 관리).</span></div></section>
<section class="panel cat" id="c-app"><h2><span class="catno">4</span>참조권 구매신청서 <small class="muted">물질마다 다른 부분만 넣습니다 · 비워 두면(공통 따름) 공통 양식 내용이 들어갑니다</small><button class="btn sm primary sec-save" type="button" data-sec="참조권 구매신청서">참조권 구매신청서 저장</button></h2>
<div class="tri-grid">
<div class="tri" data-f="foot"><div class="tri-h"><b>[별지 2] 판매 범위 각주</b><span class="seg3"><label><input type="radio" name="a-foot" value="inh"> 공통 따름</label><label><input type="radio" name="a-foot" value="cus"> 직접 입력</label><label><input type="radio" name="a-foot" value="hide"> 표시 안 함</label></span></div><textarea class="field" id="a-foot" placeholder="예) * 협의체의 최대 등록 톤수구간은 100톤 이상 1,000톤 미만으로 등록함에 따라 본 협의체는 1,000톤 미만 참조권만 판매"></textarea><div class="inh" id="i-foot"></div></div>
<div class="tri" data-f="notes"><div class="tri-h"><b>[별지 2] 비고 항목</b> <small class="muted">한 줄에 한 항목, 번호도 직접 입력 (예: 1. …)</small><span class="seg3"><label><input type="radio" name="a-notes" value="inh"> 공통 따름</label><label><input type="radio" name="a-notes" value="cus"> 직접 입력</label><label><input type="radio" name="a-notes" value="hide"> 표시 안 함</label></span></div><textarea class="field" id="a-notes" style="min-height:120px"></textarea><div class="inh" id="i-notes"></div></div>
<div class="tri" data-f="alpha"><div class="tri-h"><b>α(노출 시나리오) 안내 박스</b><span class="seg3"><label><input type="radio" name="a-alpha" value="inh"> 공통 따름</label><label><input type="radio" name="a-alpha" value="cus"> 직접 입력</label><label><input type="radio" name="a-alpha" value="hide"> 표시 안 함</label></span></div><select class="field" id="a-alpha" style="max-width:260px"><option value="nc">비발암만 (300만원)</option><option value="ncc">비발암+발암 (300만원 / 350만원)</option></select><div class="inh" id="i-alpha"></div></div>
<div class="tri"><div class="tri-h"><b>표에서 뺄 항목</b> <small class="muted">기본은 '-'로 표시. 원본에서 줄을 뺀 물질만 체크</small></div><div id="a-hide" class="hide-list"></div></div>
</div>
<div class="btns" style="margin-top:12px"><button class="btn" type="button" id="a-prev">📄 신청서 미리보기</button><span class="muted" style="font-size:12px">저장 전 입력 내용으로 공통 양식과 합쳐 보여 줍니다. 노란색은 이 상품에서 넣은 부분입니다.</span></div>
<p class="muted" style="font-size:12px;margin:8px 0 0">약관·별지 1·별지 3 같은 공통 문구는 '참조권 신청서 양식관리'에서 고칩니다.</p></section>

<div class="btns end savebar"><a class="btn ghost" href="SCR-A-04.html">목록</a><button class="btn primary">전체저장</button></div></form>
<div class="panel"><h2>가격 변동 이력</h2><div id="ph"></div></div>''')
files['SCR-A-04-2'] = admin('SCR-A-04-2', '엑셀 일괄 등록', '''<h1>엑셀 일괄 등록</h1><ol class="stepper"><li>양식 내려받기</li><li>파일 올리기</li><li>확인</li><li>완료</li></ol>
<section class="step panel"><h2>1. 양식 내려받기</h2><p class="muted">현업이 제공하는 상품 등록 엑셀 양식을 내려받아 채웁니다(양식 확정 필요).</p><div class="btns"><button class="btn" type="button" onclick="alert('목업: 상품 등록 엑셀 양식을 내려받습니다.')">양식 다운로드</button><button class="btn primary" data-step="1" type="button">다음</button></div></section>
<section class="step panel" hidden><h2>2. 파일 올리기</h2><input class="field" type="file" id="xfile" accept=".xlsx,.xls" style="max-width:420px"><p class="err" id="xmsg"></p><div class="btns"><button class="btn ghost" data-step="0" type="button">이전</button><button class="btn primary" data-step="2" type="button">확인하기</button></div></section>
<section class="step panel" hidden><h2>3. 확인 <small class="muted">갱신 3건 · 신규 2건</small></h2><div class="note">이미 있는 CAS는 새 내용으로 갱신하고 기존 내용은 이력으로 남깁니다. 없는 CAS는 신규로 등록합니다. 엑셀에 없는 기존 물질은 그대로 둡니다.</div><div id="xres"></div><div class="btns" style="margin-top:12px"><button class="btn ghost" data-step="1" type="button">다시 올리기</button><button class="btn primary" data-step="3" type="button">계속 등록</button></div></section>
<section class="step panel" hidden><div class="center-msg"><div class="big">✅</div><p>5건을 반영했습니다(갱신 3, 신규 2). 등록자와 일시가 기록되었습니다.</p><a class="btn primary" href="SCR-A-04.html">상품 목록</a></div></section>''')
files['SCR-A-05'] = admin('SCR-A-05', '문의 이력', '<h1>문의 이력</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">비판매물질 문의(조회만). 회신은 사이트 밖에서 담당자가 직접 합니다.</p><div id="g"></div>')
files['SCR-A-05-1'] = files['SCR-A-05'].replace('data-screen="SCR-A-05" data-title="문의 이력"', 'data-screen="SCR-A-05-1" data-title="문의자 상세 팝업" data-open="user"')
files['SCR-A-06'] = admin('SCR-A-06', '회원 목록', '<h1>회원 목록</h1><div id="g"></div>')
files['SCR-A-07'] = admin('SCR-A-07', '공지 관리', '<h1>공지 관리</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">공지는 기간 없이 공지사항 게시판에 계속 남습니다. 팝업으로 띄울 때만 팝업 기간(기본 3일)을 정합니다.</p><div id="g"></div>')
files['SCR-A-08'] = admin('SCR-A-08', '참조권 구매신청서 양식 관리', '''<h1>참조권 구매신청서 양식 관리</h1><div class="tabs" id="ftabs"><button class="on" type="button">화산협 양식</button><button type="button">티오이십일 양식</button></div>
<div class="two"><div class="panel"><h2>양식 정보 <span class="tag blue" id="f-ver"></span></h2><dl class="kv"><dt>적용 대상</dt><dd id="f-use"></dd><dt>원본 파일</dt><dd><span id="f-file"></span><br><label class="btn sm ghost" style="margin-top:6px">원본 올리기 (docx·hwp)<input type="file" id="f-up" accept=".docx,.hwp" hidden></label></dd></dl></div>
<div class="panel"><h2>워터마크</h2><div class="wm-prev"><span id="f-wm"></span></div><p class="muted" style="font-size:13px;margin:6px 0"><span id="f-wmname"></span></p><label class="btn sm ghost">이미지 바꾸기<input type="file" id="f-wmup" accept=".png,.jpg,.svg" hidden></label></div></div>
<div class="panel"><h2>본문 <small class="muted">Word에서 작성한 내용을 복사해 붙여 넣으면 표·서식이 그대로 들어갑니다</small></h2><div class="inline" style="margin-bottom:8px;max-width:420px"><select class="field" id="f-ins"><option value="">입력 항목 자리 넣기…</option><option>{{업체명}}</option><option>{{주소}}</option><option>{{대표이사}}</option><option>{{선임번호}}</option><option>{{계약일}}</option><option>{{물질}}</option><option>{{구매동의}}</option><option>{{별지2}}</option><option>{{물질별문구}}</option></select></div>
<div class="editor" id="f-body" contenteditable="true" aria-label="참조권 구매신청서 본문"></div>
<div class="btns end" style="margin-top:12px"><button class="btn" type="button" id="f-prev">미리보기</button><button class="btn primary" id="f-save" type="button">저장 (새 버전)</button></div></div>
<div class="panel"><h2>구매자 입력 항목 <small class="muted">구매자가 신청서 화면에서 채울 칸과 자동으로 채울 값</small></h2><div id="f-fields"></div></div>
<div class="panel"><h2>버전 이력 <small class="muted">이미 발급한 신청서는 발급 당시 버전을 유지</small></h2><ul class="timeline" id="f-hist"></ul></div>''')
files['SCR-A-13'] = admin('SCR-A-13', '판매자 정보 관리', '''<h1>판매자 정보 관리</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">판매자(티오이십일) 회사 정보입니다. 견적서의 공급자 정보·하단 회사 정보와 사이트 하단 회사 정보에 함께 쓰입니다. 수정은 본부장/팀장만 할 수 있고, 이미 발급한 견적서는 발급 당시 정보를 그대로 둡니다.</p>
<form id="sform"><div class="two"><div class="panel"><h2>회사 정보</h2><div class="form" style="grid-template-columns:120px 1fr">
<label class="req">법인명</label><input id="s-co"><label class="req">사업자등록번호</label><input id="s-bizno" placeholder="000-00-00000"><label class="req">대표자</label><input id="s-ceo">
<label>우편번호</label><input id="s-zip" style="max-width:140px"><label class="req">주소1</label><input id="s-addr1" placeholder="도로명주소"><label>주소2</label><input id="s-addr2" placeholder="상세주소 (견적서에 2줄째로 표시)"><label class="req">대표 전화</label><input id="s-tel"><label>팩스</label><input id="s-fax"><label>대표 이메일</label><input id="s-email" type="email"><label>홈페이지</label><input id="s-url"></div></div>
<div class="panel"><h2>로고·직인</h2><div class="imgset"><div><div class="imgbox"><img id="s-logo" alt="로고"></div><label class="btn sm ghost">로고 바꾸기<input type="file" accept="image/png,image/jpeg" hidden data-img="#s-logo"></label><small class="muted">견적서 하단 · PNG(배경 투명) 권장</small></div>
<div><div class="imgbox"><img id="s-seal" alt="직인"></div><label class="btn sm ghost">직인 바꾸기<input type="file" accept="image/png" hidden data-img="#s-seal"></label><small class="muted">견적서 대표자 옆 · PNG(배경 투명)</small></div></div></div></div>
<div class="actions"><button class="btn primary">저장</button></div></form>
<div class="panel" style="margin-top:12px"><h2>변경 이력</h2><div id="s-hist"></div></div>''')
files['SCR-A-12'] = admin('SCR-A-12', '견적서 양식 관리', '''<h1>견적서 양식 관리</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">물질별·통합 견적서에 공통으로 들어가는 정보입니다. 표 배치는 2가지로 고정이고, 물질별 안내 문구는 상품 등록의 '견적서 비고'에서 넣습니다.</p>
<form id="qform"><div class="two"><div class="panel"><h2>공급자 정보 <a class="btn sm ghost" href="SCR-A-13.html" style="float:right">판매자 정보 관리에서 수정</a></h2><p class="muted" style="font-size:13px;margin:0 0 8px">견적서 공급자 정보와 하단 회사 정보는 판매자 정보 관리(SCR-A-13)에 등록한 값을 그대로 씁니다.</p><div id="q-seller"></div></div>
<div class="panel"><h2>견적 조건</h2><div class="form" style="grid-template-columns:120px 1fr"><label>용역기간</label><input id="q-term"><label>대금지불조건</label><input id="q-pay"><label>견적유효기간</label><input id="q-valid"><label>담당자 정보</label><span class="muted" style="font-size:13px">상품마다 지정한 담당자(이름·연락처·이메일)가 자동으로 들어갑니다.</span></div></div></div>
<div class="two"><div class="panel"><h2>전자수입인지(행정수수료) <small class="muted">물질 1개당, 회원 기업 구분 기준</small></h2><div class="form" style="grid-template-columns:140px 1fr"><label>중소기업(소기업)</label><input id="q-sts" inputmode="numeric"><label>중소기업(중기업)</label><input id="q-stm" inputmode="numeric"><label>대기업(중견기업)</label><input id="q-stl" inputmode="numeric"></div><p class="muted" style="font-size:12px;margin:8px 0 0">금액이 바뀌면 여기서 고칩니다. 다음에 발급하는 견적서부터 적용됩니다.</p></div>
<div class="panel"><h2>공통 비고</h2><textarea class="field" id="q-notes" style="min-height:120px"></textarea></div></div>
<div class="btns end"><button class="btn" type="button" data-qprev="one">물질별 견적서 미리보기</button><button class="btn" type="button" data-qprev="all">통합 견적서 미리보기</button><button class="btn primary">저장</button></div></form>''')
files['SCR-A-09'] = admin('SCR-A-09', '수신메일 조회', '<h1>수신메일 조회</h1><div id="g"></div>')
files['SCR-A-10'] = admin('SCR-A-10', '관리자 계정 관리', '<h1>관리자 계정 관리</h1><p class="note" id="lead-note" hidden>계정 추가·수정·삭제는 본부장/팀장만 할 수 있습니다. 상단 [권한 바꿔 보기]로 확인해 보세요.</p><div id="g"></div>')
files['SCR-A-11'] = admin('SCR-A-11', '감사로그', '<h1>감사로그</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">관리자와 회원의 로그인, 메뉴 접근, 주요 행위(등록·수정·삭제·다운로드·업로드·담당자 변경 등), 메일 발송 내역을 기록합니다. 기록은 수정·삭제할 수 없습니다.</p><div id="g"></div>')

for sid, html in files.items():
    open(os.path.join(ROOT, sid + '.html'), 'w', encoding='utf-8').write(html)

# ---- 목록 페이지
groups = [
    ('공통·비회원 (P)', [('SCR-P-01', '메인(검색)', 'B안 C1 블루, 처음 접속 시 공지 팝업'), ('SCR-P-02', '검색 결과', '여러 CAS(;) 최대 5개, 상세 보기'), ('SCR-P-02-1', '로그인 안내 팝업', '비회원이 상세를 누를 때'), ('SCR-P-03', '공지 팝업', '목업은 1개 표시(운영 시 최대 8개, 바둑판식)'), ('SCR-P-04', '이용약관', ''), ('SCR-P-05', '개인정보처리방침', ''), ('SCR-P-06', '공지사항 목록', '3일간 New'), ('SCR-P-06-1', '공지사항 상세', '')]),
    ('회원 (M)', [('SCR-M-01', '로그인', ''), ('SCR-M-02', '회원가입', '약관 전문 동의 → 기업(주소 검색) → 담당자(아이디 중복·비밀번호 규칙·회사 이메일) → 완료'), ('SCR-M-02-1', '주소 검색 팝업', '도로명주소 API 검색 → 우편번호·주소 자동 입력'), ('SCR-M-03', '아이디·비밀번호 찾기', ''), ('SCR-M-04', '물질 상세 팝업', '톤수·선택 항목 → 항목별 금액 → 견적 카트'), ('SCR-M-04-1', '문의 완료 안내', '비판매물질'), ('SCR-M-05', '견적 카트', '통합 / 물질별 견적서'), ('SCR-M-05-1', '견적서 보기', '물질별 / 통합 양식, 원화 환산'), ('SCR-M-06', '참조권 구매신청서 작성', '필수 검사, 문서번호 버전'), ('SCR-M-07', '마이페이지 – 구매목록', '업로드 대기 안내, 목록에서 바로 날인본 업로드'), ('SCR-M-07-1', '구매건 자세히 보기', '날인본 업로드, 취소'), ('SCR-M-07-2', '업로드 완료 안내', ''), ('SCR-M-07-3', '날인본 업로드 팝업', '구매목록·PDF 다운로드 직후에서 바로 열림'), ('SCR-M-08', '내 정보', '수정, 비밀번호, 탈퇴')]),
    ('관리자 (A)', [('SCR-A-01', '관리자 로그인', ''), ('SCR-A-01-1', '관리자 아이디·비밀번호 찾기', '회사 이메일로 발송'), ('SCR-A-02', '구매요청 관리', '상태(접수완료/취소), 담당자 바로 변경, 정산 엑셀'), ('SCR-A-02-1', '구매요청 상세', '신청서·날인본, 담당자 지정'), ('SCR-A-03', '견적발급 이력', '재출력'), ('SCR-A-04', '상품 목록', '화산협 구분, 상태, [수정]으로 판매중지·삭제'), ('SCR-A-04-1', '상품 등록·수정', '[별지 2] 항목별 통화·가격, 견적서 비고'), ('SCR-A-04-2', '엑셀 일괄 등록', '갱신·신규 확인'), ('SCR-A-04-3', '가격 변동 이력 팝업', ''), ('SCR-A-05', '문의 이력', '문의자 누르면 상세'), ('SCR-A-05-1', '문의자 상세 팝업', ''), ('SCR-A-06', '회원 목록', '탈퇴 필터'), ('SCR-A-07', '공지 관리', '첨부파일, 팝업 기간 기본 3일'), ('SCR-A-08', '참조권 구매신청서 양식 관리', '화산협·티오이십일 양식, 워터마크'), ('SCR-A-12', '견적서 양식 관리', '견적 조건, 전자수입인지 금액, 공통 비고'), ('SCR-A-13', '판매자 정보 관리', '법인명·사업자번호·대표자·주소·연락처, 로고·직인, 변경 이력'), ('SCR-A-09', '수신메일 조회', ''), ('SCR-A-10', '관리자 계정 관리', '권한, 삭제(본부장/팀장만)'), ('SCR-A-11', '감사로그', '로그인·메뉴 접근·행위·메일 발송 기록')]),
]
rows = ''
for g, items in groups:
    rows += f'<h2>{g}</h2><table><thead><tr><th>화면 ID</th><th>화면명</th><th>내용</th></tr></thead><tbody>' + ''.join(f'<tr><td><a href="{s}.html">{s}</a></td><td><a href="{s}.html">{n}</a></td><td class="muted">{d}</td></tr>' for s, n, d in items) + '</tbody></table>'
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>전체 목업 | LOA 참조권 구매</title><link rel="stylesheet" href="../assets/style.css?v={V}"></head>
<body class="index c-blue"><main class="wrap">
<div style="background:#fef3c7;color:#78350f;border:1px solid #fcd34d;border-radius:8px;padding:10px 14px;margin:0 0 16px;font-size:14px;line-height:1.6"><b>보관용 목업</b> · 2026-12-19 이후로는 고치지 않습니다. 화면 모양과 기능의 기준은 테스트 앱입니다. → <a href="../app/" style="font-weight:700">테스트 앱 열기</a></div>
<h1>LOA 참조권 구매 – 전체 화면 목업 <small style="font-size:14px;color:#64748b">B안 · C1 블루</small></h1>
<p style="color:#64748b">요구사항 분석서 v1.0 기준 40개 화면 · 예시 데이터이며 실제 저장·메일 발송은 하지 않습니다.</p>
<ul style="color:#334155;font-size:14px;line-height:1.8">
<li>시작: <a href="SCR-P-01.html">구매자 메인</a> · <a href="SCR-A-01.html">관리자 로그인</a></li>
<li>오른쪽 아래 표시줄에서 <b>비회원/회원</b> 보기를 바꿀 수 있습니다. 관리자 화면은 상단 <b>권한 바꿔 보기</b>로 본부장/팀장·실무 담당자 화면을 비교합니다.</li>
<li>팝업 화면(로그인 안내, 상세, 문의 완료, 견적서, 업로드 완료)은 부모 화면 위에 뜬 상태로 엽니다.</li>
<li>디자인 비교용 이전 목업: <a href="../index.html">메인 A안·B안 색상 비교</a></li></ul>
{rows}
</main></body></html>
''')
print(len(files), 'pages')
