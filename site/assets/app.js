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

  // 머리글
  var head = document.getElementById("site-head");
  if (head) {
    var right = isMember
      ? '<span class="member">홍길동 · 예시화학(주)</span><a href="SCR-M-07.html">마이페이지</a><a href="#" data-act="logout">로그아웃</a>'
      : '<a href="SCR-M-01.html">로그인</a><a href="SCR-M-02.html">회원가입</a>';
    head.className = "site-head";
    head.innerHTML =
      '<div class="wrap"><a class="logo" href="' + (body.dataset.home || "SCR-P-01.html") + '" aria-label="LOAHUB LOA 참조권 구매 홈">' +
      '<svg class="brand-icon" viewBox="-22 -24 44 48" aria-hidden="true"><polygon points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10" fill="none" stroke="#0d6b63" stroke-width="3.2" stroke-linejoin="round"/><g stroke="#0d6b63" stroke-width="2.4"><line x1="0" y1="0" x2="0" y2="-20"/><line x1="0" y1="0" x2="17.3" y2="10"/><line x1="0" y1="0" x2="-17.3" y2="10"/></g><circle r="6" fill="#0d6b63"/><circle cx="0" cy="-20" r="4" fill="#2bb3a3"/><circle cx="17.3" cy="10" r="4" fill="#2bb3a3"/><circle cx="-17.3" cy="10" r="4" fill="#2bb3a3"/></svg><span class="brand"><b>LOA</b>HUB</span><span class="svc">LOA 참조권 구매</span></a>' +
      '<nav class="head-nav" aria-label="주요 메뉴"><a class="cart-link" href="SCR-M-05.html" data-act="cart">장바구니 <span class="cart-count">' + (isMember ? 2 : 0) + "</span></a>" + right + "</nav></div>";
  }

  // 바닥글
  var foot = document.getElementById("site-foot");
  if (foot) {
    foot.className = "site-foot";
    foot.innerHTML =
      '<div class="wrap"><div class="foot-logo"><img src="' + (body.dataset.assets || "../assets") + '/img/logo-to21-footer.png" alt="티오이십일" width="76" height="26"></div><div>' +
      '<nav class="foot-links" aria-label="바닥글 메뉴"><a href="#" data-act="company">기업소개</a><a href="SCR-P-05.html">개인정보처리방침</a><a href="SCR-P-04.html">이용약관</a></nav>' +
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
    '<a href="' + (body.dataset.index || "../index.html") + '">화면 목록</a>';
  body.appendChild(bar);

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-view],[data-act],[data-q]");
    if (!t) return;
    if (t.dataset.view) { store.set("mock.member", t.dataset.view); location.reload(); }
    else if (t.dataset.act === "logout") { e.preventDefault(); store.set("mock.member", "0"); location.reload(); }
    else if (t.dataset.act === "cart" && !isMember) { e.preventDefault(); location.href = "SCR-P-02-1.html?from=cart"; }
    else if (t.dataset.act === "company") { e.preventDefault(); alert("목업: 회사 홈페이지(기업소개)를 새 창으로 엽니다."); }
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
      msg.textContent = "";
      go(q);
    });
  }

  // 공지 팝업 (SCR-P-03 예시 1건)
  var layer = document.getElementById("notice-layer");
  var today = new Date().toISOString().slice(0, 10);
  if (layer && store.get("mock.notice.hide") !== today) {
    layer.innerHTML =
      '<section class="notice" role="dialog" aria-labelledby="n1"><h2 id="n1">[공지] 연말 견적 문의 안내</h2>' +
      '<div class="body">예시 공지입니다. 12월 29일 ~ 31일에 접수된 구매신청은 1월 2일부터 순서대로 연락드립니다.<br><small style="color:#5d6573">공개 대상: 전체 · 게시 기간: 2026-12-17 ~ 2026-12-31</small></div>' +
      '<div class="foot"><button type="button" data-n="today">오늘 하루 보지 않기</button><button type="button" data-n="close">닫기</button></div></section>';
    layer.addEventListener("click", function (e) {
      var b = e.target.closest("[data-n]");
      if (!b) return;
      if (b.dataset.n === "today") store.set("mock.notice.hide", today);
      layer.innerHTML = "";
    });
  }
})();
