(function () { // 2026-12-19부터 목업은 보관용: 맨 위에 안내 띠 (최신은 테스트 앱)
  var d = document.createElement("div"); d.className = "archived-bar";
  d.setAttribute("style", "background:#fef3c7;color:#78350f;border-bottom:1px solid #fcd34d;padding:8px 16px;font-size:14px;text-align:center;line-height:1.5;position:relative;z-index:50");
  d.innerHTML = "<b>보관용 목업</b> · 2026-12-19 이후로는 고치지 않습니다. 최신 화면과 기능은 <a href=\"../app/\" style=\"color:#1d4ed8;font-weight:700\">테스트 앱</a>에서 확인하세요.";
  document.body.insertBefore(d, document.body.firstChild);
})();
// LOA 참조권 구매 목업 공통 스크립트 (예시 데이터, 실제 처리 없음)
(function () {
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return store._m[k] || null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { store._m[k] = v; } },
    _m: {}
  };
  var body = document.body;
  var screen = body.dataset.screen || "";
  var title = body.dataset.title || "";
  var isMember = store.get("mock.member") === "1";

  // 예시 공지 (작성일은 오늘 기준 며칠 전으로 계산해서 New 표시를 볼 수 있게 함)
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function daysAgo(n) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  var NOTICES = [
    { id: 10, ago: 0, popup: true, target: "전체", title: "연말 견적·구매신청 처리 일정 안내", body: "12월 29일부터 31일까지 접수된 구매신청은 1월 2일부터 순서대로 연락드립니다.", files: [{ n: "연말_처리일정.pdf", sz: "182KB" }] },
    { id: 9, ago: 1, popup: true, target: "전체", title: "신규 판매물질 등록 안내", body: "판매물질 5종이 새로 등록되었습니다. 물질명이나 CAS 번호로 검색해 확인해 주세요." },
    { id: 8, ago: 2, popup: true, target: "회원", title: "참조권 구매신청서 양식 변경 안내 (회원 대상)", body: "통화별 참조권 구매신청서 양식이 일부 변경되었습니다. 이전에 내려받은 신청서는 다시 작성해 주세요.", files: [{ n: "참조권 구매신청서_변경내역.pdf", sz: "96KB" }] },
    { id: 7, ago: 3, popup: true, target: "전체", title: "견적서 원화 환산 표시 안내", body: "견적서에 원래 통화와 함께 발행일 기준 원화 환산 금액이 표시됩니다." },
    { id: 6, ago: 4, popup: true, target: "전체", title: "시스템 점검 안내", body: "12월 24일 02:00 ~ 04:00 시스템 점검으로 사이트 이용이 잠시 중단됩니다." },
    { id: 5, ago: 5, popup: true, target: "전체", title: "날인본 업로드 방법 안내", body: "마이페이지 > 구매목록 > 자세히 보기에서 날인한 참조권 구매신청서 스캔본을 올려 주세요." },
    { id: 4, ago: 6, popup: true, target: "전체", title: "비판매물질 문의 안내", body: "비판매물질은 상세 화면에서 톤수를 고르고 [문의하기]를 누르면 담당자가 연락드립니다." },
    { id: 3, ago: 7, popup: true, target: "전체", title: "회원가입 시 사업자등록증 첨부 안내", body: "회원가입 때 사업자등록증 파일을 함께 올려 주세요. 참조권 구매신청서 작성에 사용됩니다." },
    { id: 2, ago: 8, popup: true, target: "전체", title: "연락처 변경 안내", body: "K-REACH 담당 부서 대표 연락처가 변경되었습니다. 바닥글의 연락처를 확인해 주세요." },
    { id: 1, ago: 20, popup: false, target: "전체", title: "LOA 참조권 구매 사이트 오픈 안내", body: "LOA 참조권 구매 사이트를 오픈했습니다. 회원가입 후 금액 확인과 견적서 발급을 이용할 수 있습니다." }
  ];
  NOTICES.forEach(function (n) { n.date = ymd(daysAgo(n.ago)); n.isNew = n.ago < 3; n.files = n.files || []; n.popEnd = ymd(daysAgo(n.ago - 3)); n.popOn = n.popup && n.ago < 3; });
  window.fileLinks = function (files) { return files.length ? '<ul class="att">' + files.map(function (f) { return '<li><a href="#" onclick="alert(\'목업: ' + f.n + ' 파일을 내려받습니다.\');return false">📎 ' + f.n + "</a><small>" + f.sz + "</small></li>"; }).join("") + "</ul>" : ""; };
  var visibleNotices = NOTICES.filter(function (n) { return n.target === "전체" || isMember; });
  var hasNew = visibleNotices.some(function (n) { return n.isNew; });
  window.MOCK_NOTICES = visibleNotices;

  // 머리글
  var head = document.getElementById("site-head");
  if (head) {
    var right = isMember
      ? '<span class="member">홍길동 · 예시화학(주)</span><a href="SCR-M-07.html">마이페이지</a><a href="#" data-act="logout">로그아웃</a>'
      : '<a href="SCR-M-01.html">로그인</a><a href="SCR-M-02.html">회원가입</a>';
    head.className = "site-head";
    head.innerHTML =
      '<div class="wrap"><a class="logo" href="' + (body.dataset.home || "SCR-P-01.html") + '" aria-label="LOAHUB LOA 참조권 구매 홈">' +
      '<svg class="brand-icon" viewBox="-22 -24 44 48" aria-hidden="true"><polygon class="bi-line" points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10" fill="none" stroke-width="3.2" stroke-linejoin="round"/><g class="bi-line" stroke-width="2.4"><line x1="0" y1="0" x2="0" y2="-20"/><line x1="0" y1="0" x2="17.3" y2="10"/><line x1="0" y1="0" x2="-17.3" y2="10"/></g><circle class="bi-core" r="6"/><circle class="bi-node" cx="0" cy="-20" r="4"/><circle class="bi-node" cx="17.3" cy="10" r="4"/><circle class="bi-node" cx="-17.3" cy="10" r="4"/></svg><span class="brand"><b>LOA</b>HUB</span><span class="svc">LOA 참조권 구매</span></a>' +
      '<nav class="head-nav" aria-label="주요 메뉴"><a class="notice-link" href="SCR-P-06.html">공지사항' + (hasNew ? '<span class="new-badge" aria-label="새 공지">New</span>' : "") + "</a>" + (isMember ? '<a class="cart-link" href="SCR-M-05.html"><svg class="cart-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2l1.6-6.8H6.1"/></svg>견적 카트 <span class="cart-count">2</span></a>' : "") + right + "</nav></div>";
  }

  // 바닥글
  var foot = document.getElementById("site-foot");
  if (foot) {
    foot.className = "site-foot";
    foot.innerHTML =
      '<div class="wrap"><div class="foot-logo"><img src="' + (body.dataset.assets || "../assets") + '/img/logo-to21-footer.png" alt="티오이십일" width="76" height="26"></div><div>' +
      '<nav class="foot-links" aria-label="바닥글 메뉴"><a href="https://www.to21.co.kr/" target="_blank" rel="noopener">기업소개</a><a href="SCR-P-05.html">개인정보처리방침</a><a href="SCR-P-04.html">이용약관</a></nav>' +
      '<div class="foot-info"><p><span>06631 서울시 서초구 서초대로 350, 2층(서초동, 동아빌라트)</span><span class="sep"> </span><span>Tel. 82-2-6005-1200</span><span class="sep"> </span><span>Fax. 82-2-6005-1299</span></p>' +
      "<p>COPYRIGHT ⓒ TO21. ALL RIGHTS RESERVED.</p></div></div></div>";
  }

  // 목업 표시줄: 화면 ID, 비회원/회원 전환, 화면 목록
  var bar = document.createElement("div");
  bar.className = "mock-bar";
  bar.innerHTML =
    "<b>" + screen + "</b><span>" + title + "</span>" +
    '<button type="button" data-view="0" aria-pressed="' + !isMember + '">비회원</button>' +
    '<button type="button" data-view="1" aria-pressed="' + isMember + '">회원</button>' +
    '<button type="button" data-act="popreset" title="오늘 하루 보지 않기를 지우고 팝업을 다시 띄웁니다">팝업 다시</button>' +
    '<a href="' + (body.dataset.index || "../index.html") + '">화면 목록</a>';
  body.appendChild(bar);

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-view],[data-act],[data-q]");
    if (!t) return;
    if (t.dataset.view) { store.set("mock.member", t.dataset.view); location.reload(); }
    else if (t.dataset.act === "logout") { e.preventDefault(); store.set("mock.member", "0"); location.reload(); }
    else if (t.dataset.act === "popreset") { NOTICES.forEach(function (n) { store.set("mock.notice.hide." + n.id, ""); }); location.reload(); }
    else if (t.dataset.q) { e.preventDefault(); go(t.dataset.q); }
  });

  // 검색
  function go(q) { location.href = "SCR-P-02.html?q=" + encodeURIComponent(q); }
  var form = document.getElementById("search-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = form.q.value.trim();
      var msg = document.getElementById("search-msg");
      if (!q) { msg.textContent = "CAS 번호나 물질명을 입력해 주세요."; form.q.focus(); return; }
      var parts = q.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
      if (parts.length > 5) { msg.textContent = "CAS 번호는 한 번에 최대 5개까지 입력할 수 있습니다. (지금 " + parts.length + "개)"; form.q.focus(); return; }
      msg.textContent = "";
      go(q);
    });
  }

  // 공지 팝업 (SCR-P-03): 처음 접속 시 게시 중인 팝업 공지를 모두 띄우고, 겹치지 않게 바둑판식으로 놓음
  var layer = document.getElementById("notice-layer");
  var today = ymd(new Date());
  if (layer) {
    // 실제 운영: 최대 8개(같은 크기, 바둑판식, 8개 초과 시 오래된 공지부터 제외). 목업에서는 1개만 띄움.
    var MAX_POPUPS = 1;
    var pops = visibleNotices.filter(function (n) { return n.popOn && store.get("mock.notice.hide." + n.id) !== today; }).slice(0, MAX_POPUPS);
    layer.innerHTML = pops.map(function (n) {
      return '<section class="notice" role="dialog" aria-labelledby="np' + n.id + '" data-id="' + n.id + '">' +
        '<h2 id="np' + n.id + '">' + n.title + "</h2>" +
        '<div class="body"><p>' + n.body + "</p>" + window.fileLinks(n.files) + "</div>" +
        '<div class="foot"><button type="button" data-n="today">오늘 하루 보지 않기</button><button type="button" data-n="close">닫기</button></div></section>';
    }).join("");
    // 개수에 맞춰 열 수를 정함: 4개 이하는 한 줄, 5~8개는 두 줄(위아래 같은 개수에 가깝게)
    function layout() {
      var n = layer.children.length;
      layer.style.setProperty("--cols", n <= 4 ? Math.max(n, 1) : Math.ceil(n / 2));
      layer.hidden = n === 0;
    }
    layout();
    layer.addEventListener("click", function (e) {
      var b = e.target.closest("[data-n]");
      if (!b) return;
      var box = b.closest(".notice");
      if (b.dataset.n === "today") store.set("mock.notice.hide." + box.dataset.id, today);
      box.remove();
      layout();
    });
  }
})();
