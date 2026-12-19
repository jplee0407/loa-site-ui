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
  var FX = { EUR: 1450, USD: 1350, date: today(), src: "한국수출입은행 매매기준율(예시)" }; // 예시 환율. 실제는 보거나 내려받는 시점에 한국수출입은행 환율 API 조회
  function fxNote() { var d = new Date(); return FX.src + " · " + FX.date + " 11:00 고시 · 조회 " + today() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  // 참조권 구매신청서 [별지 2] 참조권 구매항목별 비용의 항목 (FR-41)
  var ITEMS = [
    { k: "op", g: 1, n: "협의체 운영비용", t: "-", need: "필수" },
    { k: "t0", g: 1, n: "시험자료 참조권", t: "1톤 이상-10톤 미만", band: 0 },
    { k: "t1", g: 1, n: "시험자료 참조권", t: "10톤 이상-100톤 미만", band: 1 },
    { k: "t2", g: 1, n: "시험자료 참조권", t: "100톤 이상-1,000톤 미만", band: 2 },
    { k: "t3", g: 1, n: "시험자료 참조권", t: "1,000톤 이상", band: 3 },
    { k: "risk", g: 1, n: "위해성에 관한 자료 - 유해성 파트(공통)", t: "10톤 이상", need: "10톤 이상 자동" },
    { k: "adm", g: 1, n: "컨설팅 기관의 참조권 행정비용", t: "-", need: "필수" },
    { k: "doc", g: 2, n: "개별등록서류 작성 대행", t: "-", need: "선택" },
    { k: "exp", g: 2, n: "위해성에 관한 자료 - 노출 시나리오 작성", t: "10톤 이상", need: "선택, α" }
  ];
  var GROUPS = { 1: "협의체 참조권 구매", 2: "물질 등록 컨설팅", 3: "전자수입인지(행정수수료)" };
  function P(op, t, risk, adm, doc, cur) { // cur: 시험자료 통화
    return { op: [op, "KRW"], t0: [t[0], cur], t1: [t[1], cur], t2: [t[2], cur], t3: [t[3], cur], risk: [risk, "KRW"], adm: [adm, "KRW"], doc: [doc, "KRW"], exp: [null, "KRW"] };
  }
  var OWNERS = { "김담당": { tel: "02-0000-0001", email: "kim@example.com" }, "이담당": { tel: "02-0000-0002", email: "lee@example.com" }, "박담당": { tel: "02-0000-0003", email: "park@example.com" } };
  var MEMO = "※ 본 견적은 협의체의 공동등록 비용을 기준으로 산출한 것임.\n※ 노출 시나리오 작성(α): 등록하려는 용도당 300만원(비발암), 전문가/소비자 용도가 있으면 용도당 100만원 추가(부가세 별도).";
  // 관리자 계정 (FR-51): 상품의 견적 담당자로 고름
  var ADMINS = [
    { n: "최팀장", t: "팀장", d: "규제본부", r: "본부장/팀장", tel: "02-0000-1000", e: "lead@example.com", st: "사용" },
    { n: "정본부장", t: "본부장", d: "규제본부", r: "본부장/팀장", tel: "02-0000-1001", e: "head@example.com", st: "사용" },
    { n: "김담당", t: "책임", d: "규제본부", r: "실무 담당자", tel: "02-0000-0001", e: "kim@example.com", st: "사용" },
    { n: "이담당", t: "선임", d: "규제본부", r: "실무 담당자", tel: "02-0000-0002", e: "lee@example.com", st: "사용" },
    { n: "박담당", t: "선임", d: "IT부문", r: "실무 담당자", tel: "02-0000-0003", e: "park@example.com", st: "잠금" }
  ];
  function qmOf(n) { var a = ADMINS.filter(function (x) { return x.n === n; })[0] || ADMINS[0]; return { name: a.n, title: a.t, tel: a.tel, email: a.e }; }
  var QM = qmOf("최팀장");
  var APPMEMO = "1. 본 참조권 신청서 내 항목별 비용은 기존화학물질의 등록유예기간(2021년 12월 31일) 종료와 함께 확정된 금액이다. 단, 협의체의 결정에 따라 최종비용은 변동될 수 있다.\n2. '협의체 운영비용'과 '위해성에 관한 자료'는 규약당사자와 규약당사자가 아닌 공동제출의무자의 구매비용 비율을 0.8:1로 정하여 계산되었다.";
  var M = [
    { id: 1, name: "니켈", en: "Nickel", cas: "7440-02-0", ke: "KE-예시0001", max: 3, sale: true, kcia: true, price: P(9800000, [1200000, 2600000, 2600000, null], 5400000, 2000000, 2000000, "KRW"), owner: "김담당", status: "판매중", memo: MEMO, qm: QM, appmemo: APPMEMO },
    { id: 2, name: "톨루엔", en: "Toluene", cas: "108-88-3", ke: "KE-예시0002", max: 3, sale: true, kcia: true, price: P(7500000, [5800, 6900, 14200, 14200], 1300000, 2000000, 2000000, "EUR"), owner: "이담당", status: "판매중", memo: MEMO + "\n※ 시험자료 참조권은 유로로 표시하며, 원화 환산은 견적일 환율을 적용함.", qm: QM, appmemo: APPMEMO },
    { id: 3, name: "벤젠", en: "Benzene", cas: "71-43-2", ke: "KE-예시0003", max: 2, sale: false, kcia: false, price: {}, owner: "박담당", status: "판매중", memo: "", qm: QM, appmemo: "" },
    { id: 4, name: "포름알데히드", en: "Formaldehyde", cas: "50-00-0", ke: "KE-예시0004", max: 2, sale: true, kcia: false, price: P(6000000, [700, 1600, null, null], 3000000, 2000000, 2000000, "USD"), owner: "김담당", status: "판매중", memo: MEMO, qm: QM, appmemo: APPMEMO },
    { id: 5, name: "메탄올", en: "Methanol", cas: "67-56-1", ke: "KE-예시0005", max: 3, sale: false, kcia: false, price: {}, owner: "이담당", status: "판매중", memo: "", qm: QM, appmemo: "" },
    { id: 6, name: "크실렌", en: "Xylene", cas: "1330-20-7", ke: "KE-예시0006", max: 1, sale: true, kcia: false, price: P(5200000, [800000, 1900000, null, null], 2500000, 2000000, 2000000, "KRW"), owner: "박담당", status: "판매중", memo: MEMO, qm: QM, appmemo: APPMEMO },
    { id: 7, name: "황산", en: "Sulfuric acid", cas: "7664-93-9", ke: "KE-예시0007", max: 3, sale: true, kcia: true, price: P(6100000, [4300, 5100, 9800, 9800], 1100000, 2000000, 2000000, "EUR"), owner: "김담당", status: "판매중지", memo: MEMO, qm: QM, appmemo: APPMEMO },
    { id: 8, name: "염화수소", en: "Hydrogen chloride", cas: "7647-01-0", ke: "KE-예시0008", max: 2, sale: false, kcia: false, price: {}, owner: "이담당", status: "판매중", memo: "", qm: QM, appmemo: "" }
  ];
  var PQM = store.get("full.pqm", {}); M.forEach(function (m) { if (PQM[m.id]) m.qm = qmOf(PQM[m.id]); });
  function mById(id) { return M.filter(function (m) { return m.id === +id; })[0]; }
  function maxTon(m) { return BANDS[m.max]; }
  function money(v, c) { return v == null ? "-" : c === "EUR" ? "€" + num(v) : c === "USD" ? "$" + num(v) : num(v) + "원"; }
  function toKRW(v, c) { return v == null ? 0 : c !== "KRW" && FX[c] ? Math.round(v * FX[c]) : v; }
  function curs(m) { var s = {}; Object.keys(m.price || {}).forEach(function (k) { if (m.price[k][0] != null) s[m.price[k][1]] = 1; }); return s; }
  function hasEUR(m) { var s = curs(m); return !!(s.EUR || s.USD); }
  function curLabel(m) { if (!m.sale) return "-"; var s = curs(m); return "원" + (s.EUR ? "+유로" : "") + (s.USD ? "+달러" : ""); }
  function kciaLabel(m) { return m.kcia ? "화산협" : "비화산협"; }
  // 참조권 구매신청서 양식: 구분과 통화로 정함 (FR-26)
  function template(m) { return m.kcia ? "화산협 양식" : "티오이십일 양식"; }
  function watermark(m) { return m.kcia ? "화산협(KCIA)" : "티오이십일(TO21)"; }
  function bandOk(m, i) { var p = m.price["t" + i]; return i <= m.max && p && p[0] != null; } // 금액 없는 구간은 판매 안 함 (FR-62)
  // 견적 항목 계산: 필수 + 고른 톤수 + 10톤 이상이면 위해성 자료 + 선택 항목 (FR-14, FR-63)
  function calc(m, band, opt) {
    opt = opt || {};
    var keys = ["op", "t" + band]; if (band >= 1 && opt.risk !== false) keys.push("risk"); keys.push("adm"); if (opt.doc) keys.push("doc"); if (opt.exp) keys.push("exp");
    var lines = keys.map(function (k) {
      var it = ITEMS.filter(function (x) { return x.k === k; })[0], p = (m.price || {})[k] || [null, "KRW"];
      var alpha = k === "exp" && p[0] == null;
      return { k: k, g: it.g, n: it.n + (it.band != null ? " (" + BANDS[it.band] + ")" : ""), v: p[0], cur: p[1], alpha: alpha, krw: alpha ? 0 : toKRW(p[0], p[1]) };
    });
    if (!opt.noStamp) { var sv = stampFor(ME.size); lines.push({ k: "stamp", g: 3, n: "전자수입인지(행정수수료) · " + ME.size, v: sv, cur: "KRW", alpha: false, krw: sv }); }
    var krw = lines.reduce(function (s, l) { return s + l.krw; }, 0);
    return { lines: lines, krw: krw, eur: lines.some(function (l) { return l.cur !== "KRW" && l.v != null; }), alpha: lines.some(function (l) { return l.alpha; }) };
  }
  function amtText(mid, band, opt) { var m = mById(mid); if (!m.sale) return "-"; var c = calc(m, band, opt); return (c.eur ? "약 " : "") + num(c.krw) + "원" + (c.alpha ? " + α" : ""); }
  function optText(opt) { opt = opt || {}; var a = []; if (opt.doc) a.push("개별서류 대행"); if (opt.exp) a.push("노출 시나리오"); return a.join(", ") || "-"; }
  // 견적서 공통 설정 (SCR-A-12, FR-64)
  var QSET_DEF = { co: "(주)티오이십일", bizno: "119-81-34254", ceo: "박현수", zip: "06631", addr1: "서울특별시 서초구 서초대로 350, 2층", addr2: "(서초동, 동아빌라트 2타운)", tel: "02-6005-1200", fax: "02-6005-1299", url: "http://www.to21.co.kr", term: "계약일부터 등록 통지일까지", pay: "관련 규정에 준함", valid: "1 개월", notes: "※ 부가세는 별도입니다. 전자수입인지(행정수수료)는 부가세 대상이 아닙니다.", stl: "200000", stm: "100000", sts: "40000" };
  function stampFor(size) { var s = qset(); return +(size === "대기업(중견기업)" ? s.stl : size === "중소기업(소기업)" ? s.sts : s.stm) || 0; }
  function qset() { var s = store.get("full.qset2", {}); var o = {}; Object.keys(QSET_DEF).forEach(function (k) { o[k] = s[k] != null ? s[k] : QSET_DEF[k]; }); var sl = seller(); SELLER_KEYS.forEach(function (k) { o[k] = sl[k]; }); return o; }
  // 판매자(티오이십일) 정보 (SCR-A-13, FR-73): 견적서 공급자·하단 회사 정보, 사이트 하단에 함께 쓴다
  var SELLER_KEYS = ["co", "bizno", "ceo", "zip", "addr1", "addr2", "tel", "fax", "email", "url"];
  var SELLER_LABEL = { co: "법인명", bizno: "사업자등록번호", ceo: "대표자", zip: "우편번호", addr1: "주소1", addr2: "주소2(상세)", tel: "대표 전화", fax: "팩스", email: "대표 이메일", url: "홈페이지" };
  function seller() { var s = store.get("full.seller", {}), o = {}; if (s.addr != null && s.addr1 == null) s.addr1 = s.addr; /* 예전 저장값(주소 한 칸) */ SELLER_KEYS.forEach(function (k) { o[k] = s[k] != null ? s[k] : (k === "email" ? "kreach@to21.co.kr" : QSET_DEF[k]); }); return o; }
  var ME = { size: "중소기업(중기업)", name: "홍길동", title: "과장", company: "예시화학(주)", url: "www.example.com", tel: "02-000-0000", ceo: "김대표", bizno: "123-45-67890", zip: "00000", addr1: "서울시 ○○구 ○○로 123", addr2: "(○○동, ○○빌딩 5층)", addr: "서울시 ○○구 ○○로 123 (○○동, ○○빌딩 5층)", phone: "010-0000-0000", email: "user@example.com", id: "hong01" };

  // 견적 카트
  var cart = store.get("full.cart", null);
  if (!cart) { cart = [{ mid: 1, band: 1, at: today() + " 09:12" }, { mid: 2, band: 0, done: true, at: "2026-12-15 14:30" }]; store.set("full.cart", cart); }
  cart.forEach(function (c, i) { if (!c.at) c.at = "2026-12-1" + (i % 9) + " 10:0" + (i % 10); });
  function nowStr() { var d = new Date(); return today() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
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
    el.innerHTML = (opt.noFind ? "" : '<div class="grid-tools">' + (opt.tools || "") + '<span class="spacer"></span><input class="field gq" type="search" placeholder="' + (opt.findPh || "표 안에서 찾기") + '" aria-label="' + (opt.findPh || "표 안에서 찾기") + '"></div>') +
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

  // 푸터를 첫 화면 아래로: 상단 메뉴 높이를 재서 본문 최소 높이에 반영 (창 크기 바뀌면 다시 계산)
  function fitHead() { var h = document.getElementById("site-head"); if (h) document.documentElement.style.setProperty("--headh", h.offsetHeight + "px"); }
  window.addEventListener("load", fitHead); window.addEventListener("resize", fitHead); setTimeout(fitHead, 0);

  // ---------- 구매자: 로그인 안내 / 물질 상세 ----------
  function loginGuide(next) {
    return modal("로그인 후 볼 수 있습니다", '<div class="center-msg"><div class="big">🔒</div><p>물질 상세 정보와 금액은 회원만 볼 수 있습니다.<br>로그인하거나 회원가입을 해 주세요.</p></div>',
      '<a class="btn ghost" href="SCR-M-02.html">회원가입</a><a class="btn primary" href="SCR-M-01.html?next=' + encodeURIComponent(next || location.pathname.split("/").pop() + location.search) + '">로그인</a>');
  }
  function detail(m) {
    if (!isMember) return loginGuide();
    var first = -1; for (var j = 0; j <= m.max; j++) if (!m.sale || bandOk(m, j)) { first = j; break; }
    var opts = BANDS.slice(0, m.max + 1).map(function (b, i) {
      var ok = !m.sale || bandOk(m, i);
      var price = m.sale ? (ok ? '<span class="price">' + money(m.price["t" + i][0], m.price["t" + i][1]) + "</span>" : '<span class="muted" style="font-size:12px">판매하지 않는 구간</span>') : "";
      return '<label' + (ok ? "" : ' class="off"') + '><span><input type="radio" name="band" value="' + i + '"' + (i === first ? " checked" : "") + (ok ? "" : " disabled") + "> " + b + "</span>" + price + "</label>";
    }).join("");
    var optHtml = m.sale ? '<p style="font-weight:700;margin:14px 0 6px">선택 항목</p><div class="opts"><label class="check"><input type="checkbox" name="o-doc"> 개별등록서류 작성 대행 <small class="muted">(' + money(m.price.doc[0], m.price.doc[1]) + ')</small></label>' + (resolveApp(m).hide.indexOf("exp") < 0 ? '<label class="check"><input type="checkbox" name="o-exp"> 노출 시나리오 작성 <small class="muted">(별도 협의 α)</small></label>' : "") + '</div><div id="brk" style="margin-top:12px"></div>' : "";
    var mm = modal("물질 상세", '<dl class="kv"><dt>화학물질명</dt><dd>' + esc(m.name) + " <small class=\"muted\">" + esc(m.en) + "</small></dd><dt>CAS 번호</dt><dd>" + m.cas + "</dd><dt>KE 번호</dt><dd>" + m.ke + "</dd><dt>최대 등록톤수</dt><dd>" + maxTon(m) + "</dd></dl>" +
      '<p style="font-weight:700;margin:0 0 8px">등록 톤수 선택</p><div class="tons">' + opts + "</div>" + optHtml +
      (m.sale ? '<p class="muted" style="font-size:12px;margin-top:10px">필수 항목(협의체 운영비용, 행정비용)은 항상 포함되고, 10톤 이상을 고르면 위해성 자료(유해성 파트)가 자동으로 들어갑니다. 금액은 부가세 별도' + (hasEUR(m) ? ", 원화는 " + FX.date + " " + FX.src + " 환산" : "") + "입니다.</p>" : '<p class="note">이 물질은 문의로 진행합니다. 톤수를 고르고 [문의하기]를 누르면 담당자가 연락드립니다.</p>'),
      m.sale ? '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-act="add">견적 카트에 담기</button>' : '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-act="ask">문의하기</button>', m.sale);
    function cur() { var r = $("input[name=band]:checked", mm); return { band: r ? +r.value : 0, opt: { doc: !!($("[name=o-doc]", mm) || {}).checked, exp: !!($("[name=o-exp]", mm) || {}).checked } }; }
    function brk() {
      if (!m.sale) return; var s = cur(), c = calc(m, s.band, s.opt);
      $("#brk", mm).innerHTML = '<table class="grid mini"><thead><tr><th>항목</th><th class="right">금액</th></tr></thead><tbody>' + c.lines.map(function (l) { return "<tr><td>" + esc(l.n) + '</td><td class="right">' + (l.alpha ? "별도 협의(α)" : money(l.v, l.cur) + (l.cur !== "KRW" && l.v != null ? ' <small class="muted">(약 ' + num(l.krw) + "원)</small>" : "")) + "</td></tr>"; }).join("") + '</tbody><tfoot><tr><th>합계 (부가세 별도)</th><th class="right">' + (c.eur ? "약 " : "") + num(c.krw) + "원" + (c.alpha ? " + α" : "") + "</th></tr></tfoot></table>";
    }
    mm.addEventListener("change", brk); brk();
    mm.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var s = cur();
      if (b.dataset.act === "add") { cart.push({ mid: m.id, band: s.band, opt: s.opt, at: nowStr() }); saveCart(); mm.close(); modal("견적 카트에 담았습니다", "<p>" + esc(m.name) + " · " + BANDS[s.band] + (optText(s.opt) !== "-" ? " · " + optText(s.opt) : "") + "</p>", '<button class="btn ghost" data-close>계속 검색</button><a class="btn primary" href="SCR-M-05.html">견적 카트 보기</a>'); }
      else { mm.close(); askDone(m, s.band); }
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
    // 같은 회사 가입 확인 (FR-10): [가입 확인] 전에는 기업 정보 칸을 숨김. 가입된 회사면 기존 정보 확인만, 처음이면 입력
    var biz = null, f1 = $("#bizno").closest(".form"), coEls = [], after = false;
    Array.prototype.slice.call(f1.children).forEach(function (el) { if (after && el.id !== "biz-exist") coEls.push(el); if (el.id === "biz-msg") after = true; });
    coEls.forEach(function (el) { (el.matches("[required]") ? [el] : []).concat($all("[required]", el)).forEach(function (i) { i.dataset.rq = "1"; }); });
    function setCo(on) { coEls.forEach(function (el) { el.style.display = on ? "" : "none"; }); $all("[data-rq]", f1).forEach(function (i) { if (on) i.setAttribute("required", ""); else i.removeAttribute("required"); }); }
    setCo(false);
    $("#bizno").addEventListener("input", function () { biz = null; setCo(false); $("#biz-exist").style.display = "none"; $("#biz-ok").checked = false; $("#biz-edit").checked = false; $("#biz-edit-note").style.display = "none"; });
    $all("[name=biz-mode]").forEach(function (r) { r.addEventListener("change", function () { var ed = $("#biz-edit").checked; $("#biz-edit-note").style.display = ed ? "" : "none"; setCo(ed); var bf = $("#bizfile"); if (ed) { bf.removeAttribute("required"); $("#bizfile-l").classList.remove("req"); } else $("#bizfile-l").classList.add("req"); }); });
    $("#biz-check").addEventListener("click", function () {
      var v = $("#bizno").value.trim(), m = $("#biz-msg");
      if (!/^\d{3}-\d{2}-\d{5}$/.test(v)) { m.innerHTML = '<span class="err">사업자등록번호는 000-00-00000 형식으로 입력해 주세요.</span>'; return; }
      biz = v === "123-45-67890" ? "exists" : "new";
      m.innerHTML = biz === "exists" ? '<b style="color:#1d4ed8">이미 가입된 회사입니다.</b> 아래 기존 정보를 확인해 주세요.' : '<b style="color:#16a34a">처음 가입하는 회사입니다.</b> 사업자등록증을 올리고 아래 기업 정보를 입력해 주세요.';
      $("#biz-exist").style.display = biz === "exists" ? "" : "none"; setCo(biz === "new"); $("#bizfile-l").classList.add("req");
    });
    function show(n) {
      step = n; secs.forEach(function (s, i) { s.hidden = i !== n; });
      lis.forEach(function (l, i) { l.className = i < n ? "done" : i === n ? "on" : ""; }); window.scrollTo(0, 0);
    }
    function valid(sec) {
      var ok = true, msg = "필수 항목(*)을 모두 입력하거나 동의해 주세요.";
      $all("[required]", sec).forEach(function (i) { var bad = i.type === "checkbox" ? !i.checked : !i.value.trim(); i.classList.toggle("invalid", bad); if (bad) ok = false; });
      if (ok && sec.contains($("#bizno"))) {
        if (!biz) { ok = false; msg = "사업자등록번호를 넣고 [가입 확인]을 눌러 주세요."; }
        else if (biz === "exists" && !$("#biz-ok").checked && !$("#biz-edit").checked) { ok = false; msg = "기존 회사 정보가 맞는지, 바뀌었는지 골라 주세요."; }
      }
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

  // 견적서: 물질별(개별) 양식과 통합(여러 물질) 양식 (FR-17, FR-64) — 실제 견적서 배치에 맞춘 A4 양식
  function sealImg(cls) { return window.WMIMG && WMIMG.seal ? '<img class="' + (cls || "qseal") + '" src="' + WMIMG.seal + '" alt="직인">' : ""; }
  function qmName(o) { return esc(o.name) + (o.title && o.name.indexOf(o.title) < 0 ? " " + esc(o.title) : ""); }
  // ── 통일 견적서 (2026-12-19 샘플 quotesample/견적서_통일샘플.html): 위·아래는 물질별·통합이 같고 가운데 금액 표만 다름 ──
  // 고정 문구(요구사항 FR-17): 슬로건 · 하단 문구 · 발급 사이트 이름 · 문의 메일 설명
  var QFIX = { slogan: "“사람을 먼저 생각하고, 기술에 도전하는 기업”", tag: "Chemical Management Expert Group, TO21", site: "LOAHUB 참조권 구매사이트", mail: "K-REACH 대표 메일" };
  function dash(v) { return v != null && String(v).trim() ? esc(v) : "-"; }
  function lbl(t) { return '<span class="lbl">' + t.split("").map(function (c) { return "<span>" + c + "</span>"; }).join("") + "</span>"; }
  function qkv(rows) { return '<table class="qkv">' + rows.map(function (r) { return "<tr><th>" + lbl(r[0]) + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</table>"; }
  function qlogoImg() { return window.WMIMG && (WMIMG.qlogo || WMIMG.logo) ? '<img class="qlogo" src="' + (WMIMG.qlogo || WMIMG.logo) + '" alt="TO21">' : '<span class="logo">TO21</span>'; }
  function addrOf(o) { var a1 = o.addr1 != null ? o.addr1 : (o.addr || ""); return { a1: (o.zip ? "(" + esc(o.zip) + ") " : "") + dash(a1), a2: o.addr1 != null ? esc(o.addr2 || "") : "" }; }
  function wsep() { return '<span class="sep">|</span>'; }
  // 공급받는자(구매자, 왼쪽) · 공급자(판매자, 오른쪽): 같은 줄에 같은 항목
  function partyTable(qm) {
    var s = qset(), b = ME, ab = addrOf(b), as = addrOf(s);
    var who = function (l, r) { return '<td class="who" colspan="2">' + l + '</td><td class="gap"></td><td class="who" colspan="2">' + r + "</td>"; };
    var kvr = function (k, l, r, rc) { return '<td class="k">' + (k ? lbl(k) : "") + "</td><td>" + l + '</td><td class="gap"></td><td class="k">' + (k ? lbl(k) : "") + "</td><td" + (rc ? ' class="' + rc + '"' : "") + ">" + r + "</td>"; };
    return '<table class="qparty"><colgroup><col style="width:12%"><col style="width:35%"><col style="width:6%"><col style="width:12%"><col style="width:35%"></colgroup>' +
      '<tr class="hd"><th colspan="2"><span class="tt">공급받는자</span><span class="ts">(구매자)</span></th><th class="gap"></th><th colspan="2"><span class="tt">공급자</span><span class="ts">(판매자)</span></th></tr>' +
      "<tr>" + who("<b>" + dash(b.company) + "</b>" + wsep() + dash(b.url), "<b>" + dash(s.co) + "</b>" + wsep() + dash(s.url)) + "</tr>" +
      '<tr class="co">' + who("<b>" + dash(b.name) + (b.title ? " " + esc(b.title) : "") + "</b>" + wsep() + dash(b.phone) + wsep() + dash(b.email), "<b>" + qmName(qm) + "</b>" + wsep() + dash(qm.tel) + wsep() + dash(qm.email)) + "</tr>" +
      "<tr>" + kvr("사업자번호", dash(b.bizno), dash(s.bizno)) + "</tr>" +
      "<tr>" + kvr("대표자", dash(b.ceo), dash(s.ceo) + '<span class="in">(인)' + sealImg("qseal") + "</span>", "sealcell") + "</tr>" +
      "<tr>" + kvr("주소", ab.a1, as.a1) + "</tr>" +
      "<tr>" + kvr("", ab.a2, as.a2) + "</tr>" +
      '<tr class="last">' + kvr("전화번호", dash(b.tel), dash(s.tel)) + "</tr></table>";
  }
  function quoteHead(no, total, alpha, qm) {
    var s = qset();
    return '<div class="qhd keep"><div class="qno">견적번호 : <b>' + esc(no) + "</b></div>" +
      '<div class="qbrand"><div class="l">' + qlogoImg() + '<div class="slogan">' + QFIX.slogan + '</div></div><div class="t">견적서</div></div>' +
      partyTable(qm) +
      '<div class="qcond">' + qkv([["용역기간", esc(s.term)], ["납품장소", dash(ME.company)], ["대금지불조건", esc(s.pay)]]) + qkv([["견적일자", korDate()], ["견적유효기간", esc(s.valid)]]) + "</div>" +
      '<div class="qsum"><div class="amt">견적금액 :<em>' + amt(total, alpha) + '</em>원 (VAT 별도)</div><div class="unit">(단위: 원)</div></div></div>';
  }
  // [비고] 상자: ① 공통 비고(SCR-A-12) → ② 상품별 견적서 비고(SCR-A-04-1, 통합은 모든 물질에 같은 문장은 한 번만, 다른 문장은 물질 이름 아래) → 외화가 있을 때만 환율 기준
  function notesHtml(mats, fx) {
    var s = qset(), p = function (l) { return '<p class="nl">' + esc(l) + "</p>"; };
    var cn = String(s.notes || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean); // 공통 비고(SCR-A-12): 입력한 줄 그대로
    var lines = function (m) { return String(m.memo || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean); }; // 견적서 비고(SCR-A-04-1): 입력한 줄 그대로(같은 줄을 여러 번 써도 모두)
    var common = [], per = [];
    if (mats.length > 1) mats.forEach(function (m) { lines(m).forEach(function (l) { if (common.indexOf(l) < 0 && mats.every(function (x) { return lines(x).indexOf(l) >= 0; })) common.push(l); }); }); // 통합: 모든 물질에 똑같이 있는 줄만 한 번
    mats.forEach(function (m) { var own = lines(m).filter(function (l) { return common.indexOf(l) < 0; }); if (own.length) per.push({ m: m, own: own }); });
    if (mats.length === 1 && per.length) { common = per[0].own; per = []; } // 물질별: 소제목 없이 그대로
    return '<div class="qnotes"><h4>[비고]</h4>' +
      cn.map(p).join("") + common.map(p).join("") +
      per.map(function (x) { return '<p class="nt">' + esc(x.m.en || x.m.name) + " (CAS No. " + esc(x.m.cas) + ")</p>" + x.own.map(p).join(""); }).join("") + // 줄 단위로 쪽을 나눌 수 있게 묶지 않음(paginateQuote)
      (fx ? '<p class="nl fxnote">※ 환율: 한국수출입은행 매매기준율(영업일 11시 고시, 이전·휴일은 직전 영업일) · ' + esc(FX.date) + " USD " + num(FX.USD) + "원, EUR " + num(FX.EUR) + "원</p><p class=\"nl\">※ 외화 금액의 원화 환산액은 참고용이며, 실제 청구 금액은 세금계산서 발행일의 환율로 다시 계산합니다.</p>" : "") + "</div>";
  }
  function quoteFoot(no) {
    var s = qset();
    return '<div class="keep qfootw"><div class="qfoot"><div>본 견적서는 <b>' + QFIX.site + "</b>에서 발급한 문서입니다.<br>" +
      '<span class="nw">견적번호 ' + esc(no) + '</span><span class="sep">·</span><span class="nw">발급일시 ' + esc(issuedAt()) + '</span><br><span class="nw">문의 ' + dash(s.email) + " (" + QFIX.mail + ")</span></div>" + qlogoImg() + "</div>" +
      '<p class="qtag">' + QFIX.tag + "</p></div>";
  }
  function amt(v, a) { return '<span class="nw">' + num(v) + (a ? " + α" : "") + "</span>"; }
  var FXSYM = { EUR: "€", USD: "$" };
  function fxLine(v, c) { return '<span class="fx">' + (FXSYM[c] || c) + " " + num(v) + " × " + num(FX[c]) + "원</span>"; }
  function quoteDoc(items, no, kind) {
    items = items.map(function (it) { return { mid: it.mid, band: it.band, opt: it.opt || {} }; });
    if (items.length === 1 && kind !== "통합") {
      var it = items[0], m = mById(it.mid), c = calc(m, it.band, it.opt), gi = 0;
      var rows = [1, 2, 3].map(function (g) {
        var ls = c.lines.filter(function (l) { return l.g === g; }); if (!ls.length) return "";
        gi++;
        return '<tr class="grp"><td colspan="4">' + gi + ". " + GROUPS[g] + (g === 1 ? " (CAS No. " + esc(m.cas) + ")" : "") + "</td></tr>" + ls.map(function (l) {
          var fx = l.cur !== "KRW" && l.v != null;
          var unit = l.alpha ? "α" : fx ? '<span class="nw">' + (FXSYM[l.cur] || l.cur) + " " + num(l.v) + '</span><span class="fx">× ' + num(FX[l.cur]) + "원</span>" : amt(l.v);
          return '<tr><td class="ind">• ' + esc(l.n) + '</td><td class="right">' + unit + '</td><td class="center">1</td><td class="right b">' + (l.alpha ? "별도 협의(α)" : amt(l.krw)) + "</td></tr>";
        }).join("");
      }).join("");
      return '<div class="doc qdoc qn q1">' + quoteHead(no, c.krw, c.alpha, m.qm || QM) +
        '<table class="qtab q1tab"><colgroup><col style="width:50%"><col style="width:17%"><col style="width:11%"><col style="width:22%"></colgroup><thead><tr><th>구분</th><th>단가</th><th>건수(종)</th><th>금액(원)</th></tr></thead><tbody>' + rows +
        '</tbody><tfoot><tr><th colspan="3">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right">' + amt(c.krw, c.alpha) + "</th></tr></tfoot></table>" +
        notesHtml([m], c.eur) + quoteFoot(no) + "</div>";
    }
    var tot = 0, anyA = false, anyFx = false, m0 = mById(items[0].mid), mats = [];
    var rows2 = items.map(function (it) {
      var m = mById(it.mid), c = calc(m, it.band, it.opt);
      var g1 = c.lines.filter(function (l) { return l.g === 1; }), ref = g1.reduce(function (a, l) { return a + l.krw; }, 0);
      var fxl = g1.filter(function (l) { return l.cur !== "KRW" && l.v != null; });
      var d = c.lines.filter(function (l) { return l.k === "doc"; })[0], x = c.lines.filter(function (l) { return l.k === "exp"; })[0], st = c.lines.filter(function (l) { return l.k === "stamp"; })[0];
      tot += c.krw; anyA = anyA || c.alpha; anyFx = anyFx || c.eur; if (mats.indexOf(m) < 0) mats.push(m);
      return '<tr><td class="center nw">' + esc(m.cas) + "</td><td>" + esc(m.en || m.name) + '</td><td class="center nwb">' + BANDS[it.band] + '</td><td class="right">' + amt(ref) + fxl.map(function (l) { return fxLine(l.v, l.cur); }).join("") +
        '</td><td class="right">' + (st ? amt(st.krw) : "-") + '</td><td class="right">' + (d ? amt(d.krw) : "-") + '</td><td class="right">' + (x ? (x.alpha ? "α" : amt(x.krw)) : "-") + '</td><td class="right b">' + amt(c.krw, c.alpha) + "</td></tr>";
    }).join("");
    return '<div class="doc qdoc qn q2">' + quoteHead(no, tot, anyA, m0.qm || QM) +
      '<table class="qtab q2tab"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:11%"><col style="width:16%"><col style="width:11%"><col style="width:10%"><col style="width:10%"><col style="width:18%"></colgroup>' +
      '<thead><tr><th rowspan="2">CAS No.</th><th rowspan="2">물질명</th><th rowspan="2">등록톤수</th><th rowspan="2">참조권<br>구매비용</th><th rowspan="2">수수료<br><small>(정부수입인지)</small></th><th colspan="2">컨설팅비용</th><th rowspan="2">금&nbsp;&nbsp;액</th></tr><tr><th>개별서류<br>작성대행</th><th>노출<br>시나리오</th></tr></thead><tbody>' + rows2 +
      '</tbody><tfoot><tr><th colspan="7">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right"><span class="nw">₩ </span>' + amt(tot, anyA) + "</th></tr></tfoot></table>" +
      '<p class="qsm">참조권 구매비용 = 협의체 운영비용 + 시험자료 참조권 + 위해성 자료(유해성 파트, 10톤 이상) + 컨설팅 기관의 참조권 행정비용</p>' +
      notesHtml(mats, anyFx) + quoteFoot(no) + "</div>";
  }
  function issuedAt() { var d = new Date(); return today() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function korDate() { var t = today().split("-"); return t[0] + "년 " + t[1] + "월 " + t[2] + "일"; }
  function quoteModal(title, items, no, kind) {
    var mm = modal(title + " (A4)", quoteDoc(items, no, kind), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-qpdf>PDF 다운로드</button>', true);
    mm.querySelector(".modal").classList.add("a4m");
    mm.addEventListener("click", function (e) { if (e.target.closest("[data-qpdf]")) savePdf(mm.querySelector(".qdoc"), "견적서_" + no + ".pdf"); });
    return mm;
  }
  function openQuote(items, kind) {
    var seq = store.get("full.qseq", 0) + 1; store.set("full.qseq", seq);
    var no = "Q-" + ymdCompact() + "-" + ("00" + seq).slice(-3);
    var hist = store.get("full.quotes", []); hist.unshift({ no: no, date: today(), kind: kind, items: items }); store.set("full.quotes", hist);
    return quoteModal("견적서 보기", items, no, kind);
  }

  // 공지사항 목록: 정렬·페이지 크기 (FR-72)
  init["SCR-P-06"] = function () {
    var list = (window.MOCK_NOTICES || []).slice();
    grid($("#ngrid"), [
      { key: "id", label: "번호", cls: "center" },
      { key: "title", label: "제목", render: function (n) { return '<a href="SCR-P-06-1.html?id=' + n.id + '">' + esc(n.title) + "</a>" + (n.files && n.files.length ? ' <span title="첨부파일">📎</span>' : "") + (n.isNew ? ' <span class="new-badge">New</span>' : ""); } },
      { key: "target", label: "공개 대상", cls: "center" },
      { key: "date", label: "작성일", cls: "center" }
    ], list, { pager: true, findPh: "제목으로 찾기" });
  };
  init["SCR-M-05"] = function () {
    if (!needMember()) return;
    var sel = new Set(cart), g;
    function idx(r) { return cart.indexOf(r); }
    function draw() {
      var el = $("#cart");
      if (!cart.length) { el.innerHTML = '<div class="empty">견적 카트가 비어 있습니다. <a href="SCR-P-02.html">물질 검색</a></div>'; return; }
      g = grid(el, [
        { label: '<input type="checkbox" id="chk-all" checked aria-label="전체 선택">', nosort: true, render: function (r) { return '<input type="checkbox" class="chk" value="' + idx(r) + '"' + (sel.has(r) ? " checked" : "") + ' aria-label="선택">'; } },
        { key: "at", label: "담은 일시" },
        { label: "물질", v: function (r) { return mById(r.mid).name; }, render: function (r) { return "<b>" + esc(mById(r.mid).name) + "</b>" + (r.done ? ' <span class="tag ok" title="날인본을 올려 접수된 품목입니다. 필요 없으면 삭제하세요.">신청 완료</span>' : ""); } },
        { label: "CAS", v: function (r) { return mById(r.mid).cas; } },
        { label: "등록 톤수", v: function (r) { return r.band; }, render: function (r) { return BANDS[r.band]; } },
        { label: "선택 항목", v: function (r) { return optText(r.opt); } },
        { label: "양식", v: function (r) { return template(mById(r.mid)); }, render: function (r) { return '<span class="tag">' + template(mById(r.mid)) + "</span>"; } },
        { label: "금액(원화, 부가세 별도)", cls: "right", v: function (r) { return calc(mById(r.mid), r.band, r.opt).krw; }, render: function (r) { return amtText(r.mid, r.band, r.opt); } },
        { label: "", nosort: true, render: function (r) { return '<a class="btn sm" href="SCR-M-06.html?i=' + idx(r) + '">참조권 구매신청서 작성</a>'; } },
        { label: "", nosort: true, render: function (r) { return '<button class="btn sm ghost" data-del="' + idx(r) + '">삭제</button>'; } }
      ], cart, { pager: true, dateKey: "at", findPh: "물질명·CAS 번호로 찾기", tools: '<span class="muted" style="font-size:13px">담은 기간</span><input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일">' });
    }
    draw();
    document.addEventListener("change", function (e) {
      if (e.target.id === "chk-all") { cart.forEach(function (r) { if (e.target.checked) sel.add(r); else sel.delete(r); }); $all(".chk").forEach(function (c) { c.checked = e.target.checked; }); return; }
      if (e.target.classList.contains("chk")) { var r = cart[+e.target.value]; if (e.target.checked) sel.add(r); else sel.delete(r); }
    });
    document.addEventListener("click", function (e) {
      var d = e.target.closest("[data-del]"); if (d) { var r = cart[+d.dataset.del]; sel.delete(r); cart.splice(+d.dataset.del, 1); saveCart(); draw(); return; }
      var q = e.target.closest("[data-quote]"); if (!q) return;
      var list = cart.filter(function (r) { return sel.has(r); });
      if (!list.length) { toast("견적서를 받을 물질을 골라 주세요."); return; }
      if (q.dataset.quote === "all") openQuote(list, "통합");
      else { var sum = 0;
        var h = '<p class="muted" style="margin:0 0 10px;font-size:13px">고른 물질마다 견적서를 따로 발급합니다. 보려는 물질의 [견적서 보기]를 누르세요.</p><ul class="qpick">' + list.map(function (it, i) { var m = mById(it.mid), c = calc(m, it.band, it.opt || {}); sum += c.krw; return '<li><span class="no">' + (i + 1) + '</span><div><div class="nm">' + esc(m.name) + '</div><div class="sub">CAS No. ' + m.cas + " · " + BANDS[it.band] + " · " + template(m) + '</div></div><span class="am">' + num(c.krw) + (c.alpha ? " + α" : "") + '원</span><button class="btn sm primary" data-one="' + i + '" type="button">견적서 보기</button></li>'; }).join("") + '</ul><div class="qpick-sum"><span class="muted">' + list.length + '개 물질 · 부가세 별도</span><b>합계 ' + num(sum) + "원</b></div>";
        var mm = modal("물질별 견적서", h, '<button class="btn ghost" data-close>닫기</button>');
        mm.addEventListener("click", function (ev) { var o = ev.target.closest("[data-one]"); if (o) openQuote([list[+o.dataset.one]], "물질별"); }); }
    });
    if (body.dataset.open === "quote" && cart.length) openQuote(cart.slice(), "통합");
  };

  // 참조권 구매신청서: 맨 위 구매 동의사항·구매자 정보 → 저장 → 실제 양식 미리보기·A4 PDF (FR-22, FR-24, FR-26, FR-65, FR-67)
  var WMC = {};
  function wmBg(txt) { // 워터마크: 화산협 KCIA 로고 / 티오이십일 로고 이미지를 흐리게 반복 (실제 서비스는 관리자가 올린 이미지)
    if (window.WMIMG) return "url(" + (txt === "KCIA" ? WMIMG.kcia : WMIMG.to21) + ")";
    if (!WMC[txt]) { var c = document.createElement("canvas"); c.width = 460; c.height = 330; var g = c.getContext("2d"); g.translate(230, 165); g.rotate(-Math.PI / 6); g.font = "900 104px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(37,99,235,0.11)"; g.fillText(txt, 0, 0); WMC[txt] = c.toDataURL("image/png"); }
    return "url(" + WMC[txt] + ")"; }
  function fill(s, v) { return esc(s).replace(/\{\{(\S+?)\}\}/g, function (_, k) { return v[k] != null ? esc(v[k]) : "{{" + k + "}}"; /* 문장 안 값은 태그 없이 (PDF 겹침 방지) */ }); }
  // 물질별 신청서 문구 (FR-67): 상품 입력 > 공통 양식. 칸마다 공통 따름(inh) / 직접 입력(cus) / 표시 안 함(hide)
  var COMMONAPP = {
    kc: { foot: "", alpha: "nc", notes: ["1. 본 참조권 신청서 내 항목별 비용은 1,000톤 이상 기존화학물질의 등록유예기간(2021년 12월 31일)의 종료와 함께 확정된 금액이다. 단, 협의체의 결정에 따라 최종비용은 변동될 수 있다.", "2. 참조권 구매항목 중, ‘협의체 운영비용’과 ‘위해성에 관한 자료’는 규약당사자의 선도적인 공동등록 대응과 초기 투자비용 분담, 시간경과에 따른 이자를 반영하기 위해 규약당사자와 규약당사자가 아닌 공동제출의무자의 구매비용의 비율은 0.8:1로 정하여 계산되었다.", "3. ‘위해성에 관한 자료’ 비용에는 기 작성된 위해성에 관한 자료를 참조하는 비용에 신규로 신청업체의 정보를 추가하기 위한 별도의 비용이 발생한다.", "4. 상기 참조권 판매비용에는 물가상승률*이 반영되어 있다. (* 한국은행에서 보도하는 해당연도 1월의 전년동월대비 생산자물가지수 상승률(%))"] },
    to: { foot: "", alpha: "none", notes: ["1. 본 참조권 신청서 내 항목별 비용은 2021년 12월 31일까지의 참조권 구매자 수를 확정하여 산정한 금액이다. 단, 협의체의 결정에 따라 최종비용은 변동될 수 있다.", "2. 참조권 구매항목 중, ‘협의체 운영비용’는 협약당사자의 선도적인 공동등록 대응과 초기 투자비용 분담, 시간경과에 따른 이자를 반영하기 위해 협약당사자와 협약당사자가 아닌 공동제출의무자의 구매비용의 비율은 0.8:1로 정하여 계산되었다."] }
  };
  var ALPHA = {
    nc: ["비발암물질인 경우, 등록하려는 용도 당(α) : 300만원 (부가세 별도)", "* 전문가/소비자 용도가 있는 경우, 용도 당(α) : 100만원 추가 (부가세 별도)", "* 제조는 등록하려는 용도로 간주하여 300만원 추가"],
    ncc: ["비발암물질인 경우, 등록하려는 용도 당(α) : 300만원 (부가세 별도)", "발암물질인 경우, 등록하려는 용도 당(α) : 350만원 (부가세 별도)", "* 전문가/소비자 용도가 있는 경우, 용도 당(α) : 100만원 추가 (부가세 별도)", "* 제조는 등록하려는 용도로 간주 : 300만원(비발암) 혹은 350만원(발암) 추가"]
  };
  var ALPHA_NAME = { nc: "비발암만", ncc: "비발암+발암", none: "없음" };
  function N(a) { return a.map(function (s, i) { return (i + 1) + ". " + s.replace(/^\d+\.\s*/, ""); }); } // 예시 데이터 번호 붙이기
  function appDef() { return { foot: { m: "inh", t: "" }, notes: { m: "inh", list: [] }, alpha: { m: "inh", type: "nc" }, hide: [] }; }
  var APP0 = {
    1: { foot: { m: "cus", t: "* 협의체의 최대 등록 톤수구간은 100톤 이상 1,000톤 미만으로 등록함에 따라 본 협의체는 1,000톤 미만 참조권만 판매" }, notes: { m: "cus", list: N(["본 참조권 신청서 내 항목별 비용은 100톤 이상 1,000톤 미만 기존화학물질의 등록유예기간(2024년 12월 31일)의 종료와 함께 확정된 금액이다. 단, 협의체의 결정에 따라 최종비용은 변동될 수 있다.", COMMONAPP.kc.notes[1], "구매자는 한국환경공단에 업체 단위로 직접 시험자료를 구매한 후 그 결과를 판매자에게 통보해야 한다(시험자료 사용승인비용은 기업구분에 따라 변동될 수 있다).", COMMONAPP.kc.notes[2], COMMONAPP.kc.notes[3]]) }, alpha: { m: "inh", type: "nc" }, hide: [] },
    2: { foot: { m: "inh", t: "" }, notes: { m: "inh", list: [] }, alpha: { m: "cus", type: "ncc" }, hide: [] },
    6: { foot: { m: "cus", t: "* 협의체 최대 등록톤수는 1,000톤 이상이며, 소비자용도가 없는 미분류 물질로 제출서류를 간소화하여 등록함에 따라 본 협의체는 100톤 미만 참조권만 판매" }, notes: { m: "inh", list: [] }, alpha: { m: "hide", type: "nc" }, hide: ["exp"] },
    7: { foot: { m: "inh", t: "" }, notes: { m: "cus", list: N(["본 참조권 신청서 내 항목별 비용은 1,000톤 이상 등록대상기존화학물질의 등록유예기간(2018년 6월 30일)의 종료와 함께 확정된 금액이다. 단, 협의체의 결정에 따라 최종비용은 변동될 수 있다.", COMMONAPP.kc.notes[1], COMMONAPP.kc.notes[2], COMMONAPP.kc.notes[3]]) }, alpha: { m: "inh", type: "nc" }, hide: [] }
  };
  var PAPP = store.get("full.papp", {});
  M.forEach(function (m) { m.app = PAPP[m.id] || APP0[m.id] || appDef(); });
  function resolveApp(m) {
    var a = m.app || appDef(), base = COMMONAPP[m.kcia ? "kc" : "to"];
    function pick(f, cusVal, baseVal) { return a[f].m === "cus" ? { v: cusVal, src: "p" } : a[f].m === "hide" ? { v: null, src: "h" } : { v: baseVal, src: "c" }; }
    return { foot: pick("foot", a.foot.t, base.foot), notes: pick("notes", a.notes.list, base.notes), alpha: pick("alpha", a.alpha.type, base.alpha), hide: a.hide || [] };
  }
  function appDiff(m) { var a = m.app || appDef(), d = []; if (a.foot.m !== "inh") d.push("각주"); if (a.notes.m !== "inh") d.push("비고"); if (a.alpha.m !== "inh") d.push("α 안내"); if ((a.hide || []).length) d.push("뺀 항목"); return d; }
  function visItems(m) { var h = resolveApp(m).hide; return ITEMS.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return h.indexOf(o.x.k) < 0; }); }
  function groupHead(vis, j) { var o = vis[j], g = o.i < 6 ? 0 : 1, first = j === 0 || ((vis[j - 1].i < 6 ? 0 : 1) !== g); if (!first) return ""; var n = vis.filter(function (v) { return (v.i < 6 ? 0 : 1) === g; }).length; return '<td rowspan="' + n + '">' + (g ? "컨설팅 수수료" : "협의체 참조권") + "</td>"; }
  function agreeRows(m, st, withCtl) {
    function pr(k) { var p = m.price[k] || [null, "KRW"]; return k === "exp" && p[0] == null ? "α (별도 협의)" : money(p[0], p[1]); }
    var on = { op: true, adm: true, doc: st.opt.doc, exp: st.opt.exp, risk: st.opt.risk }; on["t" + st.band] = true;
    var vis = visItems(m);
    return vis.map(function (o, j) {
      var x = o.x, i = o.i, head = groupHead(vis, j), ctl;
      var name = x.n + (x.need === "필수" ? "(필수)" : x.need === "선택" || x.need === "선택, α" ? "(선택)" : "");
      if (!withCtl) ctl = '<b>' + (on[x.k] ? "O" : "-") + "</b>";
      else if (x.band != null) ctl = bandOk(m, x.band) ? '<label class="check"><input type="radio" name="ag-band" value="' + x.band + '"' + (x.band === st.band ? " checked" : "") + '> 동의</label>' : '<span class="muted">판매 안 함</span>';
      else if (x.need === "필수") ctl = '<label class="check" title="필수 항목은 바꿀 수 없습니다"><input type="checkbox" checked disabled> 동의 <small class="muted">(필수)</small></label>';
      else if (x.k === "risk") ctl = '<label class="check"><input type="checkbox" name="ag-risk"' + (st.opt.risk ? " checked" : "") + (st.band >= 1 ? "" : " disabled") + '> 동의</label>';
      else ctl = '<label class="check"><input type="checkbox" name="ag-' + x.k + '"' + (on[x.k] ? " checked" : "") + '> 동의</label>';
      var gs = i >= 6 && (j === 0 || vis[j - 1].i < 6);
      return '<tr class="' + (i < 6 ? "g-ref" : "g-con") + (gs ? " g-start" : "") + '">' + head + "<td>" + name + "</td><td>" + x.t + "</td>" + (withCtl ? '<td class="right">' + pr(x.k) + "</td>" : "") + '<td class="center">' + ctl + "</td></tr>";
    }).join("") + cuRow(st, withCtl);
  }
  // 소비자용도 유무(O/X)(필수) (FR-70): 모든 양식
  function cuRow(st, withCtl) {
    var ctl = withCtl ? '<span class="cu-pick"><label class="check"><input type="radio" name="ag-cu" value="O"' + (st.cu === "O" ? " checked" : "") + '> O</label><label class="check"><input type="radio" name="ag-cu" value="X"' + (st.cu === "X" ? " checked" : "") + '> X</label></span>' : "<b>" + (st.cu || "") + "</b>";
    return '<tr class="g-cu g-start"><td colspan="2"><b>소비자용도 유무(O/X)(필수)</b></td><td>-</td>' + (withCtl ? "<td></td>" : "") + '<td class="center">' + ctl + "</td></tr>";
  }
  function costRows(m) {
    var vis = visItems(m);
    return vis.map(function (o, j) { var x = o.x, p = m.price[x.k] || [null, "KRW"];
      return "<tr>" + groupHead(vis, j) + "<td>" + x.n + "</td><td>" + x.t + '</td><td class="right">' + (x.k === "exp" && p[0] == null ? "α" : money(p[0], p[1])) + "</td></tr>"; }).join("");
  }
  function appNotesHtml(m, hl) {
    var r = resolveApp(m), cls = function (src) { return hl && src === "p" ? ' class="hl-p"' : ""; }, out = "";
    if (r.foot.v) out += "<p" + cls(r.foot.src) + ">" + esc(r.foot.v) + "</p>";
    (r.notes.v || []).forEach(function (t) { out += "<p" + cls(r.notes.src) + ">" + esc(t) + "</p>"; }); // 번호는 입력한 그대로
    if (r.alpha.v && ALPHA[r.alpha.v]) out += '<table class="ftab abox' + (hl && r.alpha.src === "p" ? " hl-p" : "") + '"><tr><td>' + ALPHA[r.alpha.v].map(esc).join("<br>") + "</td></tr></table>";
    if (hl) { var h = []; if (r.foot.src === "h") h.push("판매 범위 각주"); if (r.notes.src === "h") h.push("비고 항목"); if (r.alpha.src === "h") h.push("α 안내 박스"); r.hide.forEach(function (k) { h.push("표의 '" + itemName(k) + "' 줄"); }); if (h.length) out += '<p class="hl-h">표시 안 함: ' + h.join(", ") + "</p>"; }
    return out;
  }
  // 실제 양식 전체 (A4)
  function fullApp(m, st, no, hl) {
    var F = (window.APPFORMS || {})[m.kcia ? "kc" : "to"] || { head: [], b1: [], b3: [] }, party = m.kcia ? "규약당사자" : "협약당사자";
    var v = { "물질": "[" + m.en + ", CAS No. " + m.cas + "]", "업체명": st.b.co, "주소": st.b.addr, "계약일": st.b.date.replace(/^(\d+)-(\d+)-(\d+)$/, "$1년 $2월 $3일") };
    function sec(list) { return list.map(function (x) { var t = fill(x[1], v); return x[0] === "t" ? '<h2 class="ftitle">' + t + "</h2>" : x[0] === "h" ? "<h3>" + t + "</h3>" : x[0] === "c" ? '<p class="center">' + t + "</p>" : "<p>" + t + "</p>"; }).join(""); }
    var c = calc(m, st.band, Object.assign({}, st.opt, { noStamp: true }));
    return '<div class="a4doc" style="word-break:keep-all;overflow-wrap:break-word;background-image:' + wmBg(m.kcia ? "KCIA" : "TO21") + '">' + (no ? '<div class="a4no">문서번호 ' + no + "</div>" : "") + sec(F.head) +
      '<div class="keep"><h3 class="center">&lt; 구매 동의사항 &gt;</h3><table class="ftab"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th>구매동의</th></tr></thead><tbody>' + agreeRows(m, st, false) + "</tbody></table>" +
      '<table class="ftab"><tr><th style="width:32%">' + party + "가 아닌<br>공동제출의무자<br>&lt;참조권 구매자&gt;</th><td>업체명 : <b>" + esc(st.b.co) + "</b><br>선임번호(해당 시) : <b>" + esc(st.b.no || "") + "</b><br>주 소 : <b>" + esc(st.b.addr) + "</b><br>대표이사 : <b>" + esc(st.b.ceo) + '</b> <span class="seal">(인)</span></td></tr></table></div>' +
      '<div class="pbreak"></div>' + sec(F.b1) +
      '<div class="pbreak"></div><div class="keep"><h3>[별지 2] 참조권 구매항목별 비용</h3><p class="right" style="margin:0;font-size:12px">(단위 : 원' + (hasEUR(m) ? "·외화" : "") + ', 부가세 별도)</p><table class="ftab"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th>비용</th></tr></thead><tbody>' + costRows(m) + "</tbody></table></div>" +
      appNotesHtml(m, hl) +
      '<div class="pbreak"></div>' + sec(F.b3) + "</div>";
  }
  // A4 PDF: html2pdf(cdnjs) → 실패하면 인쇄 창(PDF로 저장)
  // 견적서 표가 쪽 경계에 걸리면 행 단위로 나누고 다음 쪽에 머리글을 다시 붙인다
  // 금액 입력: 숫자만, 3자리마다 쉼표
  document.addEventListener("input", function (e) { var t = e.target; if (!t.matches || !t.matches("input[data-money]")) return; var d = t.value.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, ""); t.value = d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : ""; });
  function paginateQuote(doc) {
    var mm = doc.offsetWidth / 210, pageH = (297 - 28) * mm, guard = 0;
    function topOf(n) { return n.getBoundingClientRect().top - doc.getBoundingClientRect().top; }
    function botOf(n) { return n.getBoundingClientRect().bottom - doc.getBoundingClientRect().top; }
    var tables = $all("table.qtab", doc);
    tables.forEach(function (tb) {
      while (guard++ < 50) {
        var rows = $all(":scope > tbody > tr", tb), cut = -1;
        for (var i = 1; i < rows.length; i++) { var t0 = topOf(rows[i]), b0 = botOf(rows[i]); if (Math.floor(t0 / pageH) !== Math.floor((b0 - 1) / pageH)) { cut = i; break; } }
        if (cut < 0) { var ft = tb.tFoot; if (ft && rows.length > 1 && Math.floor(topOf(ft) / pageH) !== Math.floor((botOf(ft) - 1) / pageH)) cut = rows.length - 1; }
        if (cut < 0) break;
        var nt = tb.cloneNode(false); $all(":scope > colgroup, :scope > thead", tb).forEach(function (n) { nt.appendChild(n.cloneNode(true)); });
        var nb = document.createElement("tbody"); nt.appendChild(nb);
        rows.slice(cut).forEach(function (r) { nb.appendChild(r); });
        if (tb.tFoot) nt.appendChild(tb.tFoot);
        var sp = document.createElement("div"); sp.className = "qsplit";
        tb.parentNode.insertBefore(sp, tb.nextSibling); sp.parentNode.insertBefore(nt, sp.nextSibling);
        var b = botOf(tb), next = (Math.floor(b / pageH) + 1) * pageH;
        sp.style.height = Math.max(0, next - b + 10 * mm) + "px"; // 다음 쪽 위 여백
        tb = nt;
      }
    });
    // [비고] 상자: 쪽 끝을 넘으면 줄 단위로 나눠 다음 쪽에 "[비고] (계속)" 상자로 이어 씀 (소제목은 다음 줄과 같이 넘김)
    var nbox = $(".qnotes", doc), pad = 4 * mm;
    function fillTo(el, pg) { var end = (pg + 1) * pageH - 3 * mm, b = botOf(el); if (end > b) el.style.minHeight = (el.getBoundingClientRect().height + end - b) + "px"; }
    while (nbox && guard++ < 80) {
      var kids = $all(":scope > p", nbox), cut = -1, bp = Math.floor(topOf(nbox) / pageH);
      for (var k = 0; k < kids.length; k++) { var pk = Math.floor(topOf(kids[k]) / pageH), lim = (pk + 1) * pageH - pad; if (botOf(kids[k]) > lim || pk !== bp) { cut = k; break; } }
      if (cut < 0) break;
      if (cut > 0 && kids[cut - 1].classList.contains("nt")) cut--;
      if (cut === 0) { var sp0 = document.createElement("div"); sp0.className = "qsplit"; nbox.parentNode.insertBefore(sp0, nbox); sp0.style.height = Math.max(0, (bp + 1) * pageH - topOf(nbox) + 10 * mm) + "px"; continue; }
      var nb2 = nbox.cloneNode(false); nb2.style.minHeight = ""; var h = document.createElement("h4"); h.textContent = "[비고] (계속)"; nb2.appendChild(h);
      kids.slice(cut).forEach(function (n) { nb2.appendChild(n); });
      var sp = document.createElement("div"); sp.className = "qsplit"; nbox.parentNode.insertBefore(sp, nbox.nextSibling); sp.parentNode.insertBefore(nb2, sp.nextSibling);
      fillTo(nbox, bp); sp.style.height = Math.max(0, (bp + 1) * pageH - botOf(nbox) + 10 * mm) + "px";
      nbox = nb2;
    }
    // 회사 정보(바닥글)는 마지막 쪽 맨 아래로: 같은 쪽의 마지막 [비고] 상자를 늘려 바닥글 바로 위까지 채움. 바닥글이 쪽 끝을 넘으면 다음 쪽으로
    var f = $(".qfootw", doc), boxes = $all(".qnotes", doc), lastBox = boxes[boxes.length - 1];
    if (f) { var ft = topOf(f), fb = botOf(f), pg = Math.floor(ft / pageH);
      if (Math.floor((fb - 1) / pageH) !== pg) { if (lastBox) fillTo(lastBox, Math.floor(topOf(lastBox) / pageH)); var sp2 = document.createElement("div"); sp2.className = "qsplit"; f.parentNode.insertBefore(sp2, f); sp2.style.height = Math.max(0, (pg + 1) * pageH - botOf(sp2) + 10 * mm) + "px"; ft = topOf(f); fb = botOf(f); pg = Math.floor(ft / pageH); }
      var end = (pg + 1) * pageH - 3 * mm;
      if (end > fb) {
        if (lastBox && Math.floor(topOf(lastBox) / pageH) === pg) lastBox.style.minHeight = (lastBox.getBoundingClientRect().height + end - fb) + "px";
        else f.style.marginTop = (parseFloat(getComputedStyle(f).marginTop) + end - fb) + "px"; } }
  }
  function savePdf(el, name, frame) {
    if (el.classList.contains("qdoc") && !el.dataset.stage) { // 화면 견적서는 그대로 두고 복사본으로 쪽 나눔
      var box = document.createElement("div"); box.className = "pdf-stage"; var cl = el.cloneNode(true); cl.dataset.stage = "1"; box.appendChild(cl); document.body.appendChild(box);
      cl.classList.add("pdfmode"); paginateQuote(cl); savePdf(cl, name, frame); setTimeout(function () { box.remove(); }, 15000); return;
    }
    function run() { el.classList.add("pdfmode"); var w = window.html2pdf().set({ margin: [14, 0, 14, 0], filename: name, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, x: 0, y: 0, foreignObjectRendering: true }, jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }, pagebreak: { mode: ["css", "legacy"], before: ".pbreak", avoid: el.classList.contains("qdoc") ? [".keep", "tr", "p", "h3", ".qhead", ".qinfo", ".q2head", ".qfootw", ".q2lead"] : [".keep", "table", "p", "h3", ".qhead", ".qinfo"] } }).from(el).toPdf();
      if (frame) w = w.get("pdf").then(function (pdf) { var n = pdf.internal.getNumberOfPages(); pdf.setDrawColor(40, 40, 40); pdf.setLineWidth(0.4); for (var i = 1; i <= n; i++) { pdf.setPage(i); pdf.rect(9, 9, 192, 279); } }); // 원본 신청서처럼 쪽마다 네모 테두리
      w.save().then(function () { el.classList.remove("pdfmode"); }); }
    if (window.html2pdf) return run();
    var s = document.createElement("script"); s.src = "assets/vendor/html2pdf.bundle.min.js";
    s.onload = run; s.onerror = function () { toast("PDF 도구를 불러오지 못해 인쇄 창을 엽니다. 'PDF로 저장'을 고르세요."); document.body.classList.add("print-one"); el.classList.add("print-me"); window.print(); setTimeout(function () { el.classList.remove("print-me"); document.body.classList.remove("print-one"); }, 500); };
    document.head.appendChild(s);
  }
  init["SCR-M-06"] = function () {
    if (!needMember()) return;
    var it = cart[+(qs("i") || 0)] || { mid: 1, band: 1, opt: {} };
    var m = mById(it.mid), opt = it.opt || {};
    var st = { band: it.band, cu: "", opt: { doc: !!opt.doc, exp: !!opt.exp, risk: it.band >= 1 }, b: { co: ME.company, no: "", addr: ME.addr, ceo: ME.ceo, date: today() } };
    var saved = null;
    $("#tpl").textContent = template(m) + " · 워터마크 " + watermark(m);
    $("#app").innerHTML = '<div class="panel"><h2>' + esc(m.name) + ' <small class="muted">' + esc(m.en) + " · CAS No. " + m.cas + "</small></h2>" +
      '<h3 class="center" style="margin:6px 0">&lt; 구매 동의사항 &gt;</h3><p class="muted" style="font-size:13px;margin:0 0 8px">견적 카트에서 고른 값으로 미리 체크했습니다. 바꾸면 금액이 다시 계산됩니다. 시험자료 참조권은 1개 구간만 고릅니다.</p>' +
      '<div class="grid-wrap"><table class="grid agree" id="agree"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th class="right">비용</th><th class="center">구매동의</th></tr></thead><tbody>' + agreeRows(m, st, true) + '</tbody><tfoot><tr><th colspan="3" class="right">이번 신청 금액 합계 <small class="muted">(구매 동의 항목, 부가세 별도)</small></th><th class="right" colspan="2" id="appsum"></th></tr></tfoot></table></div>' +
      '<table class="grid buyer" style="margin-top:12px"><tr><th style="width:26%">' + (m.kcia ? "규약당사자" : "협약당사자") + '가 아닌<br>공동제출의무자<br>&lt;참조권 구매자&gt;</th><td><div class="bline">업체명 : <input class="field" data-req data-k="co" value="' + esc(st.b.co) + '" aria-label="업체명"></div><div class="bline">선임번호(해당 시) : <input class="field" data-k="no" placeholder="선택" aria-label="선임번호"></div><div class="bline">주 소 : <input class="field wide" data-req data-k="addr" value="' + esc(st.b.addr) + '" aria-label="주소"></div><div class="bline">대표이사 : <input class="field" data-req data-k="ceo" value="' + esc(st.b.ceo) + '" aria-label="대표이사"> (인)</div><div class="bline">계약일 : <input class="field" type="date" data-req data-k="date" value="' + st.b.date + '" aria-label="계약일"></div><small class="muted">회원가입 정보로 미리 채웠고 고칠 수 있습니다.</small></td></tr></table>' +
      '</div>';
    function read() {
      var r = $("input[name=ag-band]:checked"); st.band = r ? +r.value : st.band;
      var risk = $("input[name=ag-risk]"); if (risk) { if (st.band >= 1 && risk.disabled) risk.checked = true; risk.disabled = st.band < 1; if (st.band < 1) risk.checked = false; }
      st.opt = { doc: !!($("input[name=ag-doc]") || {}).checked, exp: !!($("input[name=ag-exp]") || {}).checked, risk: st.band >= 1 && !!(risk && risk.checked) };
      var cu = $("input[name=ag-cu]:checked"); st.cu = cu ? cu.value : "";
      $all("#app [data-k]").forEach(function (i) { st.b[i.dataset.k] = i.value.trim(); });
      var c = calc(m, st.band, Object.assign({}, st.opt, { noStamp: true }));
      $("#appsum").innerHTML = (c.eur ? "약 " : "") + num(c.krw) + "원" + (c.alpha ? " + α" : "") + (c.eur ? '<br><small class="muted">' + FX.date + " 환율 환산</small>" : "");
    }
    function lock(on) { $("#preview").disabled = on; $("#pdf").disabled = on; $("#savemsg").textContent = on ? (saved ? "바뀐 내용이 있습니다. 다시 저장해야 미리보기와 PDF 다운로드를 할 수 있습니다." : "저장하면 미리보기와 PDF 다운로드를 할 수 있습니다.") : "저장했습니다. 미리보기로 확인하고 PDF로 내려받을 수 있습니다."; }
    read(); lock(true);
    $("#app").addEventListener("change", function () { read(); lock(true); });
    $("#app").addEventListener("input", function () { read(); lock(true); });
    function check() {
      var bad = $all("#app [data-req]").filter(function (i) { var b = !i.value.trim(); i.classList.toggle("invalid", b); return b; });
      var cuBad = !st.cu; var cp = $(".cu-pick"); if (cp) cp.classList.toggle("invalid", cuBad);
      $("#app-msg").textContent = (bad.length ? "필수 항목 " + bad.length + "개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요. " : "") + (cuBad ? "소비자용도 유무(O/X)를 골라 주세요." : "");
      return !bad.length && !cuBad;
    }
    $("#save").addEventListener("click", function () { read(); if (!check()) return; saved = JSON.parse(JSON.stringify(st)); lock(false); toast("저장했습니다. (서버 저장)"); });
    function newNo() { var key = "full.appv." + m.id, v = store.get(key, 0) + 1; store.set(key, v); return "A-" + ymdCompact() + "-" + ("000" + m.id).slice(-4) + "-v" + v; }
    function download() {
      var no = newNo(), box = document.createElement("div"); box.className = "pdf-stage"; box.innerHTML = fullApp(m, saved, no); document.body.appendChild(box);
      savePdf(box.firstChild, "참조권 구매신청서_" + m.cas + "_" + no + ".pdf", true); setTimeout(function () { box.remove(); }, 8000);
      var ph = $("#issued .muted"); if (ph) ph.remove();
      var li = document.createElement("li"); li.innerHTML = "<b>" + no + "</b> · " + new Date().toLocaleTimeString("ko-KR") + " 다운로드 · " + template(m); $("#issued").prepend(li);
      modal("PDF를 내려받았습니다", "<p>문서번호 <b>" + no + "</b>로 A4 참조권 구매신청서 PDF를 만들었습니다. 양식: <b>" + template(m) + "</b>, 워터마크: <b>" + watermark(m) + "</b></p><p>출력해 날인한 뒤 <b>[날인본 업로드]</b>로 올리거나, 나중에 <b>마이페이지 구매목록</b>에서 올릴 수 있습니다. 다시 내려받으면 새 문서번호가 붙습니다.</p>", '<button class="btn ghost" data-close>나중에 올리기</button><button class="btn primary" data-goup>날인본 업로드</button>').addEventListener("click", function (ev) { if (ev.target.closest("[data-goup]")) { ev.currentTarget.close(); uploadPopup({ doc: no, mid: m.id, band: saved.band }); } });
    }
    $("#preview").addEventListener("click", function () {
      if (!saved) return;
      var mm = modal("미리보기 – " + template(m) + " · 워터마크 " + watermark(m) + " (A4)", fullApp(m, saved, ""), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-dl>PDF 다운로드</button>', true);
      mm.querySelector(".modal").classList.add("a4m");
      mm.addEventListener("click", function (ev) { if (ev.target.closest("[data-dl]")) { mm.close(); download(); } });
    });
    $("#pdf").addEventListener("click", function () { if (saved) download(); });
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
      { label: "금액", v: function (r) { return amtText(r.mid, r.band, r.opt); } },
      { key: "date", label: "신청일" },
      { key: "status", label: "상태", render: function (r) { return '<span class="tag ' + stCls(r.status) + '">' + r.status + "</span>"; } },
      { label: "날인본", v: function (r) { return r.file || ""; }, render: function (r) { return r.status === "취소" ? '<span class="muted">-</span>' : r.file ? '<span class="tag ok">업로드 완료</span>' : '<button class="btn sm primary" data-upl="' + r.id + '">날인본 업로드</button>'; } },
      { label: "", nosort: true, render: function (r) { return '<a class="btn sm ghost" href="SCR-M-07-1.html?id=' + r.id + '">자세히</a>'; } }
    ], PURCHASES, { pager: true, tools: '<button class="btn sm ghost" onclick="alert(\'목업: 구매 이력을 엑셀로 내려받습니다(세부 구매 항목별 금액 포함).\')">엑셀 다운로드</button>' });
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
    ], qh, { pager: true });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-qv]"); if (b) { var r = qh.filter(function (x) { return x.no === b.dataset.qv; })[0]; quoteModal("견적서 보기", r.items, r.no, r.kind); } });
  };

  init["SCR-M-07-1"] = function () {
    if (!needMember()) return;
    var p = PURCHASES.filter(function (x) { return x.id === (qs("id") || "P-0003"); })[0] || PURCHASES[0];
    var m = mById(p.mid);
    $("#pinfo").innerHTML = "<dl class=\"kv\"><dt>구매건 ID</dt><dd>" + p.id + "</dd><dt>문서번호</dt><dd>" + p.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " (" + m.cas + ")</dd><dt>등록 톤수</dt><dd>" + BANDS[p.band] + "</dd><dt>금액</dt><dd>" + amtText(p.mid, p.band, p.opt) + "</dd><dt>상태</dt><dd><span class=\"tag " + stCls(p.status) + "\">" + p.status + "</span></dd><dt>올린 날인본</dt><dd id=\"fname\"></dd></dl>";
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
      var mm = modal("구매신청을 취소할까요?", "<p>취소하면 담당자에게 취소 메일이 가고, 이 건은 '취소'로 남습니다. 정보를 고쳐 참조권 구매신청서를 다시 작성해 올리면 새 구매건으로 진행됩니다.</p>", '<button class="btn ghost" data-close>아니요</button><button class="btn danger" data-ok>취소하기</button>');
      mm.addEventListener("click", function (e) { if (e.target.closest("[data-ok]")) { mm.close(); p.status = "취소"; markCart(p.mid, p.band, false); $("#pinfo .tag").textContent = "취소"; $("#pinfo .tag").className = "tag no"; $("#cancel").hidden = true; var li = document.createElement("li"); li.textContent = today() + " 구매자 취소 · 취소 메일 발송"; $("#hist").prepend(li); modal("취소되었습니다", '<p>다시 작성하려면 견적 카트에서 참조권 구매신청서를 새로 작성해 주세요.</p>', '<a class="btn primary" href="SCR-M-05.html">견적 카트로</a>'); } });
    });
    if (body.dataset.open === "done") uploadDone();
  };
  function uploadPopup(p, onDone) {
    var m = mById(p.mid);
    var mm = modal("날인본 업로드", '<dl class="kv"><dt>문서번호</dt><dd>' + p.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " · " + BANDS[p.band] + '</dd></dl><p class="muted" style="font-size:14px">출력해 날인한 참조권 구매신청서 스캔본(PDF·JPG)을 올려 주세요. 문서번호가 같은지 확인해 주세요.</p><input class="field" type="file" id="upf" accept=".pdf,.jpg,.png"><p class="err" id="upe"></p>', '<button class="btn ghost" data-close>나중에</button><button class="btn primary" data-up>업로드</button>');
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
    ["prod", "상품", [["SCR-A-04", "상품 목록"], ["SCR-A-04-1", "개별 상품등록"], ["SCR-A-04-2", "엑셀 일괄 등록"]]],
    ["ops", "회원·운영", [["SCR-A-06", "회원 목록"], ["SCR-A-07", "공지 관리"], ["SCR-A-08", "참조권 신청서 양식관리"], ["SCR-A-12", "견적서 양식 관리"], ["SCR-A-13", "판매자 정보 관리"], ["SCR-A-09", "수신메일 조회"], ["SCR-A-10", "관리자 계정 관리"]]],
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
  function amount(r) { return amtText(r.mid, r.band, r.opt); }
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
    $("#xls").addEventListener("click", function () { modal("정산용 엑셀 다운로드", "<p>지정한 기간의 구매요청을 엑셀로 내려받습니다(목업).</p><ul><li>합계와 세부 금액(자료비 등)을 나눠서 표시</li><li>원래 통화와 원화 환산 금액: 내려받는 시점에 한국수출입은행 환율을 조회해 환산하고, 적용 환율과 조회 일시를 엑셀에 적습니다</li><li>취소 건 포함 여부 선택</li></ul>", '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-close>내려받기</button>'); });
  };
  init["SCR-A-02-1"] = function () {
    var r = REQS.filter(function (x) { return x.doc === qs("doc"); })[0] || REQS[0], m = mById(r.mid);
    $("#doc").textContent = r.doc;
    $("#info").innerHTML = "<dl class=\"kv\"><dt>문서번호</dt><dd>" + r.doc + "</dd><dt>물질</dt><dd>" + esc(m.name) + " (" + m.cas + ")</dd><dt>등록 톤수</dt><dd>" + BANDS[r.band] + "</dd><dt>금액</dt><dd>" + amount(r) + " <small class=\"muted\">(" + template(m) + ")</small>" + "</dd><dt>업로드일</dt><dd>" + r.date + "</dd><dt>상태</dt><dd>" + r.status + "</dd></dl>";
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
      { label: "금액", v: function (r) { return r.items.map(function (i) { return amtText(i.mid, i.band, i.opt); }).join(" + "); } },
      { key: "date", label: "발행일" },
      { label: "", nosort: true, render: function (r) { return '<button class="btn sm" data-re="' + r.no + '">재출력</button>'; } }
    ], rows, { tools: mineFilterTools('<input class="field" id="f-cas" placeholder="CAS 번호"><input class="field" type="date" aria-label="시작일"><span>~</span><input class="field" type="date" aria-label="종료일">'), dateKey: "date",
      filter: function (r) { return (!st.mine || r.owner === ADMIN.name) && (!st.cas || r.items.some(function (i) { return mById(i.mid).cas.indexOf(st.cas) > -1; })); } });
    $(".mine").addEventListener("change", function () { st.mine = this.checked; g.redraw(); });
    $("#f-cas").addEventListener("input", function () { st.cas = this.value.trim(); g.redraw(); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-re]"); if (b) { var r = rows.filter(function (x) { return x.no === b.dataset.re; })[0]; quoteModal("견적서 재출력", r.items, r.no, r.kind); } });
  };
  M.forEach(function (m, i) { m.created = "2026-11-" + ("0" + (3 + i * 2)).slice(-2); m.updated = i % 3 === 0 ? today() : "2026-12-" + ("0" + (1 + i)).slice(-2); m.editor = ["김담당", "최팀장", "이담당", "박담당"][i % 4]; });
  function itemName(k) { var x = ITEMS.filter(function (i) { return i.k === k; })[0]; return x.n + (x.band != null ? " " + BANDS[x.band] : ""); }
  function histRows(m) {
    var rows = [];
    ["op", "t0", "t1", "adm"].forEach(function (k, i) { var p = (m.price || {})[k]; if (!p || p[0] == null) return; rows.push({ d: m.updated, b: itemName(k), f: money(Math.round(p[0] * 0.95), p[1]), t: money(p[0], p[1]), u: m.editor }); if (i < 2) rows.push({ d: m.created, b: itemName(k), f: "-", t: money(Math.round(p[0] * 0.95), p[1]), u: "김담당" }); });
    return rows;
  }
  function priceHist(m) {
    var mm = modal("가격 변동 이력 – " + m.name + " (" + m.cas + ")", '<div id="phg"></div>', '<a class="btn ghost" href="SCR-A-04-1.html?id=' + m.id + '">상품 수정</a><button class="btn primary" data-close>닫기</button>', true);
    grid($("#phg", mm), [{ key: "d", label: "변경일" }, { key: "b", label: "항목" }, { key: "f", label: "변경 전" }, { key: "t", label: "변경 후" }, { key: "u", label: "변경자" }], histRows(m), { noFind: true });
    return mm;
  }
  var STAT = store.get("full.pstat", {}); M.forEach(function (m) { if (STAT[m.id]) m.status = STAT[m.id]; });
  init["SCR-A-04"] = function () {
    var st = { s: "", k: "", c: "" };
    var g = grid($("#g"), [
      { key: "name", label: "물질명" }, { key: "cas", label: "CAS No." }, { key: "ke", label: "KE 번호" },
      { label: "판매 구분", v: function (r) { return r.sale ? "판매" : "비판매"; } },
      { label: "구분", v: function (r) { return r.sale ? kciaLabel(r) : "-"; }, render: function (r) { return r.sale ? '<span class="tag ' + (r.kcia ? "blue" : "") + '">' + kciaLabel(r) + "</span>" : '<span class="muted">-</span>'; } },
      { label: "최대 톤수", v: function (r) { return maxTon(r); } }, { label: "통화", v: function (r) { return curLabel(r); } },
      { key: "owner", label: "담당자" },
      { key: "created", label: "최초 등록일" }, { key: "updated", label: "최종 수정일" }, { key: "editor", label: "수정자" },
      { label: "가격 이력", nosort: true, render: function (r) { return r.sale ? '<button class="btn sm ghost" data-hist="' + r.id + '">이력 보기</button>' : '<span class="muted">-</span>'; } },
      { key: "status", label: "상태", render: function (r) { return '<span class="tag ' + (r.status === "판매중" ? "ok" : "no") + '">' + r.status + "</span>"; } },
      { label: "신청서 문구", v: function (r) { return !r.sale ? "-" : appDiff(r).length ? "개별 " + appDiff(r).join("·") : "공통"; }, render: function (r) { if (!r.sale) return '<span class="muted">-</span>'; var d = appDiff(r); return d.length ? '<a class="tag warn" href="SCR-A-04-1.html?id=' + r.id + '#c-app" title="공통 양식과 다른 칸">개별</a> <small>' + d.join("·") + "</small>" : '<span class="tag">공통</span>'; } },
      { label: "", nosort: true, render: function (r) { return '<a class="btn sm" href="SCR-A-04-1.html?id=' + r.id + '">수정</a>'; } }
    ], M, { tools: '<select class="field" id="f-k"><option value="">판매 구분 전체</option><option>판매</option><option>비판매</option></select><select class="field" id="f-c"><option value="">화산협 구분 전체</option><option>화산협</option><option>비화산협</option></select><select class="field" id="f-s"><option value="">상태 전체</option><option>판매중</option><option>판매중지</option></select><select class="field" id="f-a"><option value="">신청서 문구 전체</option><option value="p">개별 문구만</option><option value="c">공통만</option></select><a class="btn sm primary" href="SCR-A-04-1.html">상품 등록</a><a class="btn sm" href="SCR-A-04-2.html">엑셀 일괄 등록</a>',
      filter: function (r) { return (!st.s || r.status === st.s) && (!st.k || (st.k === "판매") === r.sale) && (!st.c || (r.sale && kciaLabel(r) === st.c)) && (!st.a || (r.sale && (st.a === "p") === (appDiff(r).length > 0))); } });
    $("#f-a").addEventListener("change", function () { st.a = this.value; g.redraw(); });
    $("#f-s").addEventListener("change", function () { st.s = this.value; g.redraw(); });
    $("#f-k").addEventListener("change", function () { st.k = this.value; g.redraw(); });
    $("#f-c").addEventListener("change", function () { st.c = this.value; g.redraw(); });
    if (body.dataset.open === "hist") priceHist(M[0]);
    document.addEventListener("click", function (e) { var h = e.target.closest("[data-hist]"); if (h) priceHist(mById(h.dataset.hist)); });
  };
  init["SCR-A-04-1"] = function () {
    var mm0 = mById(qs("id") || 0), A = JSON.parse(JSON.stringify((mm0 && mm0.app) || appDef()));
    $("#a-hide").innerHTML = ITEMS.filter(function (x) { return x.need !== "필수"; }).map(function (x) { return '<label class="check"><input type="checkbox" value="' + x.k + '"' + (A.hide.indexOf(x.k) > -1 ? " checked" : "") + "> " + esc(itemName(x.k)) + "</label>"; }).join("");
    function kcNow() { return $("#p-kcia").value === "화산협"; }
    function triSync() {
      var base = COMMONAPP[kcNow() ? "kc" : "to"];
      ["foot", "notes", "alpha"].forEach(function (f) { var r = $("input[name=a-" + f + "]:checked"); if (!r) { $("input[name=a-" + f + "][value=" + A[f].m + "]").checked = true; r = $("input[name=a-" + f + "]:checked"); } A[f].m = r.value; $("#a-" + f).disabled = r.value !== "cus"; $("#a-" + f).closest(".tri").classList.toggle("is-cus", r.value === "cus"); $("#a-" + f).closest(".tri").classList.toggle("is-hide", r.value === "hide"); });
      $("#i-foot").textContent = A.foot.m === "inh" ? "공통 양식: " + (base.foot || "(각주 없음)") : A.foot.m === "hide" ? "이 상품 신청서에는 각주를 넣지 않습니다." : "";
      $("#i-notes").innerHTML = A.notes.m === "inh" ? "공통 양식: " + base.notes.map(function (n) { return esc(n.slice(0, 64)) + (n.length > 64 ? "…" : ""); }).join("<br>") : A.notes.m === "hide" ? "이 상품 신청서에는 비고 항목을 넣지 않습니다." : "";
      $("#i-alpha").textContent = A.alpha.m === "inh" ? "공통 양식: " + ALPHA_NAME[base.alpha] : A.alpha.m === "hide" ? "이 상품 신청서에는 α 안내 박스를 넣지 않습니다." : "";
    }
    $("#a-foot").value = A.foot.t || ""; $("#a-notes").value = (A.notes.list || []).join("\n"); $("#a-alpha").value = A.alpha.type || "nc";
    $("#c-app").addEventListener("change", triSync); $("#p-kcia").addEventListener("change", triSync); triSync();
    function readApp() { triSync(); A.foot.t = $("#a-foot").value.trim(); A.notes.list = $("#a-notes").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean); A.alpha.type = $("#a-alpha").value; A.hide = $all("#a-hide input:checked").map(function (c) { return c.value; }); return JSON.parse(JSON.stringify(A)); }
    function readPrice() { var pr = {}; $all("#prices tbody tr").forEach(function (tr, i) { var v = $("input", tr).value.replace(/,/g, "").trim(); pr[ITEMS[i].k] = [v === "" ? null : +v, $("select", tr).value]; }); return pr; }
    $("#a-prev").addEventListener("click", function () {
      var d = Object.assign({}, mm0 || M[0], { name: $("#p-name").value || "(물질명)", en: (mm0 && mm0.en) || $("#p-name").value || "Substance", cas: $("#p-cas").value || "000-00-0", kcia: kcNow(), max: +$("#p-max").value, app: readApp(), price: readPrice() });
      var band = 0; for (var b = 0; b <= d.max; b++) if (bandOk(d, b)) { band = b; break; }
      var st = { band: band, opt: { doc: false, exp: false, risk: band >= 1 }, b: { co: "(구매자 업체명)", no: "", addr: "(구매자 주소)", ceo: "(대표이사)", date: today() } };
      var mm = modal("신청서 미리보기 – " + (d.kcia ? "화산협 양식" : "티오이십일 양식") + " + 이 상품 문구 (A4)", '<p class="muted" style="font-size:13px;margin:0 0 8px">노란색: 이 상품에서 직접 넣은 부분 · 회색 줄: 표시 안 함으로 뺀 부분 (구매자 PDF에는 색이 없습니다)</p>' + fullApp(d, st, "", true), '<button class="btn ghost" data-close>닫기</button><button class="btn primary" data-apdf>PDF 다운로드 (구매자 양식과 동일)</button>', true);
      mm.querySelector(".modal").classList.add("a4m");
      mm.addEventListener("click", function (ev) { if (!ev.target.closest("[data-apdf]")) return; var box = document.createElement("div"); box.className = "pdf-stage"; box.innerHTML = fullApp(d, st, "미리보기", false); document.body.appendChild(box); savePdf(box.firstChild, "참조권 구매신청서_미리보기_" + d.cas + ".pdf", true); setTimeout(function () { box.remove(); }, 8000); });
    });
    window.__readApp = readApp;
    var m = mById(qs("id") || 0);
    $("#ttl").textContent = m ? "상품 수정" : "상품 등록";
    if ($("#p-common-txt")) $("#p-common-txt").textContent = qset().notes || "(공통 비고 없음)";
    if (m) { $("#p-name").value = m.name; $("#p-cas").value = m.cas; $("#p-ke").value = m.ke; $("#p-max").value = m.max; $("#p-sale").value = m.sale ? "판매" : "비판매"; $("#p-kcia").value = m.kcia ? "화산협" : "비화산협"; $("#p-owner").value = m.owner; $("#p-memo").value = m.memo || ""; if ($("#p-common-txt")) $("#p-common-txt").textContent = qset().notes || "(공통 비고 없음)"; $("#q-name").value = m.qm.name; }
    $("#q-name").innerHTML = ADMINS.map(function (a) { return "<option value=\"" + a.n + "\">" + a.n + " (" + a.t + ", " + a.d + ")</option>"; }).join(""); $("#q-name").value = m ? m.qm.name : "최팀장";
    function qmFill() { var q = qmOf($("#q-name").value); $("#q-tel").value = q.tel; $("#q-mail").value = q.email; $("#q-title").value = q.title; }
    $("#q-name").addEventListener("change", qmFill); qmFill();
    $("#prices").innerHTML = '<table class="grid"><thead><tr><th>구매항목</th><th>항목</th><th>등록 톤수구간</th><th>구분</th><th style="width:110px">통화</th><th style="width:200px">금액</th></tr></thead><tbody>' + ITEMS.map(function (x, i) {
      var p = (m && m.price[x.k]) || [null, "KRW"];
      return "<tr>" + (i === 0 ? '<td rowspan="6">협의체 참조권</td>' : i === 6 ? '<td rowspan="3">컨설팅 수수료</td>' : "") + "<td>" + x.n + "</td><td>" + x.t + '</td><td class="muted">' + (x.need || "구간 1개 선택") + '</td><td><select class="field" aria-label="통화"><option value="KRW"' + (p[1] === "KRW" ? " selected" : "") + '>원</option><option value="EUR"' + (p[1] === "EUR" ? " selected" : "") + '>유로</option><option value="USD"' + (p[1] === "USD" ? " selected" : "") + '>달러</option></select></td><td><input class="field right" data-money inputmode="numeric" value="' + (p[0] != null ? num(p[0]) : "") + '" placeholder="' + (x.k === "exp" ? "비우면 α(별도 협의)" : "금액 없음(나중에 입력)") + '" aria-label="' + x.n + ' 금액"></td></tr>';
    }).join("") + "</tbody></table>";
    function stat() { var s = m ? m.status : "판매중"; $("#p-st").innerHTML = '<span class="tag ' + (s === "판매중" ? "ok" : "no") + '">' + s + "</span>"; $("#p-toggle").textContent = s === "판매중" ? "판매중지" : "판매 재개"; }
    $("#p-state").hidden = !m;
    if (m) {
      stat();
      $("#p-toggle").addEventListener("click", function () { m.status = m.status === "판매중" ? "판매중지" : "판매중"; STAT[m.id] = m.status; store.set("full.pstat", STAT); stat(); toast(m.name + ": " + m.status + (m.status === "판매중지" ? " · 검색 결과에 나오지 않습니다." : "")); });
      $("#p-del").addEventListener("click", function () { var mm = modal("상품 삭제", "<p>" + esc(m.name) + "을(를) 삭제할까요? 이미 발급된 견적·구매 기록은 남습니다.</p>", '<button class="btn ghost" data-close>취소</button><button class="btn danger" data-ok>삭제</button>'); mm.addEventListener("click", function (ev) { if (ev.target.closest("[data-ok]")) { mm.close(); toast("삭제했습니다."); setTimeout(function () { location.href = "SCR-A-04.html"; }, 600); } }); });
    }
    $("#p-cas").addEventListener("blur", function () { var dup = M.filter(function (x) { return x.cas === $("#p-cas").value.trim() && x !== m; })[0]; $("#dup").textContent = dup ? "이미 등록된 CAS 번호입니다 (" + dup.name + "). 저장하면 기존 상품을 갱신합니다." : ""; });
    $all(".sec-save").forEach(function (b) { b.addEventListener("click", function () {
      var sec = b.dataset.sec;
      if (m && sec === "견적") { PQM[m.id] = $("#q-name").value; store.set("full.pqm", PQM); m.qm = qmOf(PQM[m.id]); }
      if (m && sec === "참조권 구매신청서") { m.app = window.__readApp(); PAPP[m.id] = m.app; store.set("full.papp", PAPP); }
      toast("'" + sec + "' 항목만 저장했습니다. 수정자: " + ADMIN.name + " · " + new Date().toLocaleTimeString("ko-KR"));
    }); });
    $("#pform").addEventListener("submit", function (e) { e.preventDefault(); if (m) { PQM[m.id] = $("#q-name").value; store.set("full.pqm", PQM); m.qm = qmOf(PQM[m.id]); m.app = window.__readApp(); PAPP[m.id] = m.app; store.set("full.papp", PAPP); } toast("저장했습니다. 구매자가 견적서를 볼 때 견적 담당자 " + $("#q-name").value + "의 정보가 들어갑니다."); });
    grid($("#ph"), [{ key: "d", label: "변경일" }, { key: "b", label: "항목" }, { key: "f", label: "변경 전" }, { key: "t", label: "변경 후" }, { key: "u", label: "변경자" }], m && m.sale ? histRows(m) : [], { noFind: true });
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
    var rows = [{ co: "예시화학(주)", biz: "123-45-67890", id: "hong01", name: "홍길동", role: "대표 아이디", last: today() + " 09:30", st: "정상", file: "사업자등록증_예시.png", fd: "2026-12-18" }, { co: "예시화학(주)", biz: "123-45-67890", id: "kim02", name: "김연구", role: "서브 아이디", last: "2026-12-14 17:02", st: "정상", file: "사업자등록증_예시.png", fd: "2026-12-18" }, { co: "가나소재(주)", biz: "234-56-78901", id: "lee77", name: "이구매", role: "대표 아이디", last: "2026-12-14 10:11", st: "정상", file: "사업자등록증.pdf", fd: "2026-12-10" }, { co: "다라케미칼", biz: "345-67-89012", id: "park9", name: "박구매", role: "대표 아이디", last: "2026-12-12 13:45", st: "정상", file: "", fd: "" }, { co: "마바산업(주)", biz: "456-78-90123", id: "jung5", name: "정구매", role: "대표 아이디", last: "2026-11-30 08:20", st: "탈퇴", file: "사업자등록증.jpg", fd: "2026-11-02" }];
    var st = { s: "" };
    $("#g").insertAdjacentHTML("beforebegin", '<div class="seg tabs" id="m-view"><button type="button" class="on" data-v="member">회원별</button><button type="button" data-v="company">회사별</button></div>');
    $("#g").insertAdjacentHTML("afterend", '<div id="gc" hidden></div>');
    function fbtn(r) { return r.file ? '<button class="btn sm ghost" data-biz="' + r.id + '">보기</button> <button class="btn sm ghost" data-bizdl="' + r.id + '">내려받기</button>' : '<span class="muted">없음</span>'; }
    var g = grid($("#g"), [{ key: "co", label: "회사명" }, { key: "biz", label: "사업자등록번호" }, { key: "id", label: "아이디" }, { key: "name", label: "이름" }, { key: "role", label: "구분" }, { key: "last", label: "최근 로그인" }, { key: "st", label: "상태", render: function (r) { return '<span class="tag ' + (r.st === "탈퇴" ? "no" : "ok") + '">' + r.st + "</span>"; } }, { label: "사업자등록증", nosort: true, render: fbtn }, { label: "", nosort: true, render: function (r) { return '<button class="btn sm" data-ed="' + r.id + '">정보 수정</button>'; } }],
      rows, { tools: '<select class="field" id="f-s"><option value="">상태 전체</option><option>정상</option><option>탈퇴</option></select>', filter: function (r) { return !st.s || r.st === st.s; } });
    $("#f-s").addEventListener("change", function () { st.s = this.value; g.redraw(); });
    // 회사별: 사업자등록번호로 묶음
    var cos = []; rows.forEach(function (r) { var c = cos.filter(function (x) { return x.biz === r.biz; })[0]; if (!c) { c = { biz: r.biz, co: r.co, ms: [] }; cos.push(c); } c.ms.push(r); });
    cos.forEach(function (c) { c.cnt = c.ms.filter(function (m) { return m.st === "정상"; }).length; var f = c.ms.filter(function (m) { return m.file; }).sort(function (a, b) { return b.fd.localeCompare(a.fd); })[0]; c.file = f; });
    grid($("#gc"), [{ key: "co", label: "회사명" }, { key: "biz", label: "사업자등록번호" }, { key: "cnt", label: "회원 수(정상)" }, { label: "최근 사업자등록증", nosort: true, render: function (c) { return c.file ? fbtn(c.file) + ' <small class="muted">' + c.file.fd + "</small>" : '<span class="muted">없음</span>'; } }, { label: "", nosort: true, render: function (c) { return '<button class="btn sm" data-co="' + c.biz + '">회원 보기</button>'; } }], cos, {});
    $("#m-view").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; $all("#m-view button").forEach(function (x) { x.classList.toggle("on", x === b); }); var c = b.dataset.v === "company"; $("#g").hidden = c; $("#gc").hidden = !c; });
    document.addEventListener("click", function (e) {
      var dl = e.target.closest("[data-bizdl]"); if (dl) { var rd = rows.filter(function (x) { return x.id === dl.dataset.bizdl; })[0]; toast(rd.file + " 을(를) 내려받습니다 (목업)"); return; }
      var v = e.target.closest("[data-biz]"); if (v) { var rr = rows.filter(function (x) { return x.id === v.dataset.biz; })[0]; toast(rr.file + " 을(를) 새 창으로 엽니다 (목업)"); return; }
      var cb = e.target.closest("[data-co]"); if (cb) { var c = cos.filter(function (x) { return x.biz === cb.dataset.co; })[0];
        modal(c.co + " (" + c.biz + ") 소속 회원", '<div class="grid-wrap"><table class="grid"><thead><tr><th>아이디</th><th>이름</th><th>상태</th><th>사업자등록증</th></tr></thead><tbody>' + c.ms.map(function (m) { return "<tr><td>" + m.id + "</td><td>" + m.name + "</td><td>" + m.st + "</td><td>" + fbtn(m) + (m.fd ? ' <small class="muted">' + m.fd + "</small>" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>", '<button class="btn ghost" data-close>닫기</button>', true); return; }
      var b = e.target.closest("[data-ed]"); if (!b) return; var r = rows.filter(function (x) { return x.id === b.dataset.ed; })[0];
      modal("회원 정보 수정", '<div class="form" style="grid-template-columns:130px 1fr"><label>아이디</label><input value="' + r.id + '" disabled><label>이름</label><input value="' + r.name + '"><label>직책</label><input value=""><label>휴대폰</label><input value="010-0000-0000"><label>이메일</label><input value="user@example.com">' +
        '<div style="grid-column:1/-1;border-top:1px solid var(--line);margin:6px 0 2px;padding-top:8px"><b>회사 정보</b> <small class="muted">회사가 바뀌면 아래를 새 회사 정보로 고치고 새 사업자등록증을 올려 주세요.</small></div>' +
        '<label>사업자등록번호</label><input value="' + r.biz + '"><label>회사명</label><input value="' + r.co + '"><label>대표자</label><input value="김대표"><label>기업 구분</label><select><option>중소기업(소기업)</option><option selected>중소기업(중기업)</option><option>대기업(중견기업)</option></select><label>사업장 주소</label><input value="서울시 ○○구 ○○로 123"><label>회사 대표전화</label><input value=""><label>회사 홈페이지</label><input value="">' +
        '<label>사업자등록증</label><div><div style="margin-bottom:6px">현재: ' + (r.file ? r.file + ' <small class="muted">(' + r.fd + ")</small>" : '<span class="muted">없음</span>') + '</div><input type="file" accept=".pdf,.jpg,.png"><small class="muted" style="display:block">새 파일을 고르면 교체됩니다. 예전 파일은 지우지 않고 보관합니다.</small></div></div><p class="muted" style="font-size:12px">아이디는 바꿀 수 없습니다. 이미 발급한 견적서·신청서와 구매건은 발급·신청 당시 정보를 그대로 둡니다.</p>', '<button class="btn ghost" data-close>취소</button><button class="btn primary" data-close>저장</button>', true); });
  };
  init["SCR-A-07"] = function () {
    var T = today(), plus3 = (function () { var d = new Date(); d.setDate(d.getDate() + 3); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); })();
    var rows = [
      { t: "연말 견적·구매신청 처리 일정 안내", pop: true, ps: T, pe: plus3, tg: "전체", files: ["연말_처리일정.pdf"], d: T, by: "최팀장" },
      { t: "참조권 구매신청서 양식 변경 안내 (회원 대상)", pop: true, ps: "2026-12-16", pe: "2026-12-19", tg: "회원", files: ["참조권 구매신청서_변경내역.pdf", "양식_비교표.xlsx"], d: "2026-12-16", by: "김담당" },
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
  // 참조권 구매신청서 양식 관리 (FR-49, FR-65)
  var FORMS = [
    { k: "kc", n: "화산협 양식", file: "(KCIA) 참조권 구매 신청서.docx", wm: "KCIA", party: "규약당사자", use: "화산협 물질 (통화와 상관없음)" },
    { k: "to", n: "티오이십일 양식", file: "(KCMA) 참조권 구매 신청서_7440-21-3_2026.docx", wm: "TO21", party: "협약당사자", use: "비화산협 물질 (통화와 상관없음)" }
  ];

  init["SCR-A-08"] = function () {
    var cur = 0, ver = store.get("full.formver2", { kc: 3, to: 1 });
    var FIELDS = [
      { n: "업체명", ph: "{{업체명}}", req: true, auto: "회원정보(업체명)" }, { n: "주소", ph: "{{주소}}", req: true, auto: "회원정보(사업장 주소)" },
      { n: "대표이사", ph: "{{대표이사}}", req: true, auto: "회원정보(대표자명)" }, { n: "선임번호(해당 시)", ph: "{{선임번호}}", req: false, auto: "-" },
      { n: "계약일", ph: "{{계약일}}", req: true, auto: "오늘 날짜" }, { n: "물질명·CAS No.", ph: "{{물질}}", req: true, auto: "상품 정보" },
      { n: "구매 동의사항 O/-", ph: "{{구매동의}}", req: true, auto: "고른 톤수·선택 항목" }, { n: "소비자용도 유무(O/X)", ph: "{{소비자용도}}", req: true, auto: "구매자가 선택" }, { n: "[별지 2] 가격표", ph: "{{별지2}}", req: true, auto: "상품 가격" }, { n: "물질별 문구(등록 시기별)", ph: "{{물질별문구}}", req: false, auto: "상품 등록의 신청서 물질별 문구" }
    ];
    function draw() {
      var f = FORMS[cur];
      $all("#ftabs button").forEach(function (b, i) { b.classList.toggle("on", i === cur); });
      $("#f-use").textContent = f.use; $("#f-file").textContent = f.file; $("#f-ver").textContent = "v" + ver[f.k];
      $("#f-wm").innerHTML = window.WMIMG ? '<img src="' + (f.wm === "KCIA" ? WMIMG.kcialogo : WMIMG.logo) + '" alt="' + f.wm + '" style="max-height:70px;opacity:.35">' : f.wm; $("#f-wmname").textContent = f.wm === "KCIA" ? "KCIA 로고.png (화산협)" : "티오이십일로고.png (티오이십일)";
      var F = (window.APPFORMS || {})[f.k === "kc" ? "kc" : "to"] || { head: [], b1: [], b3: [] };
      function sec(list) { return list.map(function (x) { var s = esc(x[1]).replace(/\{\{(\S+?)\}\}/g, '<span class="ph">{{$1}}</span>'); return x[0] === "t" ? '<p style="text-align:center;font-size:17px"><b>' + s + "</b></p>" : x[0] === "h" ? "<p><b>" + s + "</b></p>" : x[0] === "c" ? '<p style="text-align:center">' + s + "</p>" : "<p>" + s + "</p>"; }).join(""); }
      $("#f-body").innerHTML = sec(F.head) + '<p style="text-align:center"><b>&lt; 구매 동의사항 &gt;</b> <span class="ph">{{구매동의}}</span></p><table><tr><th>' + f.party + '가 아닌 공동제출의무자 &lt;참조권 구매자&gt;</th><td>업체명 : <span class="ph">{{업체명}}</span><br>선임번호(해당 시) : <span class="ph">{{선임번호}}</span><br>주 소 : <span class="ph">{{주소}}</span><br>대표이사 : <span class="ph">{{대표이사}}</span> (인)</td></tr></table>' + sec(F.b1) + '<p><b>[별지 2] 참조권 구매항목별 비용</b> <span class="ph">{{별지2}}</span> <span class="ph">{{물질별문구}}</span></p>' + sec(F.b3);
      $("#f-hist").innerHTML = ["v" + ver[f.k] + " · 2026-12-18 · 최팀장 · 제4조 7항 신설 문구 반영", "v" + Math.max(1, ver[f.k] - 1) + " · 2026-11-20 · 김담당 · 최초 등록"].slice(0, ver[f.k] > 1 ? 2 : 1).map(function (x) { return "<li>" + x + "</li>"; }).join("");
    }
    $all("#ftabs button").forEach(function (b, i) { b.addEventListener("click", function () { cur = i; draw(); }); });
    grid($("#f-fields"), [{ key: "n", label: "입력 항목" }, { key: "ph", label: "본문 자리표시" }, { label: "필수", v: function (r) { return r.req ? "필수" : "선택"; }, render: function (r) { return '<label class="check"><input type="checkbox"' + (r.req ? " checked" : "") + "> 필수</label>"; } }, { key: "auto", label: "미리 채우는 값" }], FIELDS, { noFind: true });
    $("#f-body").addEventListener("paste", function () { setTimeout(function () { toast("Word에서 붙여 넣은 표와 서식을 그대로 반영했습니다."); }, 0); });
    $("#f-up").addEventListener("change", function () { if (this.files[0]) { $("#f-file").textContent = this.files[0].name; toast("원본 파일을 올렸습니다. 본문은 붙여 넣어 편집하세요."); } });
    $("#f-wmup").addEventListener("change", function () { if (this.files[0]) { $("#f-wmname").textContent = this.files[0].name; toast("워터마크 이미지를 바꿨습니다."); } });
    $("#f-ins").addEventListener("change", function () { if (!this.value) return; $("#f-body").focus(); document.execCommand("insertHTML", false, '<span class="ph">' + this.value + "</span>&nbsp;"); this.value = ""; });
    $("#f-prev").addEventListener("click", function () { var f = FORMS[cur]; modal("미리보기 – " + f.n, '<div class="doc appdoc"><div class="wm" aria-hidden="true">' + f.wm + "</div>" + $("#f-body").innerHTML.replace(/\{\{업체명\}\}/g, "예시화학(주)").replace(/\{\{대표이사\}\}/g, "김대표").replace(/\{\{주소\}\}/g, "서울시 ○○구 ○○로 123").replace(/\{\{계약일\}\}/g, today()).replace(/\{\{물질\}\}/g, "Nickel, CAS No. 7440-02-0") + "</div>", '<button class="btn primary" data-close>닫기</button>', true); });
    $("#f-save").addEventListener("click", function () { var f = FORMS[cur]; ver[f.k]++; store.set("full.formver2", ver); draw(); toast(f.n + " v" + ver[f.k] + " 저장 · 다음 신청서부터 적용, 이미 발급한 신청서는 그대로입니다."); });
    draw();
  };
  // 견적서 양식 관리 (FR-64)
  init["SCR-A-12"] = function () {
    var s = qset();
    $("#q-seller").innerHTML = '<table class="kvt">' + ["co", "bizno", "ceo", "addr", "tel", "fax"].map(function (k) { return "<tr><th>" + (k === "addr" ? "주소" : SELLER_LABEL[k]) + "</th><td>" + esc(k === "addr" ? [s.zip, s.addr1, s.addr2].filter(Boolean).join(" ") : s[k]) + "</td></tr>"; }).join("") + "</table>";
    Object.keys(QSET_DEF).forEach(function (k) { var el = $("#q-" + k); if (el) el.value = s[k]; });
    function collect() { var o = {}; Object.keys(QSET_DEF).forEach(function (k) { var el = $("#q-" + k); if (el) o[k] = el.value; }); return o; }
    $("#qform").addEventListener("submit", function (e) { e.preventDefault(); store.set("full.qset2", collect()); toast("저장했습니다. 다음에 발급하는 견적서부터 적용됩니다."); });
    $all("[data-qprev]").forEach(function (b) { b.addEventListener("click", function () {
      store.set("full.qset2", collect());
      var items = b.dataset.qprev === "one" ? [{ mid: 2, band: 1, opt: { doc: true } }] : [{ mid: 1, band: 1, opt: { doc: true, exp: true } }, { mid: 2, band: 0, opt: {} }, { mid: 6, band: 1, opt: { doc: true } }];
      quoteModal("미리보기 – " + (b.dataset.qprev === "one" ? "물질별 견적서" : "통합 견적서"), items, "Q-미리보기", b.dataset.qprev === "one" ? "물질별" : "통합");
    }); });
  };
  init["SCR-A-13"] = function () {
    var s = seller(), hist = store.get("full.sellerhist", [{ at: "2026-12-18 09:30", by: "최팀장", what: "최초 등록" }]);
    SELLER_KEYS.forEach(function (k) { var el = $("#s-" + k); if (el) el.value = s[k]; });
    if (window.WMIMG) { $("#s-logo").src = WMIMG.qlogo || WMIMG.logo; $("#s-seal").src = WMIMG.seal; }
    function drawHist() { $("#s-hist").innerHTML = '<div class="grid-wrap"><table class="grid"><thead><tr><th>일시</th><th>수정자</th><th>바뀐 항목</th></tr></thead><tbody>' + hist.map(function (h) { return "<tr><td>" + h.at + "</td><td>" + esc(h.by) + "</td><td class=\"wrap\">" + esc(h.what) + "</td></tr>"; }).join("") + "</tbody></table></div>"; }
    drawHist();
    if (!isLead) { $all("#sform input, #sform button, #sform label.btn").forEach(function (x) { x.disabled = true; if (x.tagName === "LABEL") x.classList.add("disabled"); }); var nt = document.createElement("p"); nt.className = "muted"; nt.style.cssText = "font-size:13px;margin:6px 0 0"; nt.textContent = "판매자 정보 수정은 본부장/팀장만 할 수 있습니다. 오른쪽 위 [권한 바꿔 보기]로 확인해 보세요."; $("#sform .actions").appendChild(nt); }
    $all("#sform input[type=file]").forEach(function (f) { f.addEventListener("change", function () { if (!f.files[0]) return; var img = $(f.dataset.img), r = new FileReader(); r.onload = function () { img.src = r.result; }; r.readAsDataURL(f.files[0]); toast("목업: 이미지를 바꿨습니다(운영은 서버에 저장)."); }); });
    $("#sform").addEventListener("submit", function (e) {
      e.preventDefault(); var n = {}, ch = [];
      SELLER_KEYS.forEach(function (k) { n[k] = $("#s-" + k).value.trim(); if (n[k] !== s[k]) ch.push(SELLER_LABEL[k]); });
      if (!n.co || !n.bizno || !n.ceo || !n.addr1 || !n.tel) { toast("법인명·사업자등록번호·대표자·주소1·대표 전화는 꼭 넣어 주세요."); return; }
      if (!ch.length) { toast("바뀐 내용이 없습니다."); return; }
      store.set("full.seller", n); s = n; hist.unshift({ at: today() + " " + new Date().toTimeString().slice(0, 5), by: "최팀장", what: ch.join(", ") }); store.set("full.sellerhist", hist); drawHist(); syncFoot();
      toast("저장했습니다. 다음에 발급하는 견적서와 사이트 하단에 바로 적용됩니다.");
    });
  };
  // 사이트 하단 회사 정보도 판매자 정보에서
  function syncFoot() { var p = $("#site-foot .foot-info p"); if (!p) return; var s = seller(); p.innerHTML = "<span>" + esc([s.zip, s.addr1, s.addr2].filter(Boolean).join(" ")) + '</span><span class="sep"> </span><span>Tel. ' + esc(s.tel) + '</span><span class="sep"> </span><span>Fax. ' + esc(s.fax) + "</span>"; }
  setTimeout(syncFoot, 0);
  init["SCR-A-09"] = function () {
    var rows = [{ k: "날인본 업로드", to: "K-REACH 대표 메일, 김담당", sub: "[LOA] 날인본 업로드 – 예시화학(주) / 니켈", at: today() + " 11:02" }, { k: "문의", to: "K-REACH 대표 메일", sub: "[LOA] 비판매물질 문의 – 가나소재(주) / 벤젠", at: today() + " 10:12" }, { k: "취소", to: "K-REACH 대표 메일, 이담당", sub: "[LOA] 구매신청 취소 – 예시화학(주) / 톨루엔", at: "2026-12-06 14:30" }, { k: "담당자 지정", to: "박담당", sub: "[LOA] 구매요청 담당 지정 – 다라케미칼 / 크실렌", at: "2026-12-12 13:50" }];
    var st = { k: "" };
    var g = grid($("#g"), [{ key: "k", label: "구분" }, { key: "sub", label: "제목", render: function (r) { return '<button class="link" data-v="' + esc(r.sub) + '">' + esc(r.sub) + "</button>"; } }, { key: "to", label: "받는 사람" }, { key: "at", label: "보낸 일시" }],
      rows, { tools: '<select class="field" id="f-k"><option value="">구분 전체</option><option>문의</option><option>날인본 업로드</option><option>취소</option><option>담당자 지정</option></select>', filter: function (r) { return !st.k || r.k === st.k; } });
    $("#f-k").addEventListener("change", function () { st.k = this.value; g.redraw(); });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) modal("메일 보기", "<p><b>" + esc(b.dataset.v) + "</b></p><div class=\"note\">안녕하세요. LOA 참조권 구매 사이트에서 알림을 보냅니다.<br>업체, 물질, 톤수, 문서번호와 해당 건 바로가기 링크가 들어갑니다.<br><br><a href=\"SCR-A-02-1.html\">해당 건 바로가기 →</a></div>", '<button class="btn primary" data-close>닫기</button>', true); });
  };
  init["SCR-A-10"] = function () {
    var rows = ADMINS;
    function form(r) { r = r || {}; return '<div class="form" style="grid-template-columns:110px 1fr"><label class="req">이름</label><input value="' + (r.n || "") + '"><label class="req">이메일</label><input value="' + (r.e || "") + '"><label>직책</label><input value="' + (r.t || "") + '"><label>회사 전화번호</label><input value="' + (r.tel || "") + '"><label>부서</label><input value="' + (r.d || "") + '"><label>권한</label><select><option' + (r.r === "본부장/팀장" ? " selected" : "") + '>본부장/팀장</option><option' + (r.r === "실무 담당자" ? " selected" : "") + '>실무 담당자</option></select><label>상태</label><select><option>사용</option><option>중지</option></select></div>'; }
    var g = grid($("#g"), [{ key: "n", label: "이름" }, { key: "t", label: "직책" }, { key: "d", label: "부서" }, { key: "r", label: "권한" }, { key: "tel", label: "회사 전화번호" }, { key: "e", label: "이메일" }, { key: "st", label: "상태", render: function (r) { return r.st === "잠금" ? '<span class="tag no" title="비밀번호·인증코드 5회 실패">🔒 잠금</span>' : r.st; } }, { label: "", nosort: true, render: function (r) { return '<div class="btns">' + (r.st === "잠금" ? '<button class="btn sm primary" data-unlock="' + r.n + '"' + (isLead ? "" : ' disabled title="본부장/팀장만 해제할 수 있습니다"') + '>잠금 해제</button>' : "") + '<button class="btn sm" data-ed="' + r.n + '"' + (isLead ? "" : " disabled") + '>수정</button><button class="btn sm danger" data-delac="' + r.n + '"' + (isLead && r.n !== ADMIN.name ? "" : " disabled") + ' title="' + (isLead ? (r.n === ADMIN.name ? "본인 계정은 삭제할 수 없습니다" : "계정 삭제") : "본부장/팀장만 삭제할 수 있습니다") + '">삭제</button></div>'; } }],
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
      { at: T + " 10:58:40", who: "hong01 (예시화학(주))", typ: "회원", act: "행위", tgt: "참조권 구매신청서", detail: "PDF 다운로드 · 새 문서번호 A-" + ymdCompact() + "-0001-v2", ip: "203.0.113.7", res: "성공" },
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
