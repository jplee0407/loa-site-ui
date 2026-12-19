// 자동 생성: app/scripts/gen-docs.py (목업 site/full/assets/full.js 에서 복사). 직접 고치지 말고 목업을 고친 뒤 다시 생성
/* eslint-disable */
export function createDocs(ctx) {
  var ITEMS = ctx.ITEMS, ALPHA = ctx.ALPHA, COMMONAPP = ctx.COMMONAPP, FX = ctx.FX, ME = ctx.ME, BANDS = ctx.BANDS, GROUPS = ctx.GROUPS, QM = ctx.QM, WMIMG = ctx.WMIMG;
  var W = { WMIMG: ctx.WMIMG, APPFORMS: ctx.APPFORMS };
  var QSET_DEF = ctx.QSET; function qset() { return ctx.QSET; }
  function mById(id) { return ctx.products.filter(function (m) { return m.id === +id; })[0]; }
  function today() { return ctx.today || new Date().toISOString().slice(0, 10); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Number(n).toLocaleString("ko-KR"); }
  function money(v, c) { return v == null ? "-" : c === "EUR" ? "€" + num(v) : c === "USD" ? "$" + num(v) : num(v) + "원"; }
  function toKRW(v, c) { return v == null ? 0 : c !== "KRW" && FX[c] ? Math.round(v * FX[c]) : v; }
  function curs(m) { var s = {}; Object.keys(m.price || {}).forEach(function (k) { if (m.price[k][0] != null) s[m.price[k][1]] = 1; }); return s; }
  function hasEUR(m) { var s = curs(m); return !!(s.EUR || s.USD); }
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
  function optText(opt) { opt = opt || {}; var a = []; if (opt.doc) a.push("개별서류 대행"); if (opt.exp) a.push("노출 시나리오"); return a.join(", ") || "-"; }
  function fxNote() { var d = new Date(); return FX.src + " · " + FX.date + " 11:00 고시 · 조회 " + today() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function stampFor(size) { var s = qset(); return +(size === "대기업(중견기업)" ? s.stl : size === "중소기업(소기업)" ? s.sts : s.stm) || 0; }
  function sealImg(cls) { return W.WMIMG && WMIMG.seal ? '<img class="' + (cls || "qseal") + '" src="' + WMIMG.seal + '" alt="직인">' : ""; }
  function qmName(o) { return esc(o.name) + (o.title && o.name.indexOf(o.title) < 0 ? " " + esc(o.title) : ""); }
  function supplierBox(m) {
    var s = qset(), o = m.qm || QM;
    return '<div class="qsupw"><table class="qsup"><colgroup><col style="width:9%"><col style="width:33%"><col></colgroup>' +
      '<tr><th rowspan="6" class="vt">공<br>급<br>자</th><th>상 호</th><td>' + esc(s.co) + "</td></tr>" +
      "<tr><th>담 당 자</th><td>" + qmName(o) + "</td></tr>" +
      "<tr><th>전 화 번 호</th><td>" + esc(o.tel) + "</td></tr>" +
      "<tr><th>이 메 일</th><td>" + esc(o.email) + "</td></tr>" +
      "<tr><th>사업자등록번호</th><td>" + esc(s.bizno) + "</td></tr>" +
      '<tr><th>대 표 자</th><td class="sealcell">' + esc(s.ceo) + ' <span class="in">(인)</span>' + sealImg() + "</td></tr></table></div>";
  }
  function notesHtml(memos, fx) {
    var s = qset();
    return '<div class="qnotes">' + (memos.length ? '<h3>[견적 설명]</h3>' + memos.map(function (x) { return '<div class="keep"><p class="nt">' + esc(x.t) + "</p>" + esc(x.memo || "").split("\n").filter(Boolean).map(function (l) { return '<p class="nl">' + esc(l) + "</p>"; }).join("") + "</div>"; }).join("") : "") +
      '<div class="keep"><h3>[비고]</h3><p class="nl">※ 전자수입인지(행정수수료): 기업 구분 [' + esc(ME.size) + "] 기준 물질 1개당 " + num(stampFor(ME.size)) + "원</p>" +
      esc(s.notes).split("\n").filter(Boolean).map(function (l) { return '<p class="nl">' + l + "</p>"; }).join("") +
      (fx ? '<p class="nl">※ 외화 항목의 원화 환산: ' + fxNote() + " · 1 EUR = " + num(FX.EUR) + "원, 1 USD = " + num(FX.USD) + "원</p>" : "") + "</div></div>";
  }
  function quoteFoot() {
    var s = qset();
    return '<div class="keep qfootw"><div class="qfoot"><div>' + esc(s.zip ? s.zip + " " : "") + esc(s.addr) + "<br>Tel) " + esc(s.tel) + (s.fax ? "&nbsp;&nbsp;&nbsp;Fax) " + esc(s.fax) : "") + (s.url ? "&nbsp;&nbsp;&nbsp;Url) " + esc(s.url) : "") + "</div>" +
      (W.WMIMG ? '<img class="qlogo" src="' + (WMIMG.qlogo || WMIMG.logo) + '" alt="TO21">' : '<span class="logo">TO21</span>') + '</div><p class="qtag">Chemical Management Expert Group, TO21</p></div>';
  }
  function amt(v, a) { return '<span class="nw">' + num(v) + (a ? " + α" : "") + "</span>"; }
  function quoteDoc(items, no, kind) {
    var s = qset();
    items = items.map(function (it) { return { mid: it.mid, band: it.band, opt: it.opt || {} }; });
    if (items.length === 1 && kind !== "통합") {
      var it = items[0], m = mById(it.mid), c = calc(m, it.band, it.opt), gi = 0;
      var rows = [1, 2, 3].map(function (g) {
        var ls = c.lines.filter(function (l) { return l.g === g; }); if (!ls.length) return "";
        gi++;
        return '<tr class="grp"><td>' + gi + ". " + GROUPS[g] + (g === 1 ? " (CAS No. " + m.cas + ")" : "") + "</td><td></td><td></td><td></td></tr>" + ls.map(function (l) {
          return '<tr><td class="ind">• ' + esc(l.n) + '</td><td class="right">' + (l.alpha ? "α" : '<span class="nw">' + (l.cur === "KRW" ? num(l.v) : money(l.v, l.cur)) + "</span>") + '</td><td class="center">1</td><td class="right b">' + (l.alpha ? "별도 협의(α)" : amt(l.krw) + (l.cur !== "KRW" && l.v != null ? '<br><small class="muted nw">' + money(l.v, l.cur) + " × " + num(FX[l.cur]) + "</small>" : "")) + "</td></tr>";
        }).join("");
      }).join("");
      return '<div class="doc qdoc q1"><div class="qnotop">견적번호 ' + no + '</div><h2 class="qtitle box">견&nbsp;&nbsp;&nbsp;적&nbsp;&nbsp;&nbsp;서</h2>' +
        '<div class="qhead keep"><div class="qto"><p class="co">' + esc(ME.company) + '</p><p class="nm"><u>' + esc(ME.name) + "&nbsp;&nbsp;귀하</u></p><p class=\"lead\">아래와 같이 견적합니다.</p></div>" + supplierBox(m) + "</div>" +
        '<table class="qinfo keep"><colgroup><col style="width:17%"><col style="width:37%"><col style="width:17%"><col></colgroup>' +
        "<tr><th>◎ 용 역 기 간</th><td>: " + esc(s.term) + "</td><th>◎ 대금지불조건</th><td>: " + esc(s.pay) + "</td></tr>" +
        "<tr><th>◎ 납 품 장 소</th><td>: " + esc(ME.company) + "</td><th>◎ 견 적 일 자</th><td>: " + korDate() + "</td></tr>" +
        '<tr><th>◎ 금&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;액</th><td class="b">: ' + amt(c.krw, c.alpha) + " 원 (VAT 별도)</td><th>◎ 견적유효기간</th><td>: " + esc(s.valid) + "</td></tr></table>" +
        '<table class="qtab q1tab"><colgroup><col style="width:46%"><col style="width:18%"><col style="width:12%"><col style="width:24%"></colgroup><thead><tr><th>구분</th><th>단가(원)</th><th>건수(종)</th><th>금액(원)</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><th colspan="3">총 계 (VAT 별도)</th><th class="right">' + amt(c.krw, c.alpha) + "</th></tr></tfoot></table>" +
        notesHtml([{ t: "1. " + m.en + " (CAS No. " + m.cas + ") 참조권 구매", memo: m.memo }], c.eur) + quoteFoot() + "</div>";
    }
    var tot = 0, anyA = false, anyFx = false, o0 = mById(items[0].mid).qm || QM;
    var rows2 = items.map(function (it) {
      var m = mById(it.mid), c = calc(m, it.band, it.opt);
      var ref = c.lines.filter(function (l) { return l.g === 1; }).reduce(function (a, l) { return a + l.krw; }, 0);
      var d = c.lines.filter(function (l) { return l.k === "doc"; })[0], x = c.lines.filter(function (l) { return l.k === "exp"; })[0], st = c.lines.filter(function (l) { return l.k === "stamp"; })[0];
      tot += c.krw; anyA = anyA || c.alpha; anyFx = anyFx || c.eur;
      return '<tr><td class="center nw">' + m.cas + "</td><td>" + esc(m.en) + '</td><td class="center">' + BANDS[it.band] + '</td><td class="right">' + amt(ref) + (c.eur ? '<br><small class="muted">외화 원화 환산</small>' : "") + '</td><td class="right">' + (st ? amt(st.krw) : "-") + '</td><td class="right">' + (d ? amt(d.krw) : "-") + '</td><td class="right">' + (x ? (x.alpha ? "α" : amt(x.krw)) : "-") + '</td><td class="right b">' + amt(c.krw, c.alpha) + "</td></tr>";
    }).join("");
    function kv(rows) { return '<table class="qkv">' + rows.map(function (r) { return '<tr><th>' + r[0] + "</th><td>: " + r[1] + "</td></tr>"; }).join("") + "</table>"; }
    return '<div class="doc qdoc q2"><div class="qnotop">견적번호 ' + no + '</div><h2 class="qtitle">견&nbsp;&nbsp;&nbsp;적&nbsp;&nbsp;&nbsp;서</h2>' +
      '<div class="q2head keep"><div class="q2l"><p class="dt">' + korDate() + '</p><p class="co">' + esc(ME.company) + "&nbsp;&nbsp;귀중</p>" +
      kv([["등 록 번 호", ME.bizno], ["담 당 자", esc(ME.name) + " 귀하"], ["이 메 일", ME.email], ["견 적 번 호", no], ["납 품 장 소", esc(ME.company)], ["유 효 기 간", esc(s.valid)]]) + "</div>" +
      '<div class="q2r"><div class="q2co">' + (W.WMIMG && WMIMG.qmark ? '<img src="' + WMIMG.qmark + '" alt="">' : "") + '<span class="nm">' + esc(s.co) + "</span></div>" +
      kv([["등 록 번 호", esc(s.bizno)], ["주 소", esc(s.addr)], ["전 화 번 호", esc(s.tel)], ["팩 스 번 호", esc(s.fax || "-")], ["담 당 자", qmName(o0) + " (" + esc(o0.tel) + ")"], ["이 메 일", esc(o0.email)], ["대 표", esc(s.ceo) + ' <span class="in sealat">(印)' + sealImg("qseal q2seal") + "</span>"]]) + "</div></div>" +
      '<p class="q2lead">*** 하기와 같이 견적합니다 ***</p><p class="unit">(단위: 원)</p>' +
      '<table class="qtab q2tab"><colgroup><col style="width:11%"><col style="width:16%"><col style="width:12%"><col style="width:13%"><col style="width:11%"><col style="width:11%"><col style="width:10%"><col style="width:16%"></colgroup>' +
      '<thead><tr><th rowspan="2">CAS No.</th><th rowspan="2">물질명</th><th rowspan="2">등록톤수</th><th rowspan="2">참조권<br>구매비용</th><th rowspan="2">수수료<br><small>(정부수입인지)</small></th><th colspan="2">컨설팅비용</th><th rowspan="2">금 액</th></tr><tr><th>개별서류<br>작성대행</th><th>노출평가</th></tr></thead><tbody>' + rows2 +
      '</tbody><tfoot><tr><th colspan="7">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right tot"><span class="nw">₩ ' + num(tot) + "</span>" + (anyA ? ' <span class="nw">+ α</span>' : "") + "</th></tr></tfoot></table>" +
      '<p class="qsm">참조권 구매비용 = 협의체 운영비용 + 시험자료 참조권 + 위해성 자료(유해성 파트, 10톤 이상) + 컨설팅 기관의 참조권 행정비용</p>' +
      notesHtml([], anyFx) + quoteFoot() + "</div>";
  }
  function korDate() { var t = (ctx.date || today()).split("-"); return t[0] + "년 " + t[1] + "월 " + t[2] + "일"; }
  var WMC = {};
  function wmBg(txt) { // 워터마크: 화산협 KCIA 로고 / 티오이십일 로고 이미지를 흐리게 반복 (실제 서비스는 관리자가 올린 이미지)
    if (W.WMIMG) return "url(" + (txt === "KCIA" ? WMIMG.kcia : WMIMG.to21) + ")";
    if (!WMC[txt]) { var c = document.createElement("canvas"); c.width = 460; c.height = 330; var g = c.getContext("2d"); g.translate(230, 165); g.rotate(-Math.PI / 6); g.font = "900 104px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(37,99,235,0.11)"; g.fillText(txt, 0, 0); WMC[txt] = c.toDataURL("image/png"); }
    return "url(" + WMC[txt] + ")"; }
  function fill(s, v) { return esc(s).replace(/\{\{(\S+?)\}\}/g, function (_, k) { return v[k] != null ? esc(v[k]) : "{{" + k + "}}"; /* 문장 안 값은 태그 없이 (PDF 겹침 방지) */ }); }
  // 물질별 신청서 문구 (FR-67): 상품 입력 > 공통 양식. 칸마다 공통 따름(inh) / 직접 입력(cus) / 표시 안 함(hide)
  function appDef() { return { foot: { m: "inh", t: "" }, notes: { m: "inh", list: [] }, alpha: { m: "inh", type: "nc" }, hide: [] }; }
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
    var F = (W.APPFORMS || {})[m.kcia ? "kc" : "to"] || { head: [], b1: [], b3: [] }, party = m.kcia ? "규약당사자" : "협약당사자";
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
  function itemName(k) { var x = ITEMS.filter(function (i) { return i.k === k; })[0]; return x.n + (x.band != null ? " " + BANDS[x.band] : ""); }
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
    // 회사 정보(바닥글)는 마지막 쪽 맨 아래로
    var f = $(".qfootw", doc);
    if (f) { var ft = topOf(f), fb = botOf(f), pg = Math.floor(ft / pageH), end = (pg + 1) * pageH - 3 * mm;
      if (Math.floor((fb - 1) / pageH) === pg && end > fb) f.style.marginTop = (parseFloat(getComputedStyle(f).marginTop) + end - fb) + "px"; }
  }
  return { quoteDoc: quoteDoc, fullApp: fullApp, agreeRows: agreeRows, costRows: costRows, calc: calc, resolveApp: resolveApp, appDiff: appDiff, visItems: visItems, money: money, num: num, optText: optText, template: template, watermark: watermark, bandOk: bandOk, paginateQuote: paginateQuote, itemName: itemName, hasEUR: hasEUR, appNotesHtml: appNotesHtml };
}
