// 견적서·신청서 렌더러 (화면 미리보기·PDF 공용). 2026-12-19까지는 목업 site/full/assets/full.js 에서 자동 생성했으나, 이제 이 파일이 원본이다 — 직접 고친다
/* eslint-disable */
import { quoteValidUntil } from './quoteValid';
import { createV2 } from './docs-v2'; // 2026-12-23부터의 문서(v 2). 이 파일은 그 전에 발급한 문서를 그대로 다시 그리는 데 쓴다
export function createDocs(ctx) {
  var ITEMS = ctx.ITEMS,
    ALPHA = ctx.ALPHA,
    COMMONAPP = ctx.COMMONAPP,
    FX = ctx.FX,
    ME = ctx.ME,
    BANDS = ctx.BANDS,
    GROUPS = ctx.GROUPS,
    QM = ctx.QM,
    WMIMG = ctx.WMIMG;
  var W = { WMIMG: ctx.WMIMG, APPFORMS: ctx.APPFORMS };
  var QSET_DEF = ctx.QSET;
  function qset() {
    return ctx.QSET;
  }
  function mById(id) {
    return ctx.products.filter(function (m) {
      return m.id === +id;
    })[0];
  }
  function today() {
    return ctx.today || new Date().toISOString().slice(0, 10);
  }
  function $all(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function num(n) {
    return Number(n).toLocaleString('ko-KR');
  }
  function money(v, c) {
    return v == null ? '-' : c === 'EUR' ? '€' + num(v) : c === 'USD' ? '$' + num(v) : num(v) + '원';
  }
  function toKRW(v, c) {
    return v == null ? 0 : c !== 'KRW' && FX[c] ? Math.round(v * FX[c]) : v;
  }
  function curs(m) {
    var s = {};
    Object.keys(m.price || {}).forEach(function (k) {
      if (m.price[k][0] != null) s[m.price[k][1]] = 1;
    });
    return s;
  }
  function hasEUR(m) {
    var s = curs(m);
    return !!(s.EUR || s.USD);
  }
  function template(m) {
    return m.kcia ? '화산협 양식' : '티오이십일 양식';
  }
  function watermark(m) {
    return m.kcia ? '화산협(KCIA)' : '티오이십일(TO21)';
  }
  function bandOk(m, i) {
    var p = m.price['t' + i];
    return i <= m.max && p && p[0] != null;
  } // 금액 없는 구간은 판매 안 함 (FR-62)
  // 견적 항목 계산: 필수 + 고른 톤수 + 10톤 이상이면 위해성 자료 + 선택 항목 (FR-14, FR-63)
  function calc(m, band, opt) {
    opt = opt || {};
    var keys = ['op', 't' + band];
    if (band >= 1 && opt.risk !== false) keys.push('risk');
    keys.push('adm');
    if (opt.doc) keys.push('doc');
    if (opt.exp) keys.push('exp');
    var lines = keys.map(function (k) {
      var it = ITEMS.filter(function (x) {
          return x.k === k;
        })[0],
        p = (m.price || {})[k] || [null, 'KRW'];
      var alpha = k === 'exp' && p[0] == null;
      return {
        k: k,
        g: it.g,
        n: it.n + (it.band != null ? ' (' + BANDS[it.band] + ')' : ''),
        v: p[0],
        cur: p[1],
        alpha: alpha,
        krw: alpha ? 0 : toKRW(p[0], p[1])
      };
    });
    if (!opt.noStamp) {
      var sv = stampFor(ME.size);
      lines.push({
        k: 'stamp',
        g: 3,
        n: '전자수입인지(행정수수료) · ' + ME.size,
        v: sv,
        cur: 'KRW',
        alpha: false,
        krw: sv
      });
    }
    var krw = lines.reduce(function (s, l) {
      return s + l.krw;
    }, 0);
    return {
      lines: lines,
      krw: krw,
      eur: lines.some(function (l) {
        return l.cur !== 'KRW' && l.v != null;
      }),
      alpha: lines.some(function (l) {
        return l.alpha;
      })
    };
  }
  function optText(opt) {
    opt = opt || {};
    var a = [];
    if (opt.doc) a.push('개별서류 대행');
    if (opt.exp) a.push('노출 시나리오');
    return a.join(', ') || '-';
  }
  function fxNote() {
    var d = new Date();
    return (
      FX.src +
      ' · ' +
      FX.date +
      ' 11:00 고시 · 조회 ' +
      today() +
      ' ' +
      ('0' + d.getHours()).slice(-2) +
      ':' +
      ('0' + d.getMinutes()).slice(-2)
    );
  }
  function stampFor(size) {
    var s = qset();
    return +(size === '대기업(중견기업)' ? s.stl : size === '중소기업(소기업)' ? s.sts : s.stm) || 0;
  }
  function sealImg(cls) {
    return W.WMIMG && WMIMG.seal ? '<img class="' + (cls || 'qseal') + '" src="' + WMIMG.seal + '" alt="직인">' : '';
  }
  function qmName(o) {
    return esc(o.name) + (o.title && o.name.indexOf(o.title) < 0 ? ' ' + esc(o.title) : '');
  }
  // ── 통일 견적서 (2026-12-19 샘플 quotesample/견적서_통일샘플.html): 위·아래는 물질별·통합이 같고 가운데 금액 표만 다름 ──
  // 고정 문구(요구사항 FR-17): 슬로건 · 하단 문구 · 발급 사이트 이름 · 문의 메일 설명
  var QFIX = {
    slogan: '“사람을 먼저 생각하고, 기술에 도전하는 기업”',
    tag: 'Chemical Management Expert Group, TO21',
    site: 'LOAHUB 참조권 구매사이트',
    mail: 'K-REACH 대표 메일'
  };
  function dash(v) {
    return v != null && String(v).trim() ? esc(v) : '-';
  }
  function lbl(t) {
    return (
      '<span class="lbl">' +
      t
        .split('')
        .map(function (c) {
          return '<span>' + c + '</span>';
        })
        .join('') +
      '</span>'
    );
  }
  function qkv(rows) {
    return (
      '<table class="qkv">' +
      rows
        .map(function (r) {
          return '<tr><th>' + lbl(r[0]) + '</th><td>' + r[1] + '</td></tr>';
        })
        .join('') +
      '</table>'
    );
  }
  function qlogoImg() {
    return W.WMIMG && (WMIMG.qlogo || WMIMG.logo)
      ? '<img class="qlogo" src="' + (WMIMG.qlogo || WMIMG.logo) + '" alt="TO21">'
      : '<span class="logo">TO21</span>';
  }
  function addrOf(o) {
    var a1 = o.addr1 != null ? o.addr1 : o.addr || '';
    return { a1: (o.zip ? '(' + esc(o.zip) + ') ' : '') + dash(a1), a2: o.addr1 != null ? esc(o.addr2 || '') : '' };
  }
  function wsep() {
    return '<span class="sep">|</span>';
  }
  // 공급받는자(구매자, 왼쪽) · 공급자(판매자, 오른쪽): 같은 줄에 같은 항목
  function partyTable(qm) {
    var s = qset(),
      b = ME,
      ab = addrOf(b),
      as = addrOf(s);
    var who = function (l, r) {
      return (
        '<td class="who" colspan="2">' + l + '</td><td class="gap"></td><td class="who" colspan="2">' + r + '</td>'
      );
    };
    var kvr = function (k, l, r, rc) {
      return (
        '<td class="k">' +
        (k ? lbl(k) : '') +
        '</td><td>' +
        l +
        '</td><td class="gap"></td><td class="k">' +
        (k ? lbl(k) : '') +
        '</td><td' +
        (rc ? ' class="' + rc + '"' : '') +
        '>' +
        r +
        '</td>'
      );
    };
    // 12-23(rev 1)부터: 이메일에 한 줄을 주고 대표 전화는 사업자번호 옆으로 — 긴 이메일·휴대폰이 줄 중간에서 끊기지 않고 전체 줄 수는 같음
    var rev = !!ctx.rev,
      nw = function (t) {
        return rev ? '<span class="nw">' + t + '</span>' : t;
      },
      mailLine = function (e) {
        var t = dash(e),
          n = String(e || '').length;
        return (
          '<br><span class="nw qmail"' +
          (n > 38 ? ' style="font-size:' + Math.max(7, (12.5 * 38) / n).toFixed(1) + 'px"' : '') +
          '>' +
          t +
          '</span>'
        );
      },
      bizTel = function (o) {
        return rev ? nw(dash(o.bizno)) + wsep() + nw('전화 ' + dash(o.tel)) : dash(o.bizno);
      };
    return (
      '<table class="qparty"><colgroup><col style="width:12%"><col style="width:35%"><col style="width:6%"><col style="width:12%"><col style="width:35%"></colgroup>' +
      '<tr class="hd"><th colspan="2"><span class="tt">공급받는자</span><span class="ts">(구매자)</span></th><th class="gap"></th><th colspan="2"><span class="tt">공급자</span><span class="ts">(판매자)</span></th></tr>' +
      '<tr>' +
      who('<b>' + dash(b.company) + '</b>' + wsep() + dash(b.url), '<b>' + dash(s.co) + '</b>' + wsep() + dash(s.url)) +
      '</tr>' +
      '<tr class="co">' +
      who(
        '<b>' +
          dash(b.name) +
          (b.title ? ' ' + esc(b.title) : '') +
          '</b>' +
          wsep() +
          nw(dash(b.phone)) +
          (rev ? mailLine(b.email) : wsep() + dash(b.email)),
        '<b>' + qmName(qm) + '</b>' + wsep() + nw(dash(qm.tel)) + (rev ? mailLine(qm.email) : wsep() + dash(qm.email))
      ) +
      '</tr>' +
      '<tr>' +
      kvr('사업자번호', bizTel(b), bizTel(s)) +
      '</tr>' +
      '<tr>' +
      kvr('대표자', dash(b.ceo), dash(s.ceo) + '<span class="in">(인)' + sealImg('qseal') + '</span>', 'sealcell') +
      '</tr>' +
      '<tr>' +
      kvr('주소', ab.a1, as.a1) +
      '</tr>' +
      (rev
        ? '<tr class="last">' + kvr('', ab.a2, as.a2) + '</tr></table>'
        : '<tr>' +
          kvr('', ab.a2, as.a2) +
          '</tr>' +
          '<tr class="last">' +
          kvr('전화번호', dash(b.tel), dash(s.tel)) +
          '</tr></table>')
    );
  }
  function quoteHead(no, total, alpha, qm) {
    var s = qset();
    return (
      '<div class="qhd keep"><div class="qno">견적번호 : <b>' +
      esc(no) +
      '</b></div>' +
      '<div class="qbrand"><div class="l">' +
      qlogoImg() +
      '<div class="slogan">' +
      QFIX.slogan +
      '</div></div><div class="t">견적서</div></div>' +
      partyTable(qm) +
      '<div class="qcond">' +
      qkv([
        ['용역기간', esc(s.term)],
        ['납품장소', dash(ME.company)],
        ['대금지불조건', esc(s.pay)]
      ]) +
      qkv([
        ['견적일자', korDate()],
        ['견적유효기간', esc(quoteValidUntil(ctx.date || today(), s.valid)) + '까지']
      ]) +
      '</div>' +
      '<div class="qsum"><div class="amt">견적금액 :<em>' +
      amt(total, alpha) +
      '</em>원 (VAT 별도)</div><div class="unit">(단위: 원)</div></div></div>'
    );
  }
  // [비고] 상자: ① 공통 비고(SCR-A-12) → ② 상품별 견적서 비고(SCR-A-04-1, 통합은 모든 물질에 같은 문장은 한 번만, 다른 문장은 물질 이름 아래) → 외화가 있을 때만 환율 기준
  function notesHtml(mats, fx) {
    var s = qset(),
      p = function (l) {
        return '<p class="nl">' + esc(l) + '</p>';
      };
    var cn = String(s.notes || '')
      .split('\n')
      .map(function (l) {
        return l.trim();
      })
      .filter(Boolean); // 공통 비고(SCR-A-12): 입력한 줄 그대로
    var lines = function (m) {
      return String(m.memo || '')
        .split('\n')
        .map(function (l) {
          return l.trim();
        })
        .filter(Boolean);
    }; // 견적서 비고(SCR-A-04-1): 입력한 줄 그대로(같은 줄을 여러 번 써도 모두)
    var common = [],
      per = [];
    if (mats.length > 1)
      mats.forEach(function (m) {
        lines(m).forEach(function (l) {
          if (
            common.indexOf(l) < 0 &&
            mats.every(function (x) {
              return lines(x).indexOf(l) >= 0;
            })
          )
            common.push(l);
        });
      }); // 통합: 모든 물질에 똑같이 있는 줄만 한 번
    mats.forEach(function (m) {
      var own = lines(m).filter(function (l) {
        return common.indexOf(l) < 0;
      });
      if (own.length) per.push({ m: m, own: own });
    });
    if (mats.length === 1 && per.length) {
      common = per[0].own;
      per = [];
    } // 물질별: 소제목 없이 그대로
    return (
      '<div class="qnotes"><h4>[비고]</h4>' +
      cn.map(p).join('') +
      common.map(p).join('') +
      per
        .map(function (x) {
          return (
            '<p class="nt">' +
            esc(fitW(x.m.en || x.m.name, 440, 12, true)) +
            ' (CAS No. ' +
            esc(x.m.cas) +
            ')</p>' +
            x.own.map(p).join('')
          );
        })
        .join('') + // 줄 단위로 쪽을 나눌 수 있게 묶지 않음(paginateQuote)
      (fx
        ? '<p class="nl fxnote">※ 환율: 한국수출입은행 매매기준율(영업일 11시 고시, 이전·휴일은 직전 영업일) · ' +
          esc(FX.date) +
          ' USD ' +
          num(FX.base ? FX.base.USD : FX.USD) +
          '원, EUR ' +
          num(FX.base ? FX.base.EUR : FX.EUR) +
          '원</p>' +
          // 적용 환율 (FR-75, 12-23). base 가 없는 예전 견적서는 저장된 환율 그대로 표시
          (FX.base
            ? '<p class="nl">※ 적용 환율: USD ' +
              num(FX.USD) +
              '원, EUR ' +
              num(FX.EUR) +
              '원 (위 환율의 1의 자리를 올린 뒤 ' +
              num(FX.margin) +
              '원을 더한 금액)</p>'
            : '') +
          '<p class="nl">※ 외화 금액의 원화 환산액은 참고용이며, 실제 청구 금액은 세금계산서 발행일의 환율로 다시 계산합니다.</p>'
        : '') +
      '</div>'
    );
  }
  function quoteFoot(no) {
    var s = qset();
    return (
      '<div class="keep qfootw"><div class="qfoot"><div>본 견적서는 <b>' +
      QFIX.site +
      '</b>에서 발급한 문서입니다.<br>' +
      '<span class="nw">견적번호 ' +
      esc(no) +
      '</span><span class="sep">·</span><span class="nw">발급일시 ' +
      esc(issuedAt()) +
      '</span><br><span class="nw">문의 ' +
      dash(s.email) +
      ' (' +
      QFIX.mail +
      ')</span></div>' +
      qlogoImg() +
      '</div>' +
      '<p class="qtag">' +
      QFIX.tag +
      '</p></div>'
    );
  }
  function amt(v, a) {
    return '<span class="nw">' + num(v) + (a ? ' + α' : '') + '</span>';
  }
  var FXSYM = { EUR: '€', USD: '$' };
  // 통합 견적서 참조권 구매비용 칸: 원화 항목과 합친 금액 아래에 외화 부분을 "€ … × 환율원 포함"(항목마다 한 줄) — 합계를 외화×환율로 오해하지 않게, 칸은 2줄 유지
  // 물질명 한 줄 (2026-12-20): 이름이 길면 글자 폭을 재서 정해진 폭 안으로 자르고 "…" — 태그 없이 글자만 바꾸므로 미리보기와 PDF가 같다. 물질은 CAS No.로 구분
  var _cv = null;
  function textW(t, px, bold) {
    try {
      if (!_cv) _cv = document.createElement('canvas').getContext('2d');
      _cv.font = (bold ? '700 ' : '400 ') + px + 'px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif');
      return _cv.measureText(t).width * 1.04;
    } catch (e) {
      var w = 0;
      for (var i = 0; i < t.length; i++) {
        var c = t.charAt(i);
        w += /[\u1100-\uD7A3]/.test(c) ? 1 : /[A-Z0-9]/.test(c) ? 0.64 : 0.54;
      }
      return w * px;
    }
  }
  function fitW(t, maxPx, px, bold) {
    t = String(t || '');
    if (textW(t, px, bold) <= maxPx) return t;
    var lo = 0,
      hi = t.length,
      f = function (n) {
        return t.slice(0, n).replace(/[\s,(\[-]+$/, '') + '…';
      };
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (textW(f(mid), px, bold) <= maxPx) lo = mid;
      else hi = mid - 1;
    }
    return f(lo);
  }
  function nobr(t) {
    return String(t)
      .replace(/ /g, '\u00a0')
      .replace(/([-\/])/g, '$1\u2060');
  } // 문장 안 물질명이 줄 끝에서 둘로 나뉘지 않게
  function fxLines(ls) {
    return ls.length
      ? '<span class="fx">' +
          ls
            .map(function (l) {
              return (FXSYM[l.cur] || l.cur) + ' ' + num(l.v) + ' × ' + num(FX[l.cur]) + '원 포함';
            })
            .join('<br>') +
          '</span>'
      : '';
  }
  function quoteDoc(items, no, kind) {
    items = items.map(function (it) {
      return { mid: it.mid, band: it.band, opt: it.opt || {} };
    });
    if (items.length === 1 && kind !== '통합') {
      var it = items[0],
        m = mById(it.mid),
        c = calc(m, it.band, it.opt),
        gi = 0;
      var rows = [1, 2, 3]
        .map(function (g) {
          var ls = c.lines.filter(function (l) {
            return l.g === g;
          });
          if (!ls.length) return '';
          gi++;
          return (
            '<tr class="grp"><td colspan="4">' +
            gi +
            '. ' +
            GROUPS[g] +
            (g === 1 ? ' (CAS No. ' + esc(m.cas) + ')' : '') +
            '</td></tr>' +
            ls
              .map(function (l) {
                var fx = l.cur !== 'KRW' && l.v != null;
                var unit = l.alpha ? 'α' : fx ? '<span class="nw">' + num(l.krw) + '</span>' + fxLines([l]) : amt(l.v); // 외화: 위에 원화, 아래에 '$ 700 × 1,500원 포함' (통합 견적서와 같은 모양)
                return (
                  '<tr><td class="ind">• ' +
                  esc(l.n) +
                  '</td><td class="right">' +
                  unit +
                  '</td><td class="center">1</td><td class="right b">' +
                  (l.alpha ? '별도 협의(α)' : amt(l.krw)) +
                  '</td></tr>'
                );
              })
              .join('')
          );
        })
        .join('');
      return (
        '<div class="doc qdoc qn q1">' +
        quoteHead(no, c.krw, c.alpha, m.qm || QM) +
        '<table class="qtab q1tab"><colgroup><col style="width:50%"><col style="width:17%"><col style="width:11%"><col style="width:22%"></colgroup><thead><tr><th>구분</th><th>단가</th><th>건수(종)</th><th>금액(원)</th></tr></thead><tbody>' +
        rows +
        '</tbody><tfoot><tr><th colspan="3">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right">' +
        amt(c.krw, c.alpha) +
        '</th></tr></tfoot></table>' +
        notesHtml([m], c.eur) +
        quoteFoot(no) +
        '</div>'
      );
    }
    var tot = 0,
      anyA = false,
      anyFx = false,
      m0 = mById(items[0].mid),
      mats = [];
    var rows2 = items
      .map(function (it) {
        var m = mById(it.mid),
          c = calc(m, it.band, it.opt);
        var g1 = c.lines.filter(function (l) {
            return l.g === 1;
          }),
          ref = g1.reduce(function (a, l) {
            return a + l.krw;
          }, 0);
        var fxl = g1.filter(function (l) {
          return l.cur !== 'KRW' && l.v != null;
        });
        var d = c.lines.filter(function (l) {
            return l.k === 'doc';
          })[0],
          x = c.lines.filter(function (l) {
            return l.k === 'exp';
          })[0],
          st = c.lines.filter(function (l) {
            return l.k === 'stamp';
          })[0];
        tot += c.krw;
        anyA = anyA || c.alpha;
        anyFx = anyFx || c.eur;
        if (mats.indexOf(m) < 0) mats.push(m);
        return (
          '<tr><td class="center nw">' +
          esc(m.cas) +
          '</td><td class="qnm" title="' +
          esc(m.en || m.name) +
          '">' +
          esc(fitW(m.en || m.name, 88, 11.5)) +
          '</td><td class="center nwb">' +
          BANDS[it.band] +
          '</td><td class="right">' +
          amt(ref) +
          fxLines(fxl) +
          '</td><td class="right">' +
          (st ? amt(st.krw) : '-') +
          '</td><td class="right">' +
          (d ? amt(d.krw) : '-') +
          '</td><td class="right">' +
          (x ? (x.alpha ? 'α' : amt(x.krw)) : '-') +
          '</td><td class="right b">' +
          amt(c.krw, c.alpha) +
          '</td></tr>'
        );
      })
      .join('');
    return (
      '<div class="doc qdoc qn q2">' +
      quoteHead(no, tot, anyA, m0.qm || QM) +
      '<table class="qtab q2tab"><colgroup><col style="width:10%"><col style="width:15%"><col style="width:10%"><col style="width:20%"><col style="width:10%"><col style="width:10%"><col style="width:9%"><col style="width:16%"></colgroup>' +
      '<thead><tr><th rowspan="2">CAS No.</th><th rowspan="2">물질명</th><th rowspan="2">등록톤수</th><th rowspan="2">참조권<br>구매비용</th><th rowspan="2">수수료<br><small>(정부수입인지)</small></th><th colspan="2">컨설팅비용</th><th rowspan="2">금&nbsp;&nbsp;액</th></tr><tr><th>개별서류<br>작성대행</th><th>노출<br>시나리오</th></tr></thead><tbody>' +
      rows2 +
      '</tbody><tfoot><tr><th colspan="7">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right q2sum"><span class="nw">₩ ' +
      num(tot) +
      '</span>' +
      (anyA ? ' <span class="nw">+ α</span>' : '') +
      '</th></tr></tfoot></table>' +
      '<p class="qsm">참조권 구매비용 = 협의체 운영비용 + 시험자료 참조권 + 위해성 자료(유해성 파트, 10톤 이상) + 컨설팅 기관의 참조권 행정비용</p>' +
      notesHtml(mats, anyFx) +
      quoteFoot(no) +
      '</div>'
    );
  }
  function issuedAt() {
    if (ctx.issued) return ctx.issued;
    var d = new Date();
    return today() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function korDate() {
    var t = (ctx.date || today()).split('-');
    return t[0] + '년 ' + t[1] + '월 ' + t[2] + '일';
  }
  var WMC = {};
  function wmBg(txt) {
    // 워터마크: 화산협 KCIA 로고 / 티오이십일 로고 이미지를 흐리게 반복 (실제 서비스는 관리자가 올린 이미지)
    if (W.WMIMG) return 'url(' + (txt === 'KCIA' ? WMIMG.kcia : WMIMG.to21) + ')';
    if (!WMC[txt]) {
      var c = document.createElement('canvas');
      c.width = 460;
      c.height = 330;
      var g = c.getContext('2d');
      g.translate(230, 165);
      g.rotate(-Math.PI / 6);
      g.font = '900 104px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(37,99,235,0.11)';
      g.fillText(txt, 0, 0);
      WMC[txt] = c.toDataURL('image/png');
    }
    return 'url(' + WMC[txt] + ')';
  }
  function fill(s, v) {
    return esc(s).replace(/\{\{(\S+?)\}\}/g, function (_, k) {
      return v[k] != null ? esc(v[k]) : '{{' + k + '}}'; /* 문장 안 값은 태그 없이 (PDF 겹침 방지) */
    });
  }
  // 물질별 신청서 문구 (FR-67): 상품 입력 > 공통 양식. 칸마다 공통 따름(inh) / 직접 입력(cus) / 표시 안 함(hide)
  function appDef() {
    return { foot: { m: 'inh', t: '' }, notes: { m: 'inh', list: [] }, alpha: { m: 'inh', type: 'nc' }, hide: [] };
  }
  function resolveApp(m, fk) {
    // 변경등록 양식(kcc·toc)은 양식 공통 문구만 쓰고, 물질별 문구는 후발등록 양식에만 적용. 표에서 뺀 줄은 둘 다 (FR-67)
    var chg = !!fk && fk.length === 3,
      a = chg ? Object.assign(appDef(), { hide: (m.app || appDef()).hide }) : m.app || appDef(),
      base = COMMONAPP[fk || (m.kcia ? 'kc' : 'to')];
    function pick(f, cusVal, baseVal) {
      return a[f].m === 'cus'
        ? { v: cusVal, src: 'p' }
        : a[f].m === 'hide'
          ? { v: null, src: 'h' }
          : { v: baseVal, src: 'c' };
    }
    return {
      foot: pick('foot', a.foot.t, base.foot),
      notes: pick('notes', a.notes.list, base.notes),
      alpha: pick('alpha', a.alpha.type, base.alpha),
      hide: a.hide || []
    };
  }
  function appDiff(m) {
    var a = m.app || appDef(),
      d = [];
    if (a.foot.m !== 'inh') d.push('각주');
    if (a.notes.m !== 'inh') d.push('비고');
    if (a.alpha.m !== 'inh') d.push('α 안내');
    if ((a.hide || []).length) d.push('뺀 항목');
    return d;
  }
  function visItems(m) {
    var h = resolveApp(m).hide;
    return ITEMS.map(function (x, i) {
      return { x: x, i: i };
    }).filter(function (o) {
      return h.indexOf(o.x.k) < 0;
    });
  }
  function groupHead(vis, j) {
    var o = vis[j],
      g = o.i < 6 ? 0 : 1,
      first = j === 0 || (vis[j - 1].i < 6 ? 0 : 1) !== g;
    if (!first) return '';
    var n = vis.filter(function (v) {
      return (v.i < 6 ? 0 : 1) === g;
    }).length;
    return '<td rowspan="' + n + '">' + (g ? '컨설팅 수수료' : '협의체 참조권') + '</td>';
  }
  function agreeRows(m, st, withCtl) {
    function pr(k) {
      var p = m.price[k] || [null, 'KRW'];
      return k === 'exp' && p[0] == null ? 'α (별도 협의)' : money(p[0], p[1]);
    }
    var on = { op: true, adm: true, doc: st.opt.doc, exp: st.opt.exp, risk: st.opt.risk };
    on['t' + st.band] = true;
    var vis = visItems(m);
    return (
      vis
        .map(function (o, j) {
          var x = o.x,
            i = o.i,
            head = groupHead(vis, j),
            ctl;
          var name = x.n + (x.need === '필수' ? '(필수)' : x.need === '선택' || x.need === '선택, α' ? '(선택)' : '');
          if (!withCtl) ctl = '<b>' + (on[x.k] ? 'O' : '-') + '</b>';
          else if (x.band != null)
            ctl =
              x.band >= 3 && x.band <= m.max
                ? '<span class="muted">별도 문의</span>' // 1,000톤 이상 (FR-16, 12-23)
                : bandOk(m, x.band)
                  ? '<label class="check"><input type="radio" name="ag-band" value="' +
                    x.band +
                    '"' +
                    (x.band === st.band ? ' checked' : '') +
                    '> 동의</label>'
                  : '<span class="muted">판매 안 함</span>';
          else if (x.need === '필수')
            ctl =
              '<label class="check" title="필수 항목은 바꿀 수 없습니다"><input type="checkbox" checked disabled> 동의 <small class="muted">(필수)</small></label>';
          else if (x.k === 'risk')
            ctl =
              '<label class="check"><input type="checkbox" name="ag-risk"' +
              (st.opt.risk ? ' checked' : '') +
              (st.band >= 1 ? '' : ' disabled') +
              '> 동의</label>';
          else
            ctl =
              '<label class="check"><input type="checkbox" name="ag-' +
              x.k +
              '"' +
              (on[x.k] ? ' checked' : '') +
              '> 동의</label>';
          var gs = i >= 6 && (j === 0 || vis[j - 1].i < 6);
          return (
            '<tr class="' +
            (i < 6 ? 'g-ref' : 'g-con') +
            (gs ? ' g-start' : '') +
            '">' +
            head +
            '<td>' +
            name +
            '</td><td>' +
            x.t +
            '</td>' +
            (withCtl ? '<td class="right">' + pr(x.k) + '</td>' : '') +
            '<td class="center">' +
            ctl +
            '</td></tr>'
          );
        })
        .join('') + cuRow(st, withCtl)
    );
  }
  // 소비자용도 유무(O/X)(필수) (FR-70): 모든 양식
  function cuRow(st, withCtl) {
    var ctl = withCtl
      ? '<span class="cu-pick"><label class="check"><input type="radio" name="ag-cu" value="O"' +
        (st.cu === 'O' ? ' checked' : '') +
        '> O</label><label class="check"><input type="radio" name="ag-cu" value="X"' +
        (st.cu === 'X' ? ' checked' : '') +
        '> X</label></span>'
      : '<b>' + (st.cu || '') + '</b>';
    return (
      '<tr class="g-cu g-start"><td colspan="2"><b>소비자용도 유무(O/X)(필수)</b></td><td>-</td>' +
      (withCtl ? '<td></td>' : '') +
      '<td class="center">' +
      ctl +
      '</td></tr>'
    );
  }
  function costRows(m) {
    var vis = visItems(m);
    return vis
      .map(function (o, j) {
        var x = o.x,
          p = m.price[x.k] || [null, 'KRW'];
        return (
          '<tr>' +
          groupHead(vis, j) +
          '<td>' +
          x.n +
          '</td><td>' +
          x.t +
          '</td><td class="right">' +
          (x.k === 'exp' && p[0] == null ? 'α' : money(p[0], p[1])) +
          '</td></tr>'
        );
      })
      .join('');
  }
  function appNotesHtml(m, hl) {
    var r = resolveApp(m),
      cls = function (src) {
        return hl && src === 'p' ? ' class="hl-p"' : '';
      },
      out = '';
    if (r.foot.v)
      out +=
        '<p' +
        cls(r.foot.src) +
        '>' +
        String(r.foot.v).replace(/\r\n?/g, '\n').split('\n').map(esc).join('<br>') +
        '</p>'; // 입력한 줄바꿈 유지
    (r.notes.v || []).forEach(function (t) {
      out += '<p' + cls(r.notes.src) + '>' + esc(t) + '</p>';
    }); // 번호는 입력한 그대로
    if (r.alpha.v && ALPHA[r.alpha.v])
      out +=
        '<table class="ftab abox' +
        (hl && r.alpha.src === 'p' ? ' hl-p' : '') +
        '"><tr><td>' +
        ALPHA[r.alpha.v].map(esc).join('<br>') +
        '</td></tr></table>';
    if (hl) {
      var h = [];
      if (r.foot.src === 'h') h.push('판매 범위 각주');
      if (r.notes.src === 'h') h.push('비고 항목');
      if (r.alpha.src === 'h') h.push('α 안내 박스');
      r.hide.forEach(function (k) {
        h.push("표의 '" + itemName(k) + "' 줄");
      });
      if (h.length) out += '<p class="hl-h">표시 안 함: ' + h.join(', ') + '</p>';
    }
    return out;
  }
  // 실제 양식 전체 (A4)
  // vo (양식관리 편집 미리보기 전용, 2026-12-20): { blk: 문단마다 data-blk="묶음:번호", auto: 프로그램이 만드는 부분을 회색 점선으로 } — 발급 문서·PDF에는 쓰지 않는다
  function fullApp(m, st, no, hl, vo) {
    vo = vo || {};
    var F = (W.APPFORMS || {})[m.kcia ? 'kc' : 'to'] || { head: [], b1: [], b3: [] },
      party = m.kcia ? '규약당사자' : '협약당사자';
    var nm = m.en || m.name,
      v = {
        물질: '[' + nobr(fitW(nm, 300, 12.5)) + ', CAS No. ' + m.cas + ']',
        업체명: st.b.co,
        주소: st.b.addr,
        계약일: st.b.date.replace(/^(\d+)-(\d+)-(\d+)$/, '$1년 $2월 $3일')
      };
    function titleV(s) {
      var rest = String(s).replace(/\{\{(\S+?)\}\}/g, function (_, k) {
        return k === '물질' ? '[, CAS No. ' + m.cas + ']' : String(v[k] || '');
      });
      return Object.assign({}, v, {
        물질: '[' + nobr(fitW(nm, Math.max(120, 668 - textW(rest, 18, true)), 18, true)) + ', CAS No. ' + m.cas + ']'
      });
    }
    function sec(list, key) {
      return list
        .map(function (x, i) {
          var t = fill(x[1], x[0] === 't' ? titleV(x[1]) : v),
            a = vo.blk ? ' data-blk="' + key + ':' + i + '"' : '';
          return x[0] === 't'
            ? '<h2 class="ftitle"' + a + '>' + t + '</h2>'
            : x[0] === 'h'
              ? '<h3' + a + '>' + t + '</h3>'
              : x[0] === 'c'
                ? '<p class="center"' + a + '>' + t + '</p>'
                : '<p' + a + '>' + t + '</p>';
        })
        .join('');
    }
    function auto(html, label) {
      return vo.auto ? '<div class="auto-gen"><span class="auto-lbl">' + label + '</span>' + html + '</div>' : html;
    }
    var c = calc(m, st.band, Object.assign({}, st.opt, { noStamp: true }));
    return (
      '<div class="a4doc" style="word-break:keep-all;overflow-wrap:break-word;background-image:' +
      wmBg(m.kcia ? 'KCIA' : 'TO21') +
      '">' +
      (no ? '<div class="a4no">문서번호 ' + no + '</div>' : '') +
      sec(F.head, 'head') +
      auto(
        '<div class="keep"><h3 class="center">&lt; 구매 동의사항 &gt;</h3><table class="ftab"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th>구매동의</th></tr></thead><tbody>' +
          agreeRows(m, st, false) +
          '</tbody></table>' +
          '<table class="ftab"><tr><th style="width:32%">' +
          party +
          '가 아닌<br>공동제출의무자<br>&lt;참조권 구매자&gt;</th><td>업체명 : <b>' +
          esc(st.b.co) +
          '</b><br>선임번호(해당 시) : <b>' +
          esc(st.b.no || '') +
          '</b><br>주 소 : <b>' +
          esc(st.b.addr) +
          '</b><br>대표이사 : <b>' +
          esc(st.b.ceo) +
          '</b> <span class="seal">(인)</span></td></tr></table></div>',
        '자동 생성 · 구매 동의사항·구매자 정보 (상품 가격·회원 정보)'
      ) +
      '<div class="pbreak"></div>' +
      sec(F.b1, 'b1') +
      '<div class="pbreak"></div>' +
      auto(
        '<div class="keep"><h3>[별지 2] 참조권 구매항목별 비용</h3><p class="right" style="margin:0;font-size:12px">(단위 : 원' +
          (hasEUR(m) ? '·외화' : '') +
          ', 부가세 별도)</p><table class="ftab"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th>비용</th></tr></thead><tbody>' +
          costRows(m) +
          '</tbody></table></div>' +
          '<div class="anotes">' +
          appNotesHtml(m, hl) +
          '</div>',
        '자동 생성 · [별지 2] 비용 표(상품 가격) + 각주·비고·α(아래 [별지 2] 공통 문구 또는 개별 상품등록 ④)'
      ) +
      '<div class="pbreak"></div>' +
      sec(F.b3, 'b3') +
      '</div>'
    );
  }
  // A4 PDF: html2pdf(cdnjs) → 실패하면 인쇄 창(PDF로 저장)
  // 견적서 표가 쪽 경계에 걸리면 행 단위로 나누고 다음 쪽에 머리글을 다시 붙인다
  // 금액 입력: 숫자만, 3자리마다 쉼표
  document.addEventListener('input', function (e) {
    var t = /** @type {HTMLInputElement} */ (e.target);
    if (!t.matches || !t.matches('input[data-money]')) return;
    var d = t.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    t.value = d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
  });
  function itemName(k) {
    var x = ITEMS.filter(function (i) {
      return i.k === k;
    })[0];
    return x.n + (x.band != null ? ' ' + BANDS[x.band] : '');
  }
  function paginateQuote(doc) {
    var mm = doc.offsetWidth / 210,
      pageH = (297 - 28) * mm,
      guard = 0;
    function topOf(n) {
      return n.getBoundingClientRect().top - doc.getBoundingClientRect().top;
    }
    function botOf(n) {
      return n.getBoundingClientRect().bottom - doc.getBoundingClientRect().top;
    }
    var tables = $all('table.qtab', doc);
    tables.forEach(function (tb) {
      while (guard++ < 50) {
        var rows = $all(':scope > tbody > tr', tb),
          cut = -1;
        for (var i = 1; i < rows.length; i++) {
          var t0 = topOf(rows[i]),
            b0 = botOf(rows[i]);
          if (Math.floor(t0 / pageH) !== Math.floor((b0 - 1) / pageH)) {
            cut = i;
            break;
          }
        }
        if (cut < 0) {
          var ft = tb.tFoot;
          if (ft && rows.length > 1 && Math.floor(topOf(ft) / pageH) !== Math.floor((botOf(ft) - 1) / pageH))
            cut = rows.length - 1;
        }
        if (cut < 0) break;
        var nt = tb.cloneNode(false);
        $all(':scope > colgroup, :scope > thead', tb).forEach(function (n) {
          nt.appendChild(n.cloneNode(true));
        });
        var nb = document.createElement('tbody');
        nt.appendChild(nb);
        rows.slice(cut).forEach(function (r) {
          nb.appendChild(r);
        });
        if (tb.tFoot) nt.appendChild(tb.tFoot);
        var sp = document.createElement('div');
        sp.className = 'qsplit';
        tb.parentNode.insertBefore(sp, tb.nextSibling);
        sp.parentNode.insertBefore(nt, sp.nextSibling);
        var b = botOf(tb),
          next = (Math.floor(b / pageH) + 1) * pageH;
        sp.style.height = Math.max(0, next - b + 10 * mm) + 'px'; // 다음 쪽 위 여백
        tb = nt;
      }
    });
    // [비고] 상자: 쪽 끝을 넘으면 줄 단위로 나눠 다음 쪽에 "[비고] (계속)" 상자로 이어 씀 (소제목은 다음 줄과 같이 넘김)
    var nbox = $('.qnotes', doc),
      pad = 4 * mm;
    function fillTo(el, pg) {
      var end = (pg + 1) * pageH - 3 * mm,
        b = botOf(el);
      if (end > b) el.style.minHeight = el.getBoundingClientRect().height + end - b + 'px';
    }
    while (nbox && guard++ < 80) {
      var kids = $all(':scope > p', nbox),
        cut = -1,
        bp = Math.floor(topOf(nbox) / pageH);
      for (var k = 0; k < kids.length; k++) {
        var pk = Math.floor(topOf(kids[k]) / pageH),
          lim = (pk + 1) * pageH - pad;
        if (botOf(kids[k]) > lim || pk !== bp) {
          cut = k;
          break;
        }
      }
      if (cut < 0) break;
      if (cut > 0 && kids[cut - 1].classList.contains('nt')) cut--;
      if (cut === 0) {
        var sp0 = document.createElement('div');
        sp0.className = 'qsplit';
        nbox.parentNode.insertBefore(sp0, nbox);
        sp0.style.height = Math.max(0, (bp + 1) * pageH - topOf(nbox) + 10 * mm) + 'px';
        continue;
      }
      var nb2 = nbox.cloneNode(false);
      nb2.style.minHeight = '';
      var h = document.createElement('h4');
      h.textContent = '[비고] (계속)';
      nb2.appendChild(h);
      kids.slice(cut).forEach(function (n) {
        nb2.appendChild(n);
      });
      var sp = document.createElement('div');
      sp.className = 'qsplit';
      nbox.parentNode.insertBefore(sp, nbox.nextSibling);
      sp.parentNode.insertBefore(nb2, sp.nextSibling);
      fillTo(nbox, bp);
      sp.style.height = Math.max(0, (bp + 1) * pageH - botOf(nbox) + 10 * mm) + 'px';
      nbox = nb2;
    }
    // 회사 정보(바닥글)는 마지막 쪽 맨 아래로: 같은 쪽의 마지막 [비고] 상자를 늘려 바닥글 바로 위까지 채움. 바닥글이 쪽 끝을 넘으면 다음 쪽으로
    var f = $('.qfootw', doc),
      boxes = $all('.qnotes', doc),
      lastBox = boxes[boxes.length - 1];
    if (f) {
      var ft = topOf(f),
        fb = botOf(f),
        pg = Math.floor(ft / pageH);
      if (Math.floor((fb - 1) / pageH) !== pg) {
        if (lastBox) fillTo(lastBox, Math.floor(topOf(lastBox) / pageH));
        var sp2 = document.createElement('div');
        sp2.className = 'qsplit';
        f.parentNode.insertBefore(sp2, f);
        sp2.style.height = Math.max(0, (pg + 1) * pageH - botOf(sp2) + 10 * mm) + 'px';
        ft = topOf(f);
        fb = botOf(f);
        pg = Math.floor(ft / pageH);
      }
      var end = (pg + 1) * pageH - 3 * mm;
      if (end > fb) {
        if (lastBox && Math.floor(topOf(lastBox) / pageH) === pg)
          lastBox.style.minHeight = lastBox.getBoundingClientRect().height + end - fb + 'px';
        else f.style.marginTop = parseFloat(getComputedStyle(f).marginTop) + end - fb + 'px';
      }
    }
  }
  var V2 =
    +ctx.v >= 2
      ? createV2(ctx, {
          esc: esc,
          num: num,
          quoteHead: quoteHead,
          quoteFoot: quoteFoot,
          fitW: fitW,
          fill: fill,
          nobr: nobr,
          textW: textW,
          resolveApp: resolveApp,
          itemName: itemName
        })
      : null;
  return {
    v: V2 ? 2 : 1,
    quoteDoc: V2 ? V2.quoteDoc : quoteDoc,
    fullApp: V2 ? V2.fullApp : fullApp,
    calcOrder: V2 ? V2.calc : null,
    noteBlock: V2 ? V2.noteBlock : null,
    agreeRows: agreeRows,
    costRows: costRows,
    calc: calc,
    resolveApp: resolveApp,
    appDiff: appDiff,
    visItems: visItems,
    money: money,
    num: num,
    optText: optText,
    template: template,
    watermark: watermark,
    bandOk: bandOk,
    paginateQuote: paginateQuote,
    itemName: itemName,
    hasEUR: hasEUR,
    appNotesHtml: appNotesHtml
  };
}
