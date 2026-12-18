// LOA 참조권 구매 전체 목업 (예시 데이터, 실제 저장·발송 없음)
(function () {
  var body = document.body;
  var PAGE = body.dataset.screen || "";
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var isMember = (function () { try { return localStorage.getItem("mock.member") === "1"; } catch (e) { return false; } })();
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function qs(k) { return new URLSearchParams(location.search).get(k); }
  function num(n) { return Number(n).toLocaleString("ko-KR"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function ymdCompact() { return today().replace(/-/g, ""); }

  // ---------- 예시 데이터 ----------
  var BANDS = ["1~10톤", "10~100톤", "100~1,000톤", "1,000톤 이상"];
  var FX = { EUR: 1450, USD: 1350, date: today() }; // 예시 환율
  var M = [
    { id: 1, name: "니켈", en: "Nickel", cas: "7440-02-0", ke: "KE-예시0001", max: 3, sale: true, cur: "KRW", prices: [3000000, 6500000, 12000000, 21000000], owner: "김담당", status: "판매중" },
    { id: 2, name: "톨루엔", en: "Toluene", cas: "108-88-3", ke: "KE-예시0002", max: 3, sale: true, cur: "EUR", prices: [2100, 4200, 8800, 15500], owner: "이담당", status: "판매중" },
    { id: 3, name: "벤젠", en: "Benzene", cas: "71-43-2", ke: "KE-예시0003", max: 2, sale: false, cur: "KRW", prices: [], owner: "박담당", status: "판매중" },
    { id: 4, name: "포름알데히드", en: "Formaldehyde", cas: "50-00-0", ke: "KE-예시0004", max: 2, sale: true, cur: "USD", prices: [1800, 3600, 7400], owner: "김담당", status: "판매중" },
    { id: 5, name: "메탄올", en: "Methanol", cas: "67-56-1", ke: "KE-예시0005", max: 3, sale: false, cur: "KRW", prices: [], owner: "이담당", status: "판매중" },
    { id: 6, name: "크실렌", en: "Xylene", cas: "1330-20-7", ke: "KE-예시0006", max: 1, sale: true, cur: "KRW", prices: [2500000, 5200000], owner: "박담당", status: "판매중" },
    { id: 7, name: "황산", en: "Sulfuric acid", cas: "7664-93-9", ke: "KE-예시0007", max: 3, sale: true, cur: "EUR", prices: [1900, 3900, 7600, 13800], owner: "김담당", status: "판매중지" },
    { id: 8, name: "염화수소", en: "Hydrogen chloride", cas: "7647-01-0", ke: "KE-예시0008", max: 2, sale: false, cur: "KRW", prices: [], owner: "이담당", status: "판매중" }
  ];
  function mById(id) { return M.filter(function (m) { return m.id === +id; })[0]; }
  function maxTon(m) { return BANDS[m.max]; }
  function curLabel(c) { return c === "KRW" ? "원" : c === "EUR" ? "유로" : "달러"; }
  function money(v, c) { return c === "KRW" ? num(v) + "원" : (c === "EUR" ? "€" : "$") + num(v); }
  function toKRW(v, c) { return c === "KRW" ? v : Math.round(v * FX[c]); }
  function template(c) { return c === "KRW" ? "원화 양식" : c === "EUR" ? "원화+유로 양식" : "원화+달러 양식"; }
  var ME = { name: "홍길동", company: "예시화학(주)", ceo: "김대표", bizno: "123-45-67890", addr: "서울시 ○○구 ○○로 123", phone: "010-0000-0000", email: "user@example.com", id: "hong01" };

  // 견적 카트
  var cart = store.get("full.cart", null);
  if (!cart) { cart = [{ mid: 1, band: 1 }, { mid: 2, band: 0, done: true }]; store.set("full.cart", cart); }
  function saveCart() { store.set("full.cart", cart); var c = $(".cart-count"); if (c) c.textContent = cart.length; }
  // 날인본을 올리면(접수완료) 견적 카트 품목에 '신청 완료' 표시, 취소하면 표시 해제 (FR-59)
  function markCart(mid, band, on) { for (var i = 0; i < cart.length; i++) { var c = cart[i]; if (c.mid === mid && c.band === band && !!c.done !== on) { if (on) c.done = true; else delete c.done; saveCart(); return; } } }
  var cc = $(".cart-count"); if (cc) cc.textContent = cart.length;

  // ---------- 공통 UI ----------
  function modal(title, html, foot, wide) {
    var back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = '<div class="modal' + (wide ? " wide" : "") + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2><button class="x" type="button" aria-label="닫기">×</button></header><div class="mbody">' + html + "</div>" + (foot ? "<footer>" + foot + "</footer>" : "") + "</div>";
    document.body.appendChild(back);
    function close() { back.remove(); }
    back.addEventListener("click", function (e) { if (e.target === back || e.target.closest(".x,[data-close]")) close(); });
    back.close = close;
    return back;
  }
  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;left:50%;top:84px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 18px;border-radius:8px;z-index:80;font-size:14px;box-shadow:0 8px 20px rgba(0,0,0,.25)";
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  // 그리드: 정렬(머리글 클릭), 빠른 찾기, 건수 표시
  function grid(el, cols, rows, opt) {
    opt = opt || {};
    var state = { key: null, dir: 1, q: "", page: 1, size: 20 };
    var pager = opt.pager !== undefined ? opt.pager : (body.classList.contains("admin") && !opt.noFind);
    el.innerHTML = (opt.noFind ? "" : '<div class="grid-tools">' + (opt.tools || "") + '<span class="spacer"></span><input class="field gq" type="search" placeholder="표 안에서 찾기" aria-label="표 안에서 찾기"></div>') +
      '<div class="grid-wrap"><table class="grid"><thead><tr>' + cols.map(function (c, i) { return "<th" + (c.nosort ? "" : ' data-sort="' + i + '"') + ">" + c.label + "</th>"; }).join("") + "</tr></thead><tbody></tbody></table></div>" + (pager ? '<div class="pager-bar"><label>페이지 크기 <select class="psize"><option>10</option><option selected>20</option><option>50</option><option>100</option><option>1000</option></select></label><span class="prange"></span><span class="pnav"><button type="button" data-pg="first" aria-label="처음">|&lsaquo;</button><button type="button" data-pg="prev" aria-label="이전">&lsaquo;</button><span>페이지 <input class="pno" type="number" min="1" value="1" aria-label="페이지 번호"> / <b class="ptotal">1</b></span><button type="button" data-pg="next" aria-label="다음">&rsaquo;</button><button type="button" data-pg="last" aria-label="마지막">&rsaquo;|</button></span></div>' : '<div class="grid-foot"><span class="gcount"></span></div>');
    var tb = $("tbody", el);
    function val(r, c) { return typeof c.v === "function" ? c.v(r) : r[c.key]; }
    function draw() {
      var list = (opt.filter ? rows.filter(opt.filter) : rows.slice()).filter(function (r) {
        if (!state.q) return true;
        return cols.some(function (c) { return String(val(r, c) == null ? "" : val(r, c)).toLowerCase().indexOf(state.q) > -1; });
      });
      if (opt.dateKey) {
        var f = $('[aria-label="시작일"]', el), t = $('[aria-label="종료일"]', el);
        list = list.filter(function (r) { var d = String(r[opt.dateKey]).slice(0, 10); return (!f || !f.value || d >= f.value) && (!t || !t.value || d <= t.value); });
      }
      if (state.key !== null) {
        var c = cols[state.key];
        list.sort(function (a, b) { var x = val(a, c), y = val(b, c); return (x > y ? 1 : x < y ? -1 : 0) * state.dir; });
      }
      var total = list.length, pages = 1, from = 0;
      if (pager) {
        pages = Math.max(1, Math.ceil(total / state.size)); if (state.page > pages) state.page = pages;
        from = (state.page - 1) * state.size; list = list.slice(from, from + state.size);
        $(".prange", el).textContent = total ? (from + 1) + " ~ " + (from + list.length) + " / " + total : "0 / 0";
        $(".pno", el).value = state.page; $(".pno", el).max = pages; $(".ptotal", el).textContent = pages;
        $all("[data-pg]", el).forEach(function (b) { b.disabled = (b.dataset.pg === "first" || b.dataset.pg === "prev") ? state.page <= 1 : state.page >= pages; });
      }
      tb.innerHTML = list.length ? list.map(function (r) {
        return "<tr>" + cols.map(function (c) { return '<td class="' + (c.cls || "") + '">' + (c.render ? c.render(r) : esc(val(r, c))) + "</td>"; }).join("") + "</tr>";
      }).join("") : '<tr><td colspan="' + cols.length + '" class="empty">조건에 맞는 자료가 없습니다.</td></tr>';
      var gc = $(".gcount", el); if (gc) gc.textContent = "총 " + total + "건";
    }
    $all("th[data-sort]", el).forEach(function (th) {
      th.addEventListener("click", function () {
        var k = +th.dataset.sort; state.dir = state.key === k ? -state.dir : 1; state.key = k;
        $all("th", el).forEach(function (t) { t.classList.remove("asc", "desc"); });
        th.classList.add(state.dir === 1 ? "asc" : "desc"); draw();
      });
    });
    var gq = $(".gq", el); if (gq) gq.addEventListener("input", function () { state.q = gq.value.trim().toLowerCase(); state.page = 1; draw(); });
    $all('input[type="date"]', el).forEach(function (d) { d.addEventListener("input", function () { state.page = 1; draw(); }); d.addEventListener("change", function () { state.page = 1; draw(); }); });
    if (pager) {
      $(".psize", el).addEventListener("change", function () { state.size = +this.value; state.page = 1; draw(); });
      $(".pno", el).addEventListener("change", function () { state.page = Math.max(1, +this.value || 1); draw(); });
      $all("[data-pg]", el).forEach(function (b) { b.addEventListener("click", function () { var k = b.dataset.pg; state.page = k === "first" ? 1 : k === "prev" ? state.page - 1 : k === "next" ? state.page + 1 : 1e9; draw(); }); });
    }
    draw();
    return { redraw: function () { state.page = 1; draw(); }, rows: rows };
  }

  // ---------- 구매자: 로그인 안내 / 물질 상세 ----------
  function loginGuide(next) {
    return modal("로그인 후 볼 수 있습니다", '<div class="center-msg"><div class="big">🔒</div><p>물질 상세 정보와 금액은 회원만 볼 수 있습니다.<br>로그인하거나 회원가입을 해 주세요.</p></div>',
      '<a class="btn ghost" href="SCR-M-02.html">회원가입</a><a class="btn primary" href="SCR-M-01.html?next=' + encodeURIComponent(next || location.pathname.split("/").pop() + location.search) + '">로그인</a>');
  }
  function detail(m) {
    if (!isMember) return loginGuide();
    var opts = BANDS.slice(0, m.max + 1).map(function (b, i) {
      var price = m.sale && m.prices[i] != null ? '<span class="price">' + money(m.prices[i], m.cur) + (m.cur !== "KRW" ? ' <small class="muted">(약 ' + num(toKRW(m.prices[i], m.cur)) + "원)</small>" : "") + "</span>" : "";
      return '<label><span><input type="radio" name="band" value="' + i + '"' + (i === 0 ? " checked" : "") + "> " + b + "</span>" + price + "</label>";
    }).join("");
    var mm = modal("물질 상세", '<dl class="kv"><dt>화학물질명</dt><dd>' + esc(m.name) + " <small class=\"muted\">" + esc(m.en) + "</small></dd><dt>CAS 번호</dt><dd>" + m.cas + "</dd><dt>KE 번호</dt><dd>" + m.ke + "</dd><dt>최대 등록톤수</dt><dd>" + maxTon(m) + "</dd></dl>" +
      '<p style="font-weight:700;margin:0 0 8px">등록 톤수 선택</p><div class="tons">' + opts + "</div>" +
      (m.sale ? '<p class="muted" style="font-size:12px;margin-top:10px">' + (m.cur !== "KRW" ? "원화 금액은 " + FX.date + " 예시 환율로 환산한 참고 금액입니다." : "금액은 부가세 별도입니다.") + "</p>" : '<p class="note">이 물질은 문의로 진행합니다. 톤수를 고르고 [문의하기]를 누르면 담당자가 연락드립니다.</p>'),
      m.sale ? '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-act="add">견적 카트에 담기</button>' : '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-act="ask">문의하기</button>');
    mm.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var band = +$("input[name=band]:checked", mm).value;
      if (b.dataset.act === "add") { cart.push({ mid: m.id, band: band }); saveCart(); mm.close(); var t = modal("견적 카트에 담았습니다", "<p>" + esc(m.name) + " · " + BANDS[band] + "</p>", '<button class="btn ghost" data-close>계속 검색</button><a class="btn primary" href="SCR-M-05.html">견적 카트 보기</a>'); }
      else { mm.close(); askDone(m, band); }
    });
    return mm;
  }
  function askDone(m, band) {
    return modal("문의가 접수되었습니다", '<div class="center-msg"><div class="big">✉️</div><p><b>' + esc(m.name) + " (" + m.cas + ") · " + BANDS[band] + "</b></p><p>담당자가 연락드리겠습니다.</p><p class=\"muted\" style=\"font-size:13px\">문의 내용은 K-REACH 대표 메일로 전달되었습니다.</p></div>", '<button class="btn primary" data-close>확인</button>');
  }

  // 비밀번호 규칙: 8~20자, 영문 포함, 숫자 포함, 공백 없음, 아이디와 다르게(아이디를 포함하지 않음)
  function pwCheck(pw, uid) {
    return { len: pw.length >= 8 && pw.length <= 20, alpha: /[A-Za-z]/.test(pw), digit: /[0-9]/.test(pw), space: pw.length > 0 && !/\s/.test(pw), noid: pw.length > 0 && (!uid || pw.toLowerCase().indexOf(uid.toLowerCase()) < 0) };
  }
  function pwOK(r) { return r.len && r.alpha && r.digit && r.space && r.noid; }
  function bindPw(getUid) {
    var p1 = $("[data-pw]"), p2 = $("[data-pw2]"), ul = $(".pw-rules");
    if (!p1) return function () { return true; };
    function upd() {
      var r = pwCheck(p1.value, getUid ? getUid() : ME.id);
      $all("li", ul).forEach(function (li) { li.className = p1.value ? (r[li.dataset.r] ? "ok" : "no") : ""; });
      var m = $("#pw2msg");
      if (m) m.innerHTML = !p2.value ? "" : p2.value === p1.value ? '<span style="color:#16a34a">비밀번호가 일치합니다.</span>' : '<span class="err">비밀번호가 일치하지 않습니다.</span>';
      return pwOK(r) && p2.value === p1.value;
    }
    p1.addEventListener("input", upd); p2.addEventListener("input", upd);
    return function () { var ok = upd(); p1.classList.toggle("invalid", !pwOK(pwCheck(p1.value, getUid ? getUid() : ME.id))); p2.classList.toggle("invalid", p2.value !== p1.value || !p2.value); return ok; };
  }

  // ---------- 화면별 ----------
  var init = {};

  init["SCR-P-02"] = function () {
    var q = (qs("q") || "").trim();
    var f = $("#search-form"); if (f && q) f.q.value = q;
    var parts = q ? q.split(";").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5) : [];
    var list = M.filter(function (m) { return m.status === "판매중"; }).filter(function (m) {
      if (!parts.length) return true;
      return parts.some(function (p) { return m.cas.indexOf(p) > -1 || m.name.indexOf(p) > -1 || m.en.toLowerCase().indexOf(p.toLowerCase()) > -1; });
    });
    if (q && !list.length) list = M.filter(function (m) { return m.status === "판매중"; }); // 목업: 결과가 없으면 전체 예시를 보여줌
    $("#rcount").textContent = q ? "'" + q + "' 검색 결과 " + list.length + "건" : "전체 물질 " + list.length + "건";
    grid($("#results"), [
      { key: "name", label: "화학물질명", render: function (r) { return "<b>" + esc(r.name) + '</b> <small class="muted">' + esc(r.en) + "</small>"; } },
      { key: "cas", label: "CAS 번호" }, { key: "ke", label: "KE 번호" },
      { label: "최대 등록톤수", v: function (r) { return r.max; }, render: function (r) { return maxTon(r); } },
      { label: "", nosort: true, cls: "right", render: function (r) { return '<button class="btn sm primary" data-detail="' + r.id + '">상세 보기</button>'; } }
    ], list, { noFind: true });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-detail]"); if (b) detail(mById(b.dataset.detail)); });
    if (body.dataset.open === "login") loginGuide();
    if (body.dataset.open === "detail") detail(M[0]);
    if (body.dataset.open === "ask") askDone(M[2], 1);
  };

  init["SCR-M-01"] = function () {
    $("#login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!this.uid.value || !this.pw.value) { $("#login-msg").textContent = "아이디와 비밀번호를 입력해 주세요."; return; }
      try { localStorage.setItem("mock.member", "1"); } catch (x) {}
      location.href = qs("next") || "SCR-P-01.html";
    });
  };

  init["SCR-M-02"] = function () {
    var step = 0, secs = $all(".step"), lis = $all(".stepper li"), idChecked = false;
    var pwValid = bindPw(function () { return $("#uid").value.trim(); });
    function show(n) {
      step = n; secs.forEach(function (s, i) { s.hidden = i !== n; });
      lis.forEach(function (l, i) { l.className = i < n ? "done" : i === n ? "on" : ""; }); window.scrollTo(0, 0);
    }
    function valid(sec) {
      var ok = true, msg = "필수 항목(*)을 모두 입력하거나 동의해 주세요.";
      $all("[required]", sec).forEach(function (i) { var bad = i.type === "checkbox" ? !i.checked : !i.value.trim(); i.classList.toggle("invalid", bad); if (bad) ok = false; });
      if (ok && sec.contains($("#uid"))) {
        if (!idChecked) { ok = false; msg = "아이디 중복 확인을 해 주세요."; }
        else if (!pwValid()) { ok = false; msg = "비밀번호 규칙을 모두 지키고, 확인 칸에 같은 비밀번호를 입력해 주세요."; }
        else if (!mailOk) { ok = false; msg = "회사 이메일 인증코드를 확인해 주세요."; }
      }
      $(".err", sec).textContent = ok ? "" : msg;
      return ok;
    }
    // 회사 이메일 인증코드 (FR-60): 5분 유효, 5번 틀리면 새 코드, 재발송 1분 뒤, 하루 5번
    var mailOk = false, sent = 0, fails = 0, expire = 0, cool = 0, tmr = null;
    function etick() {
      var now = Date.now(), left = Math.max(0, Math.round((expire - now) / 1000)), cl = Math.max(0, Math.round((cool - now) / 1000));
      $("#ecode-timer").textContent = mailOk ? "" : expire ? (left ? "남은 시간 " + String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0") : "만료됨") : "";
      $("#code-send").disabled = mailOk || cl > 0; $("#code-send").textContent = cl > 0 ? "다시 받기 (" + cl + "초)" : sent ? "다시 받기" : "인증코드 받기";
    }
    $("#code-send").addEventListener("click", function () {
      var em = $("#email").value.trim(), m = $("#ecode-msg");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.innerHTML = '<span class="err">이메일 주소를 정확히 입력해 주세요.</span>'; return; }
      if (sent >= 5) { m.innerHTML = '<span class="err">오늘은 이 이메일로 인증코드를 5번 받았습니다. 내일 다시 시도해 주세요.</span>'; return; }
      sent++; fails = 0; expire = Date.now() + 300000; cool = Date.now() + 60000;
      $("#ecode").disabled = false; $("#code-ok").disabled = false; $("#ecode").value = ""; $("#ecode").focus();
      m.innerHTML = "<b>" + esc(em) + "</b>로 6자리 인증코드를 보냈습니다. 5분 안에 입력해 주세요. (오늘 " + sent + "/5회 · 목업 코드: 123456)";
      clearInterval(tmr); tmr = setInterval(etick, 1000); etick();
    });
    $("#email").addEventListener("input", function () { if (mailOk) { mailOk = false; $("#ecode-msg").textContent = "이메일이 바뀌어 다시 인증해야 합니다."; } $("#ecode").disabled = true; $("#code-ok").disabled = true; expire = 0; etick(); });
    $("#code-ok").addEventListener("click", function () {
      var m = $("#ecode-msg"), v = $("#ecode").value.trim();
      if (Date.now() > expire) { m.innerHTML = '<span class="err">인증코드가 만료되었습니다. [다시 받기]를 눌러 주세요.</span>'; return; }
      if (v === "123456") { mailOk = true; clearInterval(tmr); $("#ecode").disabled = true; $("#code-ok").disabled = true; etick(); m.innerHTML = '<span style="color:#16a34a">✔ 이메일 인증이 완료되었습니다.</span>'; $(".err", secs[2]).textContent = ""; return; }
      fails++;
      if (fails >= 5) { expire = 0; $("#ecode").disabled = true; $("#code-ok").disabled = true; etick(); m.innerHTML = '<span class="err">인증코드를 5번 틀렸습니다. 새 인증코드를 받아 주세요.</span>'; return; }
      m.innerHTML = '<span class="err">인증코드가 맞지 않습니다. (' + fails + '/5회)</span>';
    });
    var all = $("#agree-all"), each = $all(".agree-c");
    all.addEventListener("change", function () { each.forEach(function (c) { c.checked = all.checked; c.classList.remove("invalid"); }); });
    each.forEach(function (c) { c.addEventListener("change", function () { all.checked = each.every(function (x) { return x.checked; }); }); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]"); if (!b) return;
      var n = +b.dataset.step;
      if (n > step && !valid(secs[step])) return;
      show(n);
    });
    $("#uid").addEventListener("input", function () { idChecked = false; $("#idmsg").textContent = "아이디만 다르면 같은 회사도 가입할 수 있습니다. (예시로 hong01은 이미 쓰는 아이디)"; });
    $("#idcheck").addEventListener("click", function () {
      var v = $("#uid").value.trim(), m = $("#idmsg");
      if (!/^[A-Za-z0-9]{4,20}$/.test(v)) { idChecked = false; m.innerHTML = '<span class="err">아이디는 영문·숫자 4~20자로 입력해 주세요.</span>'; return; }
      if (v.toLowerCase() === "hong01") { idChecked = false; m.innerHTML = '<span class="err">이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.</span>'; return; }
      idChecked = true; m.innerHTML = '<span style="color:#16a34a">사용할 수 있는 아이디입니다.</span>';
    });
    // 주소 검색 (목업: 예시 결과. 실제는 행정안전부 도로명주소 API 결과를 받아 채움)
    var ADDR = [
      { zip: "06631", road: "서울특별시 서초구 서초대로 350 (서초동, 동아빌라트)", jibun: "서울특별시 서초구 서초동 1579-1" },
      { zip: "06632", road: "서울특별시 서초구 서초대로 342 (서초동)", jibun: "서울특별시 서초구 서초동 1577-3" },
      { zip: "13487", road: "경기도 성남시 분당구 판교역로 166 (백현동)", jibun: "경기도 성남시 분당구 백현동 532" },
      { zip: "44776", road: "울산광역시 남구 산업로 ○○ (예시)", jibun: "울산광역시 남구 ○○동 ○○" },
      { zip: "59629", road: "전라남도 여수시 여수산단로 ○○ (예시)", jibun: "전라남도 여수시 ○○동 ○○" }
    ];
    function addrPopup() {
      var mm = modal("주소 검색", '<form id="aq" class="inline"><input class="field" id="akw" placeholder="도로명, 건물명, 지번 (예: 서초대로 350, 판교역로)" autofocus><button class="btn primary">검색</button></form><p class="muted" style="font-size:12px;margin:6px 0 10px">행정안전부 도로명주소 API(주소기반산업지원서비스)로 검색합니다. 목업은 예시 결과를 보여줍니다.</p><div id="ares"></div>', '<button class="btn ghost" data-close>닫기</button>', true);
      function draw(q) {
        var list = ADDR.filter(function (a) { return !q || (a.road + a.jibun).replace(/\s/g, "").indexOf(q.replace(/\s/g, "")) > -1; });
        if (q && !list.length) list = ADDR;
        $("#ares", mm).innerHTML = '<div class="grid-wrap"><table class="grid"><thead><tr><th>우편번호</th><th>도로명주소 / 지번주소</th><th></th></tr></thead><tbody>' + list.map(function (a, i) { return "<tr><td>" + a.zip + '</td><td class="wrap"><b>' + a.road + '</b><br><small class="muted">[지번] ' + a.jibun + '</small></td><td><button class="btn sm primary" data-pick="' + ADDR.indexOf(a) + '" type="button">선택</button></td></tr>'; }).join("") + "</tbody></table></div>";
      }
      draw("");
      $("#aq", mm).addEventListener("submit", function (e) { e.preventDefault(); draw($("#akw", mm).value.trim()); });
      mm.addEventListener("click", function (e) { var b = e.target.closest("[data-pick]"); if (!b) return; var a = ADDR[+b.dataset.pick]; $("#zip").value = a.zip; $("#addr1").value = a.road; $("#zip").classList.remove("invalid"); $("#addr1").classList.remove("invalid"); mm.close(); $("#addr2").focus(); });
      return mm;
    }
    $("#addr-btn").addEventListener("click", addrPopup);
    $("#zip").addEventListener("click", addrPopup); $("#addr1").addEventListener("click", addrPopup);
    show(body.dataset.open === "addr" ? 1 : 0);
    if (body.dataset.open === "addr") addrPopup();
  };

  init["SCR-M-03"] = function () {
    $all(".tabs button").forEach(function (t) { t.addEventListener("click", function () { $all(".tabs button").forEach(function (x) { x.classList.toggle("on", x === t); }); $all(".tabpane").forEach(function (p) { p.hidden = p.id !== t.dataset.tab; }); }); });
    $all(".find-form").forEach(function (f) { f.addEventListener("submit", function (e) { e.preventDefault(); modal("메일을 보냈습니다", "<p>입력하신 이메일로 " + (f.dataset.kind === "id" ? "아이디" : "비밀번호 재설정 링크") + "를 보냈습니다. 메일함을 확인해 주세요.</p>", '<a class="btn primary" href="' + (PAGE === "SCR-A-01-1" ? "SCR-A-01.html" : "SCR-M-01.html") + '">로그인으로</a>'); }); });
  };

  function needMember() { if (!isMember) { $("main").innerHTML = '<section class="page"><div class="wrap"><div class="empty">회원만 이용할 수 있는 화면입니다.<br><br><a class="btn primary" href="SCR-M-01.html?next=' + encodeURIComponent(location.pathname.split("/").pop()) + '">로그인</a> <span class="muted">(오른쪽 아래 표시줄에서 [회원]을 눌러도 됩니다)</span></div></div></section>'; return false; } return true; }

  function quoteDoc(items, no) {
    var sums = {}; var krw = 0;
    var rows = items.map(function (it, i) {
      var m = mById(it.mid), p = m.prices[it.band];
      sums[m.cur] = (sums[m.cur] || 0) + p; krw += toKRW(p, m.cur);
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(m.name) + "</td><td>" + m.cas + "</td><td>" + BANDS[it.band] + '</td><td class="right">' + money(p, m.cur) + '</td><td class="right">' + num(toKRW(p, m.cur)) + "원</td></tr>";
    }).join("");
    return '<div class="doc"><h2>견 적 서</h2><div class="docno">견적번호 ' + no + " · 발행일 " + today() + "</div>" +
      "<table><tr><th>수신</th><td>" + ME.company + " " + ME.name + ' 님</td><th>발행</th><td>㈜티오이십일</td></tr></table>' +
      '<table><thead><tr><th style="width:6%">No</th><th>물질</th><th>CAS</th><th>등록 톤수</th><th class="right">금액(원래 통화)</th><th class="right">원화 환산</th></tr></thead><tbody>' + rows + "</tbody></table>" +
      '<p class="sum">합계: ' + Object.keys(sums).map(function (c) { return money(sums[c], c); }).join(" + ") + " (원화 환산 약 " + num(krw) + "원)</p>" +
      '<p class="muted" style="font-size:12px">원화 환산은 발행일(' + FX.date + ") 기준 예시 환율(EUR " + num(FX.EUR) + "원, USD " + num(FX.USD) + "원)입니다. 세부 금액 구성(자료비·위해성 자료·행정 비용 등)은 현업 견적서 양식을 받아 반영합니다.</p></div>";
  }
  function openQuote(items, kind) {
    var seq = store.get("full.qseq", 0) + 1; store.set("full.qseq", seq);
    var no = "Q-" + ymdCompact() + "-" + ("00" + seq).slice(-3);
    var hist = store.get("full.quotes", []); hist.unshift({ no: no, date: today(), kind: kind, items: items }); store.set("full.quotes", hist);
    return modal("견적서 보기", quoteDoc(items, no), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" onclick="window.print()">출력</button>', true);
  }

  init["SCR-M-05"] = function () {
    if (!needMember()) return;
    function draw() {
      var el = $("#cart");
      if (!cart.length) { el.innerHTML = '<div class="empty">견적 카트가 비어 있습니다. <a href="SCR-P-02.html">물질 검색</a></div>'; return; }
      el.innerHTML = '<div class="grid-wrap"><table class="grid"><thead><tr><th><input type="checkbox" id="chk-all" checked aria-label="전체 선택"></th><th>물질</th><th>CAS</th><th>등록 톤수</th><th>양식</th><th class="right">금액</th><th class="right">원화 환산</th><th></th><th></th></tr></thead><tbody>' +
        cart.map(function (it, i) {
          var m = mById(it.mid), p = m.prices[it.band];
          return '<tr' + (it.done ? ' class="done-row"' : "") + '><td><input type="checkbox" class="chk" value="' + i + '" checked aria-label="선택"></td><td><b>' + esc(m.name) + "</b>" + (it.done ? ' <span class="tag ok" title="날인본을 올려 접수된 품목입니다. 필요 없으면 삭제하세요.">신청 완료</span>' : "") + "</td><td>" + m.cas + "</td><td>" + BANDS[it.band] + '</td><td><span class="tag">' + template(m.cur) + '</span></td><td class="right">' + money(p, m.cur) + '</td><td class="right">' + num(toKRW(p, m.cur)) + '원</td><td><a class="btn sm" href="SCR-M-06.html?i=' + i + '">구매신청서 작성</a></td><td><button class="btn sm ghost" data-del="' + i + '">삭제</button></td></tr>';
        }).join("") + "</tbody></table></div>";
    }
    draw();
    document.addEventListener("change", function (e) { if (e.target.id === "chk-all") $all(".chk").forEach(function (c) { c.checked = e.target.checked; }); });
    document.addEventListener("click", function (e) {
      var d = e.target.closest("[data-del]"); if (d) { cart.splice(+d.dataset.del, 1); saveCart(); draw(); return; }
      var q = e.target.closest("[data-quote]"); if (!q) return;
      var sel = $all(".chk").filter(function (c) { return c.checked; }).map(function (c) { return cart[+c.value]; });
      if (!sel.length) { toast("견적서를 받을 물질을 골라 주세요."); return; }
      if (q.dataset.quote === "all") openQuote(sel, "통합");
      else { var list = '<p>물질마다 견적서를 따로 발급합니다.</p><ul>' + sel.map(function (it, i) { return '<li style="margin:6px 0"><button class="link" data-one="' + i + '">' + esc(mById(it.mid).name) + " · " + BANDS[it.band] + " 견적서 보기</button></li>"; }).join("") + "</ul>";
        var mm = modal("물질별 견적서", list, '<button class="btn primary" data-close>닫기</button>');
        mm.addEventListener("click", function (ev) { var o = ev.target.closest("[data-one]"); if (o) openQuote([sel[+o.dataset.one]], "물질별"); }); }
    });
    if (body.dataset.open === "quote" && cart.length) openQuote(cart.slice(), "통합");
  };

  init["SCR-M-06"] = function () {
    if (!needMember()) return;
    var it = cart[+(qs("i") || 0)] || { mid: 1, band: 1 };
    var m = mById(it.mid), p = m.prices[it.band];
    $("#tpl").textContent = template(m.cur);
    $("#app").innerHTML = '<div class="doc"><h2>공동제출 등록신청자료 활용 계약서</h2><div class="docno" id="docno">문서번호: 다운로드할 때 새로 매겨집니다</div>' +
      '<p class="fixed">㈜티오이십일(이하 "갑")과 아래 "을"은 <b>' + esc(m.name) + " (CAS No. " + m.cas + ")</b>의 공동제출 등록신청자료 활용에 관하여 다음과 같이 계약을 체결한다. <span class=\"muted\">(고정 문구 예시 — 실제 문구는 관리자 '계약서 양식 관리'에서 관리)</span></p>" +
      "<table><tr><th>상호</th><td><input type=\"text\" data-req value=\"" + ME.company + '"></td></tr><tr><th>대표자</th><td><input type="text" data-req value="' + ME.ceo + '"></td></tr><tr><th>사업자등록번호</th><td><input type="text" data-req value="' + ME.bizno + '"></td></tr><tr><th>주소</th><td><input type="text" data-req value="' + ME.addr + '" style="width:100%"></td></tr>' +
      '<tr><th>담당자 / 연락처</th><td><input type="text" data-req value="' + ME.name + '"> <input type="text" data-req value="' + ME.phone + '"></td></tr>' +
      "<tr><th>등록 톤수</th><td>" + BANDS.slice(0, m.max + 1).map(function (b, i) { return '<label style="margin-right:12px"><input type="radio" name="tb" ' + (i === it.band ? "checked" : "disabled") + "> " + b + "</label>"; }).join("") + "</td></tr>" +
      '<tr><th>위해성 자료 포함</th><td><label><input type="checkbox"> 10톤 이상 위해성 자료 포함 (선택)</label></td></tr>' +
      '<tr><th>계약 금액</th><td class="sum">' + money(p, m.cur) + (m.cur !== "KRW" ? " (원화 환산 약 " + num(toKRW(p, m.cur)) + "원)" : "") + "</td></tr>" +
      '<tr><th>계약일</th><td><input type="date" data-req value="' + today() + '"> <small class="muted">기본값은 오늘, 바꿀 수 있습니다</small></td></tr><tr><th>비고 (선택)</th><td><input type="text" style="width:100%"></td></tr></table>' +
      '<p class="fixed">제1조(목적) … 제2조(활용 범위) … 제3조(비용 및 정산) … <span class="muted">(고정 문구는 고칠 수 없음)</span></p>' +
      '<p class="fixed">[별첨] 개인정보·사업자 정보 활용 동의서 — 동의 기간 5년</p><div class="stamp">을 : <b>' + ME.company + "</b> (인)</div></div>";
    function check() {
      var bad = $all("[data-req]").filter(function (i) { var b = !i.value.trim(); i.classList.toggle("invalid", b); return b; });
      $("#app-msg").textContent = bad.length ? "필수 항목 " + bad.length + "개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요." : "";
      return !bad.length;
    }
    $("#save").addEventListener("click", function () { if (check()) toast("저장했습니다. (서버 저장)"); });
    $("#preview").addEventListener("click", function () { if (!check()) return; modal("미리보기", $("#app").innerHTML.replace(/<input type="text"[^>]*value="([^"]*)"[^>]*>/g, "<b>$1</b>"), '<button class="btn primary" data-close>닫기</button>', true); });
    $("#pdf").addEventListener("click", function () {
      if (!check()) return;
      var key = "full.appv." + m.id, v = store.get(key, 0) + 1; store.set(key, v);
      var no = "A-" + ymdCompact() + "-" + ("000" + m.id).slice(-4) + "-v" + v;
      $("#docno").textContent = "문서번호: " + no;
      var ph = $("#issued .muted"); if (ph) ph.remove();
      var li = document.createElement("li"); li.innerHTML = "<b>" + no + "</b> · " + new Date().toLocaleTimeString("ko-KR") + " 다운로드"; $("#issued").prepend(li);
      modal("PDF를 내려받았습니다", "<p>문서번호 <b>" + no + "</b>로 구매신청서 PDF가 만들어졌습니다(목업이라 실제 파일은 없습니다).</p><p>출력해 날인한 뒤 <b>바로 아래 [날인본 업로드]</b>로 올리거나, 나중에 <b>마이페이지 구매목록</b>에서 올릴 수 있습니다. 다시 내려받으면 새 문서번호가 붙습니다.</p>", '<button class="btn ghost" data-close>나중에 올리기</button><button class="btn primary" data-goup>날인본 업로드</button>').addEventListener("click", function (ev) { if (ev.target.closest("[data-goup]")) { ev.currentTarget.close(); uploadPopup({ doc: no, mid: m.id, band: it.band }); } });
    });
  };

  var PURCHASES = [
    { id: "P-0003", doc: "A-" + ymdCompact() + "-0001-v2", mid: 1, band: 1, date: today(), status: "업로드 대기", file: "" },
    { id: "P-0002", doc: "A-20261210-0002-v1", mid: 2, band: 0, date: "2026-12-10", status: "접수완료", file: "날인본_톨루엔.pdf" },
    { id: "P-0001", doc: "A-20261205-0002-v1", mid: 2, band: 0, date: "2026-12-05", status: "취소", file: "날인본_톨루엔_오류.pdf" }
  ];
  function stCls(st) { return st === "취소" ? "no" : st === "접수완료" ? "ok" : "blue"; }
  init["SCR-M-07"] = function () {
    if (!needMember()) return;
    $all(".tabs button").forEach(function (t) { t.addEventListener("click", function () { $all(".tabs button").forEach(function (x) { x.classList.toggle("on", x === t); }); $all(".tabpane").forEach(function (p) { p.hidden = p.id !== t.dataset.tab; }); }); });
    var buyG = grid($("#buy"), [
      { key: "doc", label: "문서번호", render: function (r) { return '<a href="SCR-M-07-1.html?id=' + r.id + '">' + r.doc + "</a>"; } },
      { label: "물질", v: function (r) { return mById(r.mid).name; } }, { label: "CAS", v: function (r) { return mById(r.mid).cas; } },
      { label: "등록 톤수", v: function (r) { return BANDS[r.band]; } },
      { label: "금액", v: function (r) { var m = mById(r.mid); return money(m.prices[r.band], m.cur); } },
      { key: "date", label: "신청일" },
      { key: "status", label: "상태", render: function (r) { return '<span class="tag ' + stCls(r.status) + '">' + r.status + "</span>"; } },
      { label: "날인본", v: function (r) { return r.file || ""; }, render: function (r) { return r.status === "취소" ? '<span class="muted">-</span>' : r.file ? '<span class="tag ok">업로드 완료</span>' : '<button class="btn sm primary" data-upl="' + r.id + '">날인본 업로드</button>'; } },
      { label: "", nosort: true, render: function (r) { return '<a class="btn sm ghost" href="SCR-M-07-1.html?id=' + r.id + '">자세히</a>'; } }
    ], PURCHASES, { tools: '<button class="btn sm ghost" onclick="alert(\'목업: 구매 이력을 엑셀로 내려받습니다(세부 구매 항목별 금액 포함).\')">엑셀 다운로드</button>' });
    var buyGrid = $("#buy");
    function waitNote() { var w = PURCHASES.filter(function (r) { return r.status !== "취소" && !r.file; }); var n = $("#wait-note"); n.hidden = !w.length; n.innerHTML = "📤 날인본을 올려야 할 구매신청이 <b>" + w.length + "건</b> 있습니다. 목록의 <b>[날인본 업로드]</b>를 누르면 바로 올릴 수 있습니다."; }
    waitNote();
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-upl]"); if (b) { var r = PURCHASES.filter(function (x) { return x.id === b.dataset.upl; })[0]; uploadPopup(r, function () { buyG.redraw(); waitNote(); }); } });
    if (body.dataset.open === "upload") uploadPopup(PURCHASES[0], function () { location.reload(); });
    var qh = store.get("full.quotes", []).concat([{ no: "Q-20261210-002", date: "2026-12-10", kind: "통합", items: [{ mid: 2, band: 0 }, { mid: 6, band: 0 }] }, { no: "Q-20261205-001", date: "2026-12-05", kind: "물질별", items: [{ mid: 4, band: 1 }] }]);
    grid($("#quo"), [
      { key: "no", label: "견적번호" }, { key: "date", label: "발행일" }, { key: "kind", label: "구분" },
      { label: "물질", v: function (r) { return r.items.map(function (i) { return mById(i.mid).name + "(" + BANDS[i.band] + ")"; }).join(", "); }, cls: "wrap" },
      { label: "", nosort: true, render: function (r, i) { return '<button class="btn sm" data-qv="' + r.no + '">다시 보기</button>'; } }
    ], qh);
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-qv]"); if (b) { var r = qh.filter(function (x) { return x.no === b.dataset.qv; })[0]; modal("견적서 보기", quoteDoc(r.items, r.no), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" onclick="window.print()">출력</button>', true); } });
  };

  init["SCR-M-07-1"] = function () {
    if (!needMember()) return;
    var p = PURCHASES.filter(function (x) { return x.id === (qs("id") || "P-0003"); })[0] || PURCHASES[0];
    var m = mById(p.mid);
    $("#pinfo").innerHTML = "<dl class=\"kv\"><dt>구매건 ID</dt><dd>" + p.id + "</dd><dt>문서번호</dt><dd>" + p.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " (" + m.cas + ")</dd><dt>등록 톤수</dt><dd>" + BANDS[p.band] + "</dd><dt>금액</dt><dd>" + money(m.prices[p.band], m.cur) + "</dd><dt>상태</dt><dd><span class=\"tag " + stCls(p.status) + "\">" + p.status + "</span></dd><dt>올린 날인본</dt><dd id=\"fname\"></dd></dl>";
    var fileUrl = "";
    function showFile(name) { $("#fname").innerHTML = name ? '<a href="#" id="fdown" title="내려받기">⬇ ' + esc(name) + "</a>" : '<span class="muted">아직 올리지 않음</span>'; }
    showFile(p.file);
    $("#fname").addEventListener("click", function (e) {
      if (!e.target.closest("#fdown")) return; e.preventDefault();
      if (fileUrl) { var a = document.createElement("a"); a.href = fileUrl; a.download = p.file; document.body.appendChild(a); a.click(); a.remove(); }
      else toast("목업: 올린 날인본(" + p.file + ")을 내려받습니다.");
    });
    var cancelled = p.status === "취소";
    $("#upload-area").hidden = cancelled || !!p.file;
    $("#cancel").hidden = cancelled || !p.file;
    $("#upform").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = this.file.files[0];
      if (!f) { $("#upmsg").textContent = "날인한 스캔본 파일을 골라 주세요."; return; }
      p.file = f.name; try { fileUrl = URL.createObjectURL(f); } catch (x) {} showFile(f.name); markCart(p.mid, p.band, true); $("#upload-area").hidden = true; $("#cancel").hidden = false; p.status = "접수완료"; $("#pinfo .tag").textContent = "접수완료"; $("#pinfo .tag").className = "tag ok";
      var li = document.createElement("li"); li.textContent = today() + " 날인본 업로드 (" + f.name + ") · K-REACH 대표 메일로 알림"; $("#hist").prepend(li);
      uploadDone();
    });
    $("#cancel").addEventListener("click", function () {
      var mm = modal("구매신청을 취소할까요?", "<p>취소하면 담당자에게 취소 메일이 가고, 이 건은 '취소'로 남습니다. 정보를 고쳐 구매신청서를 다시 작성해 올리면 새 구매건으로 진행됩니다.</p>", '<button class="btn ghost" data-close>아니요</button><button class="btn danger" data-ok>취소하기</button>');
      mm.addEventListener("click", function (e) { if (e.target.closest("[data-ok]")) { mm.close(); p.status = "취소"; markCart(p.mid, p.band, false); $("#pinfo .tag").textContent = "취소"; $("#pinfo .tag").className = "tag no"; $("#cancel").hidden = true; var li = document.createElement("li"); li.textContent = today() + " 구매자 취소 · 취소 메일 발송"; $("#hist").prepend(li); modal("취소되었습니다", '<p>다시 작성하려면 견적 카트에서 구매신청서를 새로 작성해 주세요.</p>', '<a class="btn primary" href="SCR-M-05.html">견적 카트로</a>'); } });
    });
    if (body.dataset.open === "done") uploadDone();
  };
  function uploadPopup(p, onDone) {
    var m = mById(p.mid);
    var mm = modal("날인본 업로드", '<dl class="kv"><dt>문서번호</dt><dd>' + p.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " · " + BANDS[p.band] + '</dd></dl><p class="muted" style="font-size:14px">출력해 날인한 구매신청서 스캔본(PDF·JPG)을 올려 주세요. 문서번호가 같은지 확인해 주세요.</p><input class="field" type="file" id="upf" accept=".pdf,.jpg,.png"><p class="err" id="upe"></p>', '<button class="btn ghost" data-close>나중에</button><button class="btn primary" data-up>업로드</button>');
    mm.addEventListener("click", function (e) {
      if (!e.target.closest("[data-up]")) return;
      var f = $("#upf", mm).files[0];
      if (!f) { $("#upe", mm).textContent = "날인한 스캔본 파일을 골라 주세요."; return; }
      p.file = f.name; p.status = "접수완료"; markCart(p.mid, p.band, true); mm.close(); if (onDone) onDone(); uploadDone();
    });
    return mm;
  }
  function uploadDone() { return modal("업로드 완료", '<div class="center-msg"><div class="big">✅</div><p>날인본이 담당자에게 전달되었으며,<br>담당자가 전화 또는 메일로 연락드릴 예정입니다.</p></div>', '<a class="btn ghost" href="SCR-M-07.html">구매목록</a><button class="btn primary" data-close>확인</button>'); }

  init["SCR-M-08"] = function () {
    if (!needMember()) return;
    $("#withdraw").addEventListener("click", function () {
      var mm = modal("회원 탈퇴", "<p>탈퇴하면 로그인할 수 없습니다. 이미 신청한 구매 기록은 신청 시점 정보로 회사 기록에 남습니다.</p><label class=\"check\"><input type=\"checkbox\" id=\"wd-ok\"> 위 내용을 확인했습니다.</label>", '<button class="btn ghost" data-close>취소</button><button class="btn danger" data-ok>탈퇴하기</button>');
      mm.addEventListener("click", function (e) { if (e.target.closest("[data-ok]")) { if (!$("#wd-ok", mm).checked) { toast("확인란에 체크해 주세요."); return; } try { localStorage.setItem("mock.member", "0"); } catch (x) {} location.href = "SCR-P-01.html"; } });
    });
    $all("form.save").forEach(function (f) { f.addEventListener("submit", function (e) { e.preventDefault(); toast("저장했습니다."); }); });
    var pwValid = bindPw(function () { return ME.id; });
    $("#pwform").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#pwerr");
      if (!$("#pw0").value) { err.textContent = "현재 비밀번호를 입력해 주세요."; return; }
      if (!pwValid()) { err.textContent = "새 비밀번호 규칙을 모두 지키고, 확인 칸에 같은 비밀번호를 입력해 주세요."; return; }
      if ($("#pw0").value === $("#pw1").value) { err.textContent = "현재 비밀번호와 다른 비밀번호를 입력해 주세요."; return; }
      err.textContent = ""; this.reset(); $all(".pw-rules li").forEach(function (li) { li.className = ""; }); $("#pw2msg").textContent = ""; toast("비밀번호를 변경했습니다.");
    });
  };

  // ---------- 관리자 ----------
  var ADMIN = store.get("full.admin", { name: "김담당", role: "실무 담당자" });
  var ICON = {
    buy: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    prod: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
    sec: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
    ops: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.4.7 2.3 2.2 2.6 4.7"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + "</svg>"; }
  var NAV = [
    ["buy", "구매·견적", [["SCR-A-02", "구매요청 관리"], ["SCR-A-03", "견적발급 이력"], ["SCR-A-05", "문의 이력"]]],
    ["prod", "상품", [["SCR-A-04", "상품 목록"], ["SCR-A-04-1", "상품 등록"], ["SCR-A-04-2", "엑셀 일괄 등록"]]],
    ["ops", "회원·운영", [["SCR-A-06", "회원 목록"], ["SCR-A-07", "공지 관리"], ["SCR-A-08", "계약서 양식 관리"], ["SCR-A-09", "수신메일 조회"], ["SCR-A-10", "관리자 계정 관리"]]],
    ["sec", "보안", [["SCR-A-11", "감사로그"]]]
  ];
  if (body.classList.contains("admin") && $("#a-head")) {
    $("#a-head").outerHTML = '<header class="a-head"><span class="brand"><b>LOA</b>HUB 관리자</span><span class="tagline">LOA 참조권 구매 · 검색엔진 노출 차단</span><span class="sp"></span><span style="font-size:13px">' + ADMIN.name + " (" + ADMIN.role + ') </span><button class="btn sm ghost" style="color:#cbd5e1;border-color:#334155;background:none" id="role-sw">권한 바꿔 보기</button><a href="SCR-A-01.html">로그아웃</a></header>';
    var cur = PAGE === "SCR-A-02-1" ? "SCR-A-02" : PAGE;
    var closed = store.get("full.nav.closed", {});
    $("#a-nav").outerHTML = '<nav class="a-nav" id="anav" aria-label="관리자 메뉴"><button class="a-fold" type="button" id="afold" title="메뉴 접기/펴기" aria-label="메뉴 접기/펴기">‹</button>' + NAV.map(function (g) {
      var has = g[2].some(function (n) { return n[0] === cur; });
      var open = has || !closed[g[0]];
      return '<div class="a-grp' + (open ? " open" : "") + (has ? " has-on" : "") + '" data-g="' + g[0] + '"><button class="a-top" type="button" aria-expanded="' + open + '" title="' + g[1] + '">' + svg(g[0]) + '<span class="a-lbl">' + g[1] + '</span><span class="a-car" aria-hidden="true">▾</span></button><div class="a-sub">' +
        g[2].map(function (n) { return '<a href="' + n[0] + '.html" class="' + (n[0] === cur ? "on" : "") + '"' + (n[0] === cur ? ' aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") + "</div></div>";
    }).join("") + '<div class="a-resize" id="aresize" title="끌어서 메뉴 폭 조절" aria-hidden="true"></div></nav>';
    var nav = $("#anav"), w = store.get("full.nav.w", 230), mini = store.get("full.nav.mini", false);
    function applyW() { document.documentElement.style.setProperty("--nav-w", (mini ? 64 : w) + "px"); nav.classList.toggle("mini", mini); $("#afold").textContent = mini ? "›" : "‹"; }
    applyW();
    $all(".a-top", nav).forEach(function (b) {
      b.addEventListener("click", function () {
        if (mini) { mini = false; store.set("full.nav.mini", mini); applyW(); }
        var gEl = b.parentNode, open = !gEl.classList.contains("open");
        gEl.classList.toggle("open", open); b.setAttribute("aria-expanded", open);
        closed[gEl.dataset.g] = !open; store.set("full.nav.closed", closed);
      });
    });
    $("#afold").addEventListener("click", function () { mini = !mini; store.set("full.nav.mini", mini); applyW(); });
    var drag = false;
    $("#aresize").addEventListener("mousedown", function (e) { drag = true; e.preventDefault(); document.body.style.cursor = "col-resize"; });
    document.addEventListener("mousemove", function (e) { if (!drag) return; mini = false; w = Math.max(170, Math.min(360, e.clientX)); applyW(); });
    document.addEventListener("mouseup", function () { if (drag) { drag = false; document.body.style.cursor = ""; store.set("full.nav.w", w); store.set("full.nav.mini", false); } });
    $("#role-sw").addEventListener("click", function () { ADMIN = ADMIN.role === "실무 담당자" ? { name: "최팀장", role: "본부장/팀장" } : { name: "김담당", role: "실무 담당자" }; store.set("full.admin", ADMIN); location.reload(); });
  }
  var isLead = ADMIN.role === "본부장/팀장";
  function mineFilterTools(extra) { return (extra || "") + '<label class="check" style="align-items:center"><input type="checkbox" class="mine"> 내 담당만</label>'; }

  var REQS = [
    { doc: "A-" + ymdCompact() + "-0001-v2", co: "예시화학(주)", buyer: "홍길동", mid: 1, band: 1, date: today(), status: "접수완료", owner: "김담당" },
    { doc: "A-20261214-0004-v1", co: "가나소재(주)", buyer: "이구매", mid: 4, band: 0, date: "2026-12-14", status: "접수완료", owner: "김담당" },
    { doc: "A-20261212-0006-v1", co: "다라케미칼", buyer: "박구매", mid: 6, band: 1, date: "2026-12-12", status: "접수완료", owner: "박담당" },
    { doc: "A-20261210-0002-v1", co: "예시화학(주)", buyer: "홍길동", mid: 2, band: 0, date: "2026-12-10", status: "접수완료", owner: "이담당" },
    { doc: "A-20261205-0002-v1", co: "예시화학(주)", buyer: "홍길동", mid: 2, band: 0, date: "2026-12-05", status: "취소", owner: "이담당" },
    { doc: "A-20261201-0001-v3", co: "마바산업(주)", buyer: "정구매", mid: 1, band: 2, date: "2026-12-01", status: "접수완료", owner: "김담당" }
  ];
  // 실무 담당자 변경 내용은 목록·상세가 같은 저장값을 씀
  var OWN = store.get("full.req.owner", {});
  REQS.forEach(function (r) { if (OWN[r.doc]) r.owner = OWN[r.doc]; });
  function setOwner(r, name) { r.owner = name; OWN[r.doc] = name; store.set("full.req.owner", OWN); }
  function amount(r) { var m = mById(r.mid); return money(m.prices[r.band], m.cur); }
  init["SCR-A-01-1"] = function () { init["SCR-M-03"](); };
  // 관리자 2단계 로그인 (FR-61): 비밀번호 → 메일 인증코드, 합쳐 5번 틀리면 잠금
  init["SCR-A-01"] = function () {
    var fails = +(store.get("full.afail", 0)), expire = 0, tmr = null;
    function lockIf() { if (store.get("full.alock", false)) { $("#alogin").hidden = true; $("#acode").hidden = true; $("#afind").hidden = true; $("#alocked").hidden = false; return true; } return false; }
    function fail(el) {
      fails++; store.set("full.afail", fails);
      if (fails >= 5) { store.set("full.alock", true); store.set("full.afail", 0); lockIf(); return; }
      $(el).textContent = "맞지 않습니다. 5번 틀리면 계정이 잠깁니다. (" + fails + "/5회)";
    }
    function tick() { var l = Math.max(0, Math.round((expire - Date.now()) / 1000)); $("#atimer").textContent = l ? String(Math.floor(l / 60)).padStart(2, "0") + ":" + String(l % 60).padStart(2, "0") : "만료됨"; }
    function send() { expire = Date.now() + 300000; clearInterval(tmr); tmr = setInterval(tick, 1000); tick(); $("#acodev").value = ""; $("#acodev").focus(); }
    $("#areset").addEventListener("click", function () { store.set("full.alock", false); store.set("full.afail", 0); location.reload(); });
    if (lockIf()) return;
    $("#alogin").addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("#apw").value !== "mock") { fail("#aerr"); return; }
      $("#aerr").textContent = ""; $("#alogin").hidden = true; $("#afind").hidden = true; $("#acode").hidden = false; send();
    });
    $("#acode").addEventListener("submit", function (e) {
      e.preventDefault();
      if (Date.now() > expire) { $("#acerr").textContent = "인증코드가 만료되었습니다. [코드 다시 받기]를 눌러 주세요."; return; }
      if ($("#acodev").value.trim() !== "123456") { fail("#acerr"); return; }
      store.set("full.afail", 0); location.href = "SCR-A-02.html";
    });
    $("#aresend").addEventListener("click", function () { send(); $("#acerr").textContent = ""; toast("인증코드를 다시 보냈습니다."); });
    $("#aback").addEventListener("click", function () { clearInterval(tmr); $("#acode").hidden = true; $("#alogin").hidden = false; $("#afind").hidden = false; });
  };
  init["SCR-A-02"] = function () {
    var st = { cas: "", s: "", mine: false };
    var g = grid($("#g"), [
      { key: "doc", label: "문서번호", render: function (r) { return '<a href="SCR-A-02-1.html?doc=' + r.doc + '">' + r.doc + "</a>"; } },
      { key: "co", label: "구매업체" }, { label: "물질", v: function (r) { return mById(r.mid).name; } }, { label: "CAS", v: function (r) { return mById(r.mid).cas; } },
      { label: "톤수", v: function (r) { return BANDS[r.band]; } }, { label: "금액", v: amount, cls: "right" }, { key: "date", label: "업로드일" },
      { key: "status", label: "상태", render: function (r) { return '<span class="tag ' + (r.status === "취소" ? "no" : "ok") + '">' + r.status + "</span>"; } },
      { key: "owner", label: "실무 담당자", render: function (r) { return '<select class="field owner-sel" autocomplete="off" data-doc="' + r.doc + '"' + (isLead ? "" : ' disabled title="본부장/팀장만 바꿀 수 있습니다"') + ' aria-label="실무 담당자" style="min-width:110px;padding:6px 8px">' + ["김담당", "이담당", "박담당"].map(function (n) { return "<option" + (n === r.owner ? " selected" : "") + ">" + n + "</option>"; }).join("") + "</select>"; } }
    ], REQS, { tools: mineFilterTools('<input class="field" id="f-cas" placeholder="CAS 번호"><input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일"><select class="field" id="f-st"><option value="">상태 전체</option><option>접수완료</option><option>취소</option></select>') + '<button class="btn sm primary" id="xls">엑셀 다운로드(정산용)</button>',
      dateKey: "date", filter: function (r) { return (!st.cas || mById(r.mid).cas.indexOf(st.cas) > -1) && (!st.s || r.status === st.s) && (!st.mine || r.owner === ADMIN.name); } });
    function resync() { OWN = store.get("full.req.owner", {}); REQS.forEach(function (r) { if (OWN[r.doc]) r.owner = OWN[r.doc]; }); $all(".owner-sel").forEach(function (sl) { var r = REQS.filter(function (x) { return x.doc === sl.dataset.doc; })[0]; if (r) sl.value = r.owner; }); }
    window.addEventListener("pageshow", function () { setTimeout(resync, 0); });
    window.addEventListener("focus", resync);
    document.addEventListener("change", function (e) {
      var sel = e.target.closest(".owner-sel"); if (!sel) return;
      var r = REQS.filter(function (x) { return x.doc === sel.dataset.doc; })[0], old = r.owner; setOwner(r, sel.value);
      toast(r.doc + ": " + old + " → " + sel.value + " · " + sel.value + " 님에게 메일을 보냈습니다.");
    });
    if (!isLead) { var nt = document.createElement("p"); nt.className = "muted"; nt.style.cssText = "font-size:13px;margin:6px 0 0"; nt.textContent = "실무 담당자 변경은 본부장/팀장만 할 수 있습니다(상단 '권한 바꿔 보기')."; $("#g").appendChild(nt); }
    $("#f-cas").addEventListener("input", function () { st.cas = this.value.trim(); g.redraw(); });
    $("#f-st").addEventListener("change", function () { st.s = this.value; g.redraw(); });
    $(".mine").addEventListener("change", function () { st.mine = this.checked; g.redraw(); });
    $("#xls").addEventListener("click", function () { modal("정산용 엑셀 다운로드", "<p>지정한 기간의 구매요청을 엑셀로 내려받습니다(목업).</p><ul><li>합계와 세부 금액(자료비 등)을 나눠서 표시</li><li>원래 통화와 원화 환산 금액(환산 기준일 확인 필요)</li><li>취소 건 포함 여부 선택</li></ul>", '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-close>내려받기</button>'); });
  };
  init["SCR-A-02-1"] = function () {
    var r = REQS.filter(function (x) { return x.doc === qs("doc"); })[0] || REQS[0], m = mById(r.mid);
    $("#doc").textContent = r.doc;
    $("#info").innerHTML = "<dl class=\"kv\"><dt>문서번호</dt><dd>" + r.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " (" + m.cas + ")</dd><dt>등록 톤수</dt><dd>" + BANDS[r.band] + "</dd><dt>금액</dt><dd>" + amount(r) + (m.cur !== "KRW" ? " (원화 환산 약 " + num(toKRW(m.prices[r.band], m.cur)) + "원)" : "") + "</dd><dt>업로드일</dt><dd>" + r.date + "</dd><dt>상태</dt><dd>" + r.status + "</dd></dl>";
    $("#buyer").innerHTML = "<dl class=\"kv\"><dt>상호</dt><dd>" + r.co + "</dd><dt>대표자</dt><dd>김대표</dd><dt>사업자등록번호</dt><dd>123-45-67890</dd><dt>담당자</dt><dd>" + r.buyer + "</dd><dt>연락처</dt><dd>010-0000-0000</dd><dt>이메일</dt><dd>buyer@example.com</dd></dl><p class=\"muted\" style=\"font-size:12px\">신청 시점 정보로 따로 저장되어 회원이 탈퇴해도 남습니다.</p>";
    var sel = $("#owner"); sel.setAttribute("autocomplete", "off"); sel.innerHTML = ["김담당", "이담당", "박담당"].map(function (n) { return "<option" + (n === r.owner ? " selected" : "") + ">" + n + "</option>"; }).join("");
    sel.disabled = !isLead; $("#owner-save").disabled = !isLead;
    $("#owner-note").textContent = isLead ? "변경하면 새 담당자에게 메일이 갑니다." : "물질 담당자가 자동 지정됩니다. 변경은 본부장/팀장만 할 수 있습니다(상단 '권한 바꿔 보기').";
    function resync1() { OWN = store.get("full.req.owner", {}); if (OWN[r.doc]) r.owner = OWN[r.doc]; sel.value = r.owner; }
    window.addEventListener("pageshow", function () { setTimeout(resync1, 0); });
    window.addEventListener("focus", resync1);
    $("#owner-save").addEventListener("click", function () {
      if (sel.value === r.owner) { toast("이미 " + r.owner + " 님이 담당자입니다."); return; }
      var old = r.owner; setOwner(r, sel.value); toast(r.doc + ": " + old + " → " + sel.value + " · " + sel.value + " 님에게 메일을 보냈습니다.");
    });
  };
  init["SCR-A-03"] = function () {
    var rows = [
      { no: "Q-" + ymdCompact() + "-001", co: "예시화학(주)", buyer: "홍길동", items: [{ mid: 1, band: 1 }, { mid: 2, band: 0 }], date: today(), owner: "김담당" },
      { no: "Q-20261214-003", co: "가나소재(주)", buyer: "이구매", items: [{ mid: 4, band: 0 }], date: "2026-12-14", owner: "김담당" },
      { no: "Q-20261212-002", co: "다라케미칼", buyer: "박구매", items: [{ mid: 6, band: 1 }], date: "2026-12-12", owner: "박담당" },
      { no: "Q-20261210-002", co: "예시화학(주)", buyer: "홍길동", items: [{ mid: 2, band: 0 }, { mid: 6, band: 0 }], date: "2026-12-10", owner: "이담당" }
    ];
    var st = { mine: false, cas: "" };
    var g = grid($("#g"), [
      { key: "no", label: "견적번호" }, { key: "co", label: "업체" }, { key: "buyer", label: "담당자" },
      { label: "물질", v: function (r) { return r.items.map(function (i) { return mById(i.mid).name; }).join(", "); } },
      { label: "톤수", v: function (r) { return r.items.map(function (i) { return BANDS[i.band]; }).join(", "); } },
      { label: "금액", v: function (r) { return r.items.map(function (i) { var m = mById(i.mid); return money(m.prices[i.band], m.cur); }).join(" + "); } },
      { key: "date", label: "발행일" },
      { label: "", nosort: true, render: function (r) { return '<button class="btn sm" data-re="' + r.no + '">재출력</button>'; } }
    ], rows, { tools: mineFilterTools('<input class="field" id="f-cas" placeholder="CAS 번호"><input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일">'), dateKey: "date",
      filter: function (r) { return (!st.mine || r.owner === ADMIN.name) && (!st.cas || r.items.some(function (i) { return mById(i.mid).cas.indexOf(st.cas) > -1; })); } });
    $(".mine").addEventListener("change", function () { st.mine = this.checked; g.redraw(); });
    $("#f-cas").addEventListener("input", function () { st.cas = this.value.trim(); g.redraw(); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-re]"); if (b) { var r = rows.filter(function (x) { return x.no === b.dataset.re; })[0]; modal("견적서 재출력", quoteDoc(r.items, r.no), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" onclick="window.print()">출력</button>', true); } });
  };
  M.forEach(function (m, i) { m.created = "2026-11-" + ("0" + (3 + i * 2)).slice(-2); m.updated = i % 3 === 0 ? today() : "2026-12-" + ("0" + (1 + i)).slice(-2); m.editor = ["김담당", "최팀장", "이담당", "박담당"][i % 4]; });
  function priceHist(m) {
    var rows = [];
    m.prices.forEach(function (p, i) { rows.push({ d: m.updated, b: BANDS[i], f: money(Math.round(p * 0.95), m.cur), t: money(p, m.cur), u: m.editor }); if (i < 2) rows.push({ d: m.created, b: BANDS[i], f: "-", t: money(Math.round(p * 0.95), m.cur), u: "김담당" }); });
    var mm = modal("가격 변동 이력 – " + m.name + " (" + m.cas + ")", '<div id="phg"></div>', '<a class="btn ghost" href="SCR-A-04-1.html?id=' + m.id + '">상품 수정</a><button class="btn primary" data-close>닫기</button>', true);
    grid($("#phg", mm), [{ key: "d", label: "변경일" }, { key: "b", label: "톤수 구간" }, { key: "f", label: "변경 전" }, { key: "t", label: "변경 후" }, { key: "u", label: "변경자" }], rows, { noFind: true });
    return mm;
  }
  init["SCR-A-04"] = function () {
    var st = { s: "", k: "" };
    var g = grid($("#g"), [
      { key: "name", label: "물질명" }, { key: "cas", label: "CAS No." }, { key: "ke", label: "KE 번호" },
      { label: "구분", v: function (r) { return r.sale ? "판매" : "비판매"; } },
      { label: "최대 톤수", v: function (r) { return maxTon(r); } }, { label: "통화", v: function (r) { return curLabel(r.cur); } },
      { key: "owner", label: "담당자" },
      { key: "created", label: "최초 등록일" }, { key: "updated", label: "최종 수정일" }, { key: "editor", label: "수정자" },
      { label: "가격 이력", nosort: true, render: function (r) { return r.sale ? '<button class="btn sm ghost" data-hist="' + r.id + '">이력 보기</button>' : '<span class="muted">-</span>'; } },
      { key: "status", label: "판매 상태", render: function (r) { return '<span class="tag ' + (r.status === "판매중" ? "ok" : "no") + '">' + r.status + "</span>"; } },
      { label: "", nosort: true, render: function (r) { return '<div class="btns"><a class="btn sm" href="SCR-A-04-1.html?id=' + r.id + '">수정</a><button class="btn sm ghost" data-toggle="' + r.id + '">' + (r.status === "판매중" ? "판매중지" : "판매 재개") + '</button><button class="btn sm danger" data-del="' + r.id + '">삭제</button></div>'; } }
    ], M, { tools: '<select class="field" id="f-k"><option value="">구분 전체</option><option>판매</option><option>비판매</option></select><select class="field" id="f-s"><option value="">상태 전체</option><option>판매중</option><option>판매중지</option></select><a class="btn sm primary" href="SCR-A-04-1.html">상품 등록</a><a class="btn sm" href="SCR-A-04-2.html">엑셀 일괄 등록</a>',
      filter: function (r) { return (!st.s || r.status === st.s) && (!st.k || (st.k === "판매") === r.sale); } });
    $("#f-s").addEventListener("change", function () { st.s = this.value; g.redraw(); });
    $("#f-k").addEventListener("change", function () { st.k = this.value; g.redraw(); });
    if (body.dataset.open === "hist") priceHist(M[0]);
    document.addEventListener("click", function (e) {
      var h = e.target.closest("[data-hist]"); if (h) { priceHist(mById(h.dataset.hist)); return; }
      var t = e.target.closest("[data-toggle]"); if (t) { var m = mById(t.dataset.toggle); m.status = m.status === "판매중" ? "판매중지" : "판매중"; g.redraw(); toast(m.name + ": " + m.status); return; }
      var d = e.target.closest("[data-del]"); if (d) { var mm = modal("상품 삭제", "<p>" + esc(mById(d.dataset.del).name) + "을(를) 삭제할까요? 이미 발급된 견적·구매 기록은 남습니다.</p>", '<button class="btn ghost" data-close>취소</button><button class="btn danger" data-ok>삭제</button>'); mm.addEventListener("click", function (ev) { if (ev.target.closest("[data-ok]")) { M.splice(M.indexOf(mById(d.dataset.del)), 1); mm.close(); g.redraw(); } }); }
    });
  };
  init["SCR-A-04-1"] = function () {
    var m = mById(qs("id") || 0);
    $("#ttl").textContent = m ? "상품 수정" : "상품 등록";
    if (m) { $("#p-name").value = m.name; $("#p-cas").value = m.cas; $("#p-ke").value = m.ke; $("#p-max").value = m.max; $("#p-cur").value = m.cur; $("#p-sale").value = m.sale ? "판매" : "비판매"; $("#p-owner").value = m.owner; }
    $("#prices").innerHTML = BANDS.map(function (b, i) { return '<label>' + b + '</label><input class="field" inputmode="numeric" value="' + (m && m.prices[i] != null ? m.prices[i] : "") + '" placeholder="금액">'; }).join("");
    $("#p-cas").addEventListener("blur", function () { var dup = M.filter(function (x) { return x.cas === $("#p-cas").value.trim() && x !== m; })[0]; $("#dup").textContent = dup ? "이미 등록된 CAS 번호입니다 (" + dup.name + "). 저장하면 기존 상품을 갱신합니다." : ""; });
    $("#pform").addEventListener("submit", function (e) { e.preventDefault(); toast("저장했습니다. 등록자: " + ADMIN.name + " · " + new Date().toLocaleString("ko-KR")); });
    grid($("#ph"), [{ key: "d", label: "변경일" }, { key: "b", label: "톤수 구간" }, { key: "f", label: "변경 전" }, { key: "t", label: "변경 후" }, { key: "u", label: "변경자" }],
      m ? [{ d: "2026-12-01", b: BANDS[0], f: money(m.sale ? Math.round((m.prices[0] || 0) * 0.9) : 0, m.cur), t: money(m.prices[0] || 0, m.cur), u: "김담당" }, { d: "2026-11-15", b: BANDS[1], f: "-", t: money(m.prices[1] || 0, m.cur), u: "최팀장" }] : [], { noFind: true });
  };
  init["SCR-A-04-2"] = function () {
    var lis = $all(".stepper li"), secs = $all(".step");
    function show(n) { secs.forEach(function (s, i) { s.hidden = i !== n; }); lis.forEach(function (l, i) { l.className = i < n ? "done" : i === n ? "on" : ""; }); }
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-step]"); if (!b) return; var n = +b.dataset.step; if (n === 2 && !$("#xfile").files.length) { $("#xmsg").textContent = "엑셀 파일을 골라 주세요."; return; } show(n); });
    grid($("#xres"), [{ key: "k", label: "처리", render: function (r) { return '<span class="tag ' + (r.k === "신규" ? "ok" : "blue") + '">' + r.k + "</span>"; } }, { key: "name", label: "물질명" }, { key: "cas", label: "CAS No." }, { key: "c", label: "변경 내용", cls: "wrap" }],
      [{ k: "갱신", name: "니켈", cas: "7440-02-0", c: "10~100톤 가격 6,500,000 → 6,800,000원 (기존 내용은 이력으로 보관)" }, { k: "갱신", name: "톨루엔", cas: "108-88-3", c: "담당자 이담당 → 박담당" }, { k: "갱신", name: "메탄올", cas: "67-56-1", c: "최대 톤수 1,000톤 이상 → 100~1,000톤" }, { k: "신규", name: "아세톤", cas: "67-64-1", c: "신규 등록 (판매, 원화)" }, { k: "신규", name: "에탄올", cas: "64-17-5", c: "신규 등록 (비판매)" }], { noFind: true });
    show(0);
  };
  init["SCR-A-05"] = function () {
    var rows = [{ m: 3, co: "가나소재(주)", buyer: "이구매", band: 1, at: today() + " 10:12" }, { m: 5, co: "예시화학(주)", buyer: "홍길동", band: 0, at: "2026-12-15 15:40" }, { m: 8, co: "다라케미칼", buyer: "박구매", band: 2, at: "2026-12-11 09:05" }];
    var st = { mine: false };
    var g = grid($("#g"), [{ label: "물질", v: function (r) { return mById(r.m).name; } }, { label: "CAS", v: function (r) { return mById(r.m).cas; } }, { key: "co", label: "회사명" }, { key: "buyer", label: "문의자", render: function (r) { return '<button class="link" data-user="' + r.buyer + '">' + r.buyer + "</button>"; } }, { label: "톤수", v: function (r) { return BANDS[r.band]; } }, { key: "at", label: "문의 일시" }, { label: "물질 담당자", v: function (r) { return mById(r.m).owner; } }],
      rows, { tools: mineFilterTools('<input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일">'), dateKey: "at", filter: function (r) { return !st.mine || mById(r.m).owner === ADMIN.name; } });
    $(".mine").addEventListener("change", function () { st.mine = this.checked; g.redraw(); });
    var U = { "이구매": { id: "lee77", co: "가나소재(주)", biz: "234-56-78901", ceo: "가대표", phone: "010-1111-2222", email: "lee@ganamat.example", join: "2026-11-20", last: today() + " 10:11", q: 3, b: 1 },
              "홍길동": { id: "hong01", co: "예시화학(주)", biz: "123-45-67890", ceo: "김대표", phone: "010-0000-0000", email: "hong@yesichem.example", join: "2026-11-02", last: today() + " 09:30", q: 2, b: 3 },
              "박구매": { id: "park9", co: "다라케미칼", biz: "345-67-89012", ceo: "다대표", phone: "010-3333-4444", email: "park@dara.example", join: "2026-12-01", last: "2026-12-12 13:45", q: 1, b: 1 } };
    function userPopup(name) {
      var u = U[name];
      return modal("문의자 상세 – " + name, '<div class="two"><div><h3 style="margin:0 0 8px;font-size:15px">회원 정보</h3><dl class="kv"><dt>아이디</dt><dd>' + u.id + "</dd><dt>이름</dt><dd>" + name + "</dd><dt>휴대폰</dt><dd>" + u.phone + "</dd><dt>회사 이메일</dt><dd>" + u.email + "</dd><dt>가입일</dt><dd>" + u.join + "</dd><dt>최근 로그인</dt><dd>" + u.last + '</dd></dl></div><div><h3 style="margin:0 0 8px;font-size:15px">기업 정보</h3><dl class="kv"><dt>업체명</dt><dd>' + u.co + "</dd><dt>사업자번호</dt><dd>" + u.biz + "</dd><dt>대표자</dt><dd>" + u.ceo + "</dd><dt>문의 건수</dt><dd>" + u.q + "건</dd><dt>구매 건수</dt><dd>" + u.b + "건</dd></dl></div></div>", '<a class="btn ghost" href="SCR-A-06.html">회원 목록에서 보기</a><button class="btn primary" data-close>닫기</button>', true);
    }
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-user]"); if (b) userPopup(b.dataset.user); });
    if (body.dataset.open === "user") userPopup("이구매");
  };
  init["SCR-A-06"] = function () {
    var rows = [{ co: "예시화학(주)", biz: "123-45-67890", id: "hong01", name: "홍길동", role: "대표 아이디", last: today() + " 09:30", st: "정상" }, { co: "예시화학(주)", biz: "123-45-67890", id: "kim02", name: "김연구", role: "서브 아이디", last: "2026-12-14 17:02", st: "정상" }, { co: "가나소재(주)", biz: "234-56-78901", id: "lee77", name: "이구매", role: "대표 아이디", last: "2026-12-14 10:11", st: "정상" }, { co: "다라케미칼", biz: "345-67-89012", id: "park9", name: "박구매", role: "대표 아이디", last: "2026-12-12 13:45", st: "정상" }, { co: "마바산업(주)", biz: "456-78-90123", id: "jung5", name: "정구매", role: "대표 아이디", last: "2026-11-30 08:20", st: "탈퇴" }];
    var st = { s: "" };
    var g = grid($("#g"), [{ key: "co", label: "회사명" }, { key: "biz", label: "사업자등록번호" }, { key: "id", label: "아이디" }, { key: "name", label: "이름" }, { key: "role", label: "구분" }, { key: "last", label: "최근 로그인" }, { key: "st", label: "상태", render: function (r) { return '<span class="tag ' + (r.st === "탈퇴" ? "no" : "ok") + '">' + r.st + "</span>"; } }, { label: "", nosort: true, render: function (r) { return '<button class="btn sm" data-ed="' + r.id + '">정보 수정</button>'; } }],
      rows, { tools: '<select class="field" id="f-s"><option value="">상태 전체</option><option>정상</option><option>탈퇴</option></select>', filter: function (r) { return !st.s || r.st === st.s; } });
    $("#f-s").addEventListener("change", function () { st.s = this.value; g.redraw(); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-ed]"); if (!b) return; var r = rows.filter(function (x) { return x.id === b.dataset.ed; })[0];
      modal("회원 정보 수정", '<div class="form" style="grid-template-columns:120px 1fr"><label>아이디</label><input value="' + r.id + '" disabled><label>이름</label><input value="' + r.name + '"><label>회사명</label><input value="' + r.co + '"><label>휴대폰</label><input value="010-0000-0000"><label>이메일</label><input value="user@example.com"></div><p class="muted" style="font-size:12px">아이디는 바꿀 수 없습니다.</p>', '<button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>저장</button>'); });
  };
  init["SCR-A-07"] = function () {
    var T = today(), plus3 = (function () { var d = new Date(); d.setDate(d.getDate() + 3); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); })();
    var rows = [
      { t: "연말 견적·구매신청 처리 일정 안내", pop: true, ps: T, pe: plus3, tg: "전체", files: ["연말_처리일정.pdf"], d: T, by: "최팀장" },
      { t: "구매신청서 양식 변경 안내 (회원 대상)", pop: true, ps: "2026-12-16", pe: "2026-12-19", tg: "회원", files: ["구매신청서_변경내역.pdf", "양식_비교표.xlsx"], d: "2026-12-16", by: "김담당" },
      { t: "LOA 참조권 구매 사이트 오픈 안내", pop: false, tg: "전체", files: [], d: "2026-11-27", by: "최팀장" }
    ];
    function form(r) {
      r = r || { pop: false, files: [] };
      return '<div class="form" style="grid-template-columns:110px 1fr"><label class="req">제목</label><input value="' + esc(r.t || "") + '"><label class="req">내용</label><textarea>' + (r.t ? "공지 내용 예시입니다." : "") + '</textarea>' +
        '<label>공개 대상</label><select><option>전체</option><option' + (r.tg === "회원" ? " selected" : "") + '>회원</option><option>비회원</option></select>' +
        '<label>첨부파일</label><div><input class="field" type="file" multiple id="nfiles"><ul class="att" id="nlist"' + (r.files.length ? "" : " hidden") + ">" + r.files.map(function (f) { return "<li>📎 " + esc(f) + ' <button class="link" type="button" data-rm>삭제</button></li>'; }).join("") + '</ul><span class="muted" style="font-size:12px">팝업과 공지사항 게시판에서 내려받을 수 있습니다.</span></div>' +
        '<label>팝업</label><div><label class="check"><input type="checkbox" id="npop"' + (r.pop ? " checked" : "") + '> 팝업으로 띄우기</label>' +
        '<div class="inline" id="nper" style="margin-top:8px"' + (r.pop ? "" : " hidden") + '><span style="font-size:13px">팝업 기간</span><input class="field" type="date" id="nps" value="' + (r.ps || T) + '"> ~ <input class="field" type="date" id="npe" value="' + (r.pe || plus3) + '"></div></div></div>' +
        '<p class="muted" style="font-size:12px">공지는 기간 없이 게시판에 계속 남습니다. 팝업은 정한 기간에만 뜨며 기본은 오늘부터 3일입니다. 팝업은 같은 크기로 최대 8개까지 뜨고, 넘으면 오래된 공지부터 빠집니다.</p>';
    }
    function bind(mm) {
      $("#npop", mm).addEventListener("change", function () { $("#nper", mm).hidden = !this.checked; if (this.checked) { $("#nps", mm).value = T; $("#npe", mm).value = plus3; } });
      $("#nfiles", mm).addEventListener("change", function () { var ul = $("#nlist", mm); Array.prototype.forEach.call(this.files, function (f) { var li = document.createElement("li"); li.innerHTML = "📎 " + esc(f.name) + ' <button class="link" type="button" data-rm>삭제</button>'; ul.appendChild(li); }); ul.hidden = !ul.children.length; this.value = ""; });
      mm.addEventListener("click", function (e) { var b = e.target.closest("[data-rm]"); if (b) { var ul = b.closest("ul"); b.parentNode.remove(); ul.hidden = !ul.children.length; } });
    }
    grid($("#g"), [{ key: "t", label: "제목", cls: "wrap" }, { label: "첨부", v: function (r) { return r.files.length; }, render: function (r) { return r.files.length ? "📎 " + r.files.length : '<span class="muted">-</span>'; } },
      { label: "팝업 기간", v: function (r) { return r.pop ? r.ps : ""; }, render: function (r) { return r.pop ? r.ps + " ~ " + r.pe : '<span class="muted">팝업 안 함</span>'; } },
      { key: "tg", label: "공개 대상" }, { key: "d", label: "등록일" }, { key: "by", label: "등록자" }, { label: "", nosort: true, render: function (r) { return '<button class="btn sm" data-ed="' + esc(r.t) + '">수정</button>'; } }],
      rows, { tools: '<button class="btn sm primary" id="new">공지 등록</button>' });
    $("#new").addEventListener("click", function () { bind(modal("공지 등록", form(), '<button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>등록</button>', true)); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-ed]"); if (b) bind(modal("공지 수정", form(rows.filter(function (r) { return r.t === b.dataset.ed; })[0]), '<button class="btn danger" data-close>삭제</button><button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>저장</button>', true)); });
  };
  init["SCR-A-08"] = function () {
    $all(".tabs button").forEach(function (t) { t.addEventListener("click", function () { $all(".tabs button").forEach(function (x) { x.classList.toggle("on", x === t); }); $("#tplname").textContent = t.textContent; }); });
    $("#tsave").addEventListener("click", function () { toast("저장했습니다. 다음 구매신청서부터 적용됩니다."); });
  };
  init["SCR-A-09"] = function () {
    var rows = [{ k: "날인본 업로드", to: "K-REACH 대표 메일, 김담당", sub: "[LOA] 날인본 업로드 – 예시화학(주) / 니켈", at: today() + " 11:02" }, { k: "문의", to: "K-REACH 대표 메일", sub: "[LOA] 비판매물질 문의 – 가나소재(주) / 벤젠", at: today() + " 10:12" }, { k: "취소", to: "K-REACH 대표 메일, 이담당", sub: "[LOA] 구매신청 취소 – 예시화학(주) / 톨루엔", at: "2026-12-06 14:30" }, { k: "담당자 지정", to: "박담당", sub: "[LOA] 구매요청 담당 지정 – 다라케미칼 / 크실렌", at: "2026-12-12 13:50" }];
    var st = { k: "" };
    var g = grid($("#g"), [{ key: "k", label: "구분" }, { key: "sub", label: "제목", render: function (r) { return '<button class="link" data-v="' + esc(r.sub) + '">' + esc(r.sub) + "</button>"; } }, { key: "to", label: "받는 사람" }, { key: "at", label: "보낸 일시" }],
      rows, { tools: '<select class="field" id="f-k"><option value="">구분 전체</option><option>문의</option><option>날인본 업로드</option><option>취소</option><option>담당자 지정</option></select>', filter: function (r) { return !st.k || r.k === st.k; } });
    $("#f-k").addEventListener("change", function () { st.k = this.value; g.redraw(); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) modal("메일 보기", "<p><b>" + esc(b.dataset.v) + "</b></p><div class=\"note\">안녕하세요. LOA 참조권 구매 사이트에서 알림을 보냅니다.<br>업체, 물질, 톤수, 문서번호와 해당 건 바로가기 링크가 들어갑니다.<br><br><a href=\"SCR-A-02-1.html\">해당 건 바로가기 →</a></div>", '<button class="btn primary" data-close>닫기</button>', true); });
  };
  init["SCR-A-10"] = function () {
    var rows = [{ n: "최팀장", d: "규제본부", r: "본부장/팀장", e: "lead@example.com", st: "사용" }, { n: "김담당", d: "규제본부", r: "실무 담당자", e: "kim@example.com", st: "사용" }, { n: "이담당", d: "규제본부", r: "실무 담당자", e: "lee@example.com", st: "사용" }, { n: "박담당", d: "IT부문", r: "실무 담당자", e: "park@example.com", st: "잠금" }];
    function form(r) { r = r || {}; return '<div class="form" style="grid-template-columns:110px 1fr"><label class="req">이름</label><input value="' + (r.n || "") + '"><label class="req">이메일</label><input value="' + (r.e || "") + '"><label>부서</label><input value="' + (r.d || "") + '"><label>권한</label><select><option' + (r.r === "본부장/팀장" ? " selected" : "") + '>본부장/팀장</option><option' + (r.r === "실무 담당자" ? " selected" : "") + '>실무 담당자</option></select><label>상태</label><select><option>사용</option><option>중지</option></select></div>'; }
    var g = grid($("#g"), [{ key: "n", label: "이름" }, { key: "d", label: "부서" }, { key: "r", label: "권한" }, { key: "e", label: "이메일" }, { key: "st", label: "상태", render: function (r) { return r.st === "잠금" ? '<span class="tag no" title="비밀번호·인증코드 5회 실패">🔒 잠금</span>' : r.st; } }, { label: "", nosort: true, render: function (r) { return '<div class="btns">' + (r.st === "잠금" ? '<button class="btn sm primary" data-unlock="' + r.n + '"' + (isLead ? "" : ' disabled title="본부장/팀장만 해제할 수 있습니다"') + '>잠금 해제</button>' : "") + '<button class="btn sm" data-ed="' + r.n + '"' + (isLead ? "" : " disabled") + '>수정</button><button class="btn sm danger" data-delac="' + r.n + '"' + (isLead && r.n !== ADMIN.name ? "" : " disabled") + ' title="' + (isLead ? (r.n === ADMIN.name ? "본인 계정은 삭제할 수 없습니다" : "계정 삭제") : "본부장/팀장만 삭제할 수 있습니다") + '">삭제</button></div>'; } }],
      rows, { tools: '<button class="btn sm primary" id="new"' + (isLead ? "" : " disabled") + ">계정 추가</button>" });
    if (!isLead) $("#lead-note").hidden = false;
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-delac]"); if (!b || b.disabled) return;
      var mm = modal("관리자 계정 삭제", "<p><b>" + esc(b.dataset.delac) + "</b> 계정을 삭제할까요? 삭제하면 로그인할 수 없고, 이 계정이 담당한 물질·구매요청의 담당자는 다시 지정해야 합니다. 활동 기록은 감사로그에 남습니다.</p>", '<button class="btn ghost" data-close>취소</button><button class="btn danger" data-ok>삭제</button>');
      mm.addEventListener("click", function (ev) { if (ev.target.closest("[data-ok]")) { var i = rows.findIndex(function (r) { return r.n === b.dataset.delac; }); rows.splice(i, 1); mm.close(); g.redraw(); toast("계정을 삭제했습니다. (감사로그 기록)"); } });
    });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-unlock]"); if (!b || b.disabled) return; var r = rows.filter(function (x) { return x.n === b.dataset.unlock; })[0]; r.st = "사용"; g.redraw(); toast(r.n + " 계정 잠금을 해제했습니다. (감사로그 기록)"); });
    $("#new").addEventListener("click", function () { modal("관리자 계정 추가", form(), '<button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>추가</button>'); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-ed]"); if (b && !b.disabled) modal("관리자 계정 수정", form(rows.filter(function (r) { return r.n === b.dataset.ed; })[0]), '<button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>저장</button>'); });
  };

  init["SCR-A-11"] = function () {
    var T = today();
    var rows = [
      { at: T + " 11:05:12", who: "김담당", typ: "관리자", act: "메일 발송", tgt: "날인본 업로드 알림", detail: "받는 사람: K-REACH 대표 메일, 김담당 · 문서번호 A-" + ymdCompact() + "-0001-v2", ip: "10.0.0.21", res: "성공" },
      { at: T + " 11:04:58", who: "hong01 (예시화학(주))", typ: "회원", act: "행위", tgt: "구매건 P-0003", detail: "날인본 업로드 (날인본_니켈.pdf)", ip: "203.0.113.7", res: "성공" },
      { at: T + " 10:58:40", who: "hong01 (예시화학(주))", typ: "회원", act: "행위", tgt: "구매신청서", detail: "PDF 다운로드 · 새 문서번호 A-" + ymdCompact() + "-0001-v2", ip: "203.0.113.7", res: "성공" },
      { at: T + " 10:41:03", who: "최팀장", typ: "관리자", act: "행위", tgt: "구매요청 A-20261212-0006-v1", detail: "실무 담당자 변경 김담당 → 박담당", ip: "10.0.0.11", res: "성공" },
      { at: T + " 10:40:12", who: "최팀장", typ: "관리자", act: "메뉴 접근", tgt: "구매요청 상세", detail: "SCR-A-02-1 조회", ip: "10.0.0.11", res: "성공" },
      { at: T + " 10:39:55", who: "최팀장", typ: "관리자", act: "로그인", tgt: "관리자 사이트", detail: "로그인 성공", ip: "10.0.0.11", res: "성공" },
      { at: T + " 10:12:30", who: "lee77 (가나소재(주))", typ: "회원", act: "메일 발송", tgt: "비판매물질 문의", detail: "벤젠 · 10~100톤 · K-REACH 대표 메일", ip: "198.51.100.4", res: "성공" },
      { at: T + " 09:51:08", who: "김담당", typ: "관리자", act: "행위", tgt: "상품 니켈", detail: "10~100톤 가격 변경 6,500,000 → 6,800,000원", ip: "10.0.0.21", res: "성공" },
      { at: T + " 09:50:31", who: "김담당", typ: "관리자", act: "행위", tgt: "구매요청 이력", detail: "정산용 엑셀 다운로드 (2026-12-01 ~ " + T + ")", ip: "10.0.0.21", res: "성공" },
      { at: T + " 09:45:02", who: "김담당", typ: "관리자", act: "로그인", tgt: "관리자 사이트", detail: "로그인 성공", ip: "10.0.0.21", res: "성공" },
      { at: T + " 09:44:40", who: "admin", typ: "관리자", act: "로그인", tgt: "관리자 사이트", detail: "비밀번호 오류 (1회)", ip: "192.0.2.55", res: "실패" },
      { at: T + " 08:58:20", who: "박담당", typ: "관리자", act: "로그인", tgt: "관리자 사이트", detail: "인증코드 오류 5회 · 계정 잠금, 잠금 안내 메일 발송", ip: "192.0.2.80", res: "실패" },
      { at: T + " 08:57:02", who: "박담당", typ: "관리자", act: "메일 발송", tgt: "2단계 인증", detail: "관리자 로그인 인증코드 발송", ip: "192.0.2.80", res: "성공" },
      { at: T + " 09:30:11", who: "hong01 (예시화학(주))", typ: "회원", act: "로그인", tgt: "구매자 사이트", detail: "로그인 성공", ip: "203.0.113.7", res: "성공" },
      { at: "2026-12-17 17:20:44", who: "최팀장", typ: "관리자", act: "행위", tgt: "관리자 계정 박담당", detail: "계정 추가 (권한: 실무 담당자)", ip: "10.0.0.11", res: "성공" },
      { at: "2026-12-17 16:02:19", who: "jung5 (마바산업(주))", typ: "회원", act: "행위", tgt: "회원 정보", detail: "회원 탈퇴", ip: "198.51.100.9", res: "성공" }
    ];
    var st = { a: "", t: "", r: "" };
    function tagFor(a) { return { "로그인": "blue", "메뉴 접근": "", "행위": "ok", "메일 발송": "blue" }[a] || ""; }
    var g = grid($("#g"), [
      { key: "at", label: "일시" }, { key: "typ", label: "사용자 구분" }, { key: "who", label: "사용자" },
      { key: "act", label: "구분", render: function (r) { return '<span class="tag ' + tagFor(r.act) + '">' + r.act + "</span>"; } },
      { key: "tgt", label: "대상" }, { key: "detail", label: "내용", cls: "wrap" }, { key: "ip", label: "IP" },
      { key: "res", label: "결과", render: function (r) { return '<span class="tag ' + (r.res === "실패" ? "no" : "ok") + '">' + r.res + "</span>"; } }
    ], rows, { tools: '<input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일"><select class="field" id="f-a"><option value="">구분 전체</option><option>로그인</option><option>메뉴 접근</option><option>행위</option><option>메일 발송</option></select><select class="field" id="f-t"><option value="">사용자 전체</option><option>관리자</option><option>회원</option></select><select class="field" id="f-r"><option value="">결과 전체</option><option>성공</option><option>실패</option></select><button class="btn sm" type="button" onclick="alert(\'목업: 조회 조건의 감사로그를 엑셀로 내려받습니다.\')">엑셀 다운로드</button>',
      dateKey: "at", filter: function (r) { return (!st.a || r.act === st.a) && (!st.t || r.typ === st.t) && (!st.r || r.res === st.r); } });
    $("#f-a").addEventListener("change", function () { st.a = this.value; g.redraw(); });
    $("#f-t").addEventListener("change", function () { st.t = this.value; g.redraw(); });
    $("#f-r").addEventListener("change", function () { st.r = this.value; g.redraw(); });
  };
  // 뒤로/앞으로 가기로 돌아온 화면도 최신 저장값으로 다시 그림(브라우저가 예전 화면을 그대로 보여주지 않게)
  window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });
  var ALIAS = { "SCR-M-02-1": "SCR-M-02", "SCR-M-07-3": "SCR-M-07", "SCR-A-04-3": "SCR-A-04", "SCR-A-05-1": "SCR-A-05", "SCR-P-02-1": "SCR-P-02", "SCR-M-04": "SCR-P-02", "SCR-M-04-1": "SCR-P-02", "SCR-M-05-1": "SCR-M-05", "SCR-M-07-2": "SCR-M-07-1" };
  var key = ALIAS[PAGE] || PAGE;
  if (init[key]) init[key]();
  window.FULL = { M: M, BANDS: BANDS };
})();
