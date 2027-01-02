// 참조권 구매신청서 본문 (FR-83~87). env = { ctx 문서 자료, resolveApp 상품별 문구 고르기 }
// 현업 원본(화산협·티오이십일, 후발·변경 4종)의 표·문구 구조를 따른다 — 임의로 바꾸지 않는다
import { esc, num, fitW, nobr, fill } from './docText';
import {
  ALPHA_PRICE_VERSION,
  alphaLines,
  commonAlphaLines,
  hasAlphaMark,
  hasExposurePrice,
  ownAlphaLines
} from './alphaBox';
import { expItem, hasConsumer, riskDue, testUpgradePart } from './order';
import {
  TON_LONG,
  TON_SHORT,
  SYM,
  WM_KEYS,
  formKey,
  pricesOf,
  orderProduct,
  orderOfSt,
  alphaKind,
  hasGovernmentPrice,
  withKeco,
  withGovernmentNote,
  governmentNote,
  splitsUses,
  dashesUnsoldRisk,
  readsAlphaLookalikes,
  followsOriginal,
  usesAutoNotes,
  usesCommonAlpha
} from './docShared';

// 외화는 원본처럼 외화 그대로. 0원은 문서 버전 6부터 '-'로 적는다
const pm = (v, cur, zeroAsDash) => (v == null || (zeroAsDash && !Number(v)) ? '-' : (SYM[cur] || '') + num(v));
const td = (html, cls, attr) => '<td' + (cls ? ' class="' + cls + '"' : '') + (attr || '') + '>' + html + '</td>';
/** 표의 줄을 만들 때 함께 쓰는 값. kc 화산협 양식, chg 변경등록 양식, up 톤수 상향, cost [별지 2] 비용 표, original 원본 Word와 맞춘 문서 */
function formBase(ctx, m, st, fk, cost) {
  const prices = pricesOf(m),
    order = orderOfSt(st),
    kc = fk[0] === 'k',
    up = order.reg === 'UP';
  return {
    m,
    st,
    cost,
    original: followsOriginal(ctx),
    zeroAsDash: splitsUses(ctx),
    noExposure: lacksExposure(ctx, m, order) || skipsRiskData(ctx, m, order),
    noRisk: skipsRiskData(ctx, m, order) || (dashesUnsoldRisk(ctx) && !Number((prices.RISK || {}).price_amt)),
    kc,
    up,
    chg: fk.length === 3,
    prices,
    order,
    amt: cd => (prices[cd] ? pm(prices[cd].price_amt, prices[cd].currency_cd, splitsUses(ctx)) : '-'),
    star: up && kc ? '<sup>*</sup>' : ''
  };
}
/** 화산협 표의 노출시나리오 줄을 '-'로 적는지: 팔지 않는 항목은 줄을 빼지 않고 '-'로 적는다 (12-28) */
const lacksExposure = (ctx, m, order) =>
  usesAutoNotes(ctx) && !!m.kcia && !hasExposurePrice(pricesOf(m), order, !!m.simple, !splitsUses(ctx));
/** 위해성 자료를 받지 않는 물질인지: 간소화 물질이고 전문가/소비자 용도가 없음 (12-23 현업 답, 문서 버전 9부터) */
const skipsRiskData = (ctx, m, order) => dashesUnsoldRisk(ctx) && !!m.simple && !hasConsumer(order);
const agree = (yes, none = '-') => (yes ? 'O' : none);
/** 후발등록: 톤수 구간마다 한 줄 */
const tonRows = b =>
  TON_LONG.map((t, i) => ({
    k: 't' + i,
    g: 0,
    n:
      i === 0 ? '시험자료 참조권<br>(등록 톤수구간 ' + (b.original && b.cost && !b.kc ? '택일' : '선택 1') + ')' : null,
    span: true,
    t,
    a: agree(b.st.band === i, b.kc ? '-' : ''),
    c: i <= b.m.max ? b.amt('T' + i) : '-'
  }));
/** 톤수 상향의 비용: 두 구간의 차이. 통화가 다르면 원화로 계산한다 */
function upgradeCost(ctx, b) {
  const to = b.prices['T' + b.order.band],
    from = b.prices['T' + b.order.from];
  if (!b.up || !to || !from || to.price_amt == null || from.price_amt == null) return '-';
  return to.currency_cd === from.currency_cd
    ? pm(Number(to.price_amt) - Number(from.price_amt), to.currency_cd, b.zeroAsDash)
    : num(testUpgradePart(b.prices, ctx.FX || {}, b.order).krw || 0); // 정부생산자료 차액은 [별지 2]에 적지 않는다
}
/** 변경등록: 바뀌는 톤수 구간 한 줄 */
function changeTonRow(ctx, b) {
  const { order: o, kc, up, cost, star } = b;
  const target = kc ? '<b class="ul">' + TON_LONG[o.band] + (cost ? star : '') + '</b>' : ' ' + TON_LONG[o.band];
  return {
    k: 't',
    g: 0,
    n: '시험자료 참조권' + (cost ? star : ''),
    tall: true,
    t: up
      ? '<span class="nw">' + TON_LONG[o.from] + '</span><br><span class="nw">→' + target + '</span>'
      : '<span class="nw">' + TON_LONG[o.band] + '</span>',
    a: agree(up),
    c: upgradeCost(ctx, b)
  };
}
/** 위해성 자료 줄의 이름: 양식 4종과 표 2종의 원본 문구가 서로 다르다 */
function riskName({ m, kc, chg, cost, original }) {
  if (kc) return chg && cost ? '위해성에 관한 자료(선택)' : '위해성에 관한 자료<br>- 유해성 파트(공통)';
  if (!chg && original)
    return (
      '위해성에 관한 자료<br>' + (m.simple && !cost ? '(소비자용도 있을 경우,<br>10톤이상 필수)' : '(10톤이상 필수)')
    );
  if (!chg) return cost ? '위해성에 관한 자료(선택)' : '위해성에 관한 자료<br>(10톤 이상 필수)';
  if (cost) return '위해성에 관한 자료<br>(필수)';
  return '위해성에 관한 자료<br>' + (m.simple ? '(소비자용도 있을 경우,<br>10톤이상 필수)' : '(10톤이상 필수)');
}
function riskTon({ kc, chg, cost, up }) {
  if (kc) return chg && cost ? '-' : '10톤 이상';
  return chg && cost && up ? '톤수 상향' : '-';
}
function riskRow(b) {
  const due = riskDue(orderProduct(b.m), b.order) && (b.order.opt || {}).risk !== false;
  const price = b.chg || b.kc ? b.amt('RISK') : 'α',
    isShown = !b.noRisk && (due || !b.chg); // 변경등록은 받는 때에만 금액을 적는다
  return { k: 'risk', g: 0, n: riskName(b), t: riskTon(b), a: agree(due), c: isShown ? price : '-' };
}
/** 컨설팅 수수료 줄: 행정비용, 서류 작성, 노출시나리오(화산협만) */
function consultingRows(b) {
  const { chg, cost, amt } = b,
    opt = b.order.opt || {};
  const rows = [
    {
      k: 'adm',
      g: 1,
      n: '컨설팅 기관의 참조권<br>행정비용(필수)',
      t: '-',
      a: chg ? '-' + b.star : 'O',
      c: chg ? '-' : amt('ADM')
    },
    {
      k: 'doc',
      g: 1,
      n: '개별등록서류 작성' + (cost ? '<br>대행(선택)' : ' 대행(선택)'),
      t: '-',
      a: agree(!!opt.doc),
      c: amt(chg ? 'REDOC' : 'DOC')
    }
  ];
  if (b.kc)
    rows.push({
      k: 'exp',
      g: 1,
      n: '위해성에 관한 자료<br>- ' + (cost ? '노출 시나리오' : '노출시나리오') + ' 작성(선택)',
      t: '10톤 이상',
      a: agree(!!opt.exp && !!expItem(orderProduct(b.m), b.order)),
      c: b.noExposure ? '-' : 'α'
    });
  return rows;
}
/** 표의 줄 목록. k 항목, g 0 협의체 참조권 / 1 컨설팅 수수료, n 이름, t 톤수구간, a 구매동의, c 비용. span: 이름 칸을 합칠 줄 수 */
function formRows(env, m, st, fk, cost) {
  const b = formBase(env.ctx, m, st, fk, cost);
  const operation = {
    k: 'op',
    g: 0,
    n: '협의체 운영비용(필수)',
    t: '-',
    a: b.chg ? '-' + b.star : 'O',
    c: b.chg ? '-' : b.amt('OP')
  };
  const tons = b.chg ? [changeTonRow(env.ctx, b)] : tonRows(b);
  const hide = env.resolveApp(m, fk).hide || [];
  return [operation, ...tons, riskRow(b), ...consultingRows(b)].filter(r => !hide.includes(r.k));
}
function formTable(env, m, st, fk, cost) {
  const R = formRows(env, m, st, fk, cost),
    nT = R.filter(r => r.span).length;
  const w = cost ? [10, 38, 35, 17] : [10, 43, 34, 13];
  let out =
    '<table class="ftab' +
    (cost ? ' cost' : '') +
    '"><colgroup>' +
    w.map(x => '<col style="width:' + x + '%">').join('') +
    '</colgroup><thead><tr><th colspan="2">구매항목</th><th>등록 톤수구간</th><th>' +
    (cost ? '비용' : '구매동의') +
    '</th></tr></thead><tbody>';
  R.forEach((r, i) => {
    out += '<tr' + (r.tall ? ' class="tall"' : '') + '>';
    if (i === 0 || R[i - 1].g !== r.g)
      out += td(
        r.g ? '컨설팅<br>수수료' : '협의체<br>참조권',
        'g' + (fk === 'kcc' ? ' mid' : ''),
        ' rowspan="' + R.filter(x => x.g === r.g).length + '"'
      );
    if (r.span) {
      if (r.n) out += td(r.n, '', ' rowspan="' + nT + '"');
    } else out += td(r.n);
    out += td(r.t) + (cost ? td(r.c, 'right') : td(r.a)) + '</tr>';
  });
  // 소비자용도 O/X 줄은 원본에 있는 티오이십일 양식에만 (FR-70)
  if (!cost && (fk === 'toc' || (fk === 'to' && followsOriginal(env.ctx))))
    out += '<tr><td colspan="2">소비자용도 유무(O/X)(필수)</td><td>-</td><td>' + esc(st.cu || '') + '</td></tr>';
  return out + '</tbody></table>';
}
function buyerBox(ctx, st, fk) {
  const kc = fk[0] === 'k',
    pn = kc ? '규약당사자' : '협약당사자',
    b = st.b,
    original = followsOriginal(ctx),
    party = fk.length === 3 && st.party === 'PARTY';
  // <참조권 구매자>는 양식 4종 모두 아래 (12-28). 문서 버전 4까지의 티오이십일 변경등록만 위
  // 빈칸 n개. &nbsp; 는 신청서 글꼴에 없는 글자라 파이어폭스에서 네모로 찍힘 (12-24)
  const blank = n => '<span style="white-space:pre">' + ' '.repeat(n) + '</span>';
  const tag = '<b>&lt;참조권 구매자&gt;</b>',
    nm = party ? pn : pn + '가<br>아닌 공동제출의무자';
  const who = fk === 'toc' && !usesAutoNotes(ctx) ? tag + '<br>' + (party ? blank(2) : '') + nm : nm + '<br>' + tag;
  const no = esc(b.no || '');
  const L =
    fk === 'to' && !original
      ? ['업 체명 : ' + esc(b.co), '주' + blank(3) + '소 : ' + esc(b.addr)]
      : [
          '업체명 : ' + esc(b.co),
          fk === 'kc'
            ? '선임번호(해당 시) : ' + no
            : fk === 'kcc'
              ? '<small>(선임번호 기재: ' + (no || blank(6)) + ')</small>'
              : '선임번호: ' + no,
          '주 소 : ' + esc(b.addr)
        ];
  L.push('대표이사: ' + esc(b.ceo) + '<span class="seal">(인)</span>');
  return '<table class="fbuyer"><tr><td class="w">' + who + '</td><td>' + L.join('<br>') + '</td></tr></table>';
}
// 문단 모양: 번호가 있으면 내어쓰기, '가.'는 한 단계 더, 번호가 없으면 첫 줄 들여쓰기
const pCls = t => (/^\d+\.\s|^[①-⑳]/.test(t) ? 'n1' : /^[가-하]\.\s/.test(t) ? 'n2' : /^[*※]/.test(t) ? 'n3' : 'n0');
const marked = (hl, src) => (hl && src === 'p' ? ' hl-p' : '');
/** 화산협 톤수 상향: 참조권 비용을 어떻게 뺐는지 보여 주는 줄 */
function upgradeNote(m, o) {
  const p = pricesOf(m),
    a = p['T' + o.band],
    b = p['T' + o.from];
  let out = '<p class="s">* 톤수상향에 따른 참조권 비용</p>';
  if (a && b && a.price_amt != null && b.price_amt != null && a.currency_cd === b.currency_cd)
    out +=
      '<p class="s">(' +
      pm(a.price_amt - b.price_amt, a.currency_cd) +
      ' = ' +
      pm(a.price_amt, a.currency_cd) +
      '(' +
      TON_LONG[o.band] +
      ') – ' +
      pm(b.price_amt, b.currency_cd) +
      '(' +
      TON_LONG[o.from] +
      '))</p>';
  return out + '<div class="sp"></div>';
}
/** 판매 범위 각주. own: 물질마다 적은 것만 표 바로 아래에 (문서 버전 6부터) */
const footNote = (foot, hl, own) =>
  foot.v && (!own || foot.src === 'p')
    ? '<p class="s' +
      (own ? ' foot2' : '') +
      marked(hl, foot.src) +
      '">' +
      String(foot.v).replace(/\r\n?/g, '\n').split('\n').map(esc).join('<br>') +
      '</p>'
    : '';
/** α 상자의 문구. 문서 버전 5까지는 양식이나 화산협 구분으로 골랐다 */
function alphaTexts(ctx, m, order, kind) {
  const texts = ctx.ALPHA || {};
  if (usesCommonAlpha(ctx)) return commonAlphaLines(texts, m, pricesOf(m), order);
  if (splitsUses(ctx)) return ownAlphaLines(texts, m, pricesOf(m), order);
  const original = texts[kind] || [];
  return ctx.v >= ALPHA_PRICE_VERSION ? alphaLines(original, pricesOf(m), order, !!m.simple, true) : original;
}
function alphaBox(ctx, m, order, alpha, hl) {
  const lines = alphaTexts(ctx, m, order, alpha.v);
  if (!lines.length) return '';
  return (
    '<table class="abox' +
    marked(hl, alpha.src) +
    '"><tr><td>' +
    lines.map(x => '<div' + (/^\s*\*/.test(x) ? ' class="st"' : '') + '>' + esc(x) + '</div>').join('') +
    '</td></tr></table>'
  );
}
/** 비고 목록. α 상자는 (α)를 적은 비고 바로 아래, 없으면 넣지 않는다. 문서 버전 5까지는 없으면 맨 끝에 넣었다 */
function noteList(ctx, list, box, cls) {
  const own = splitsUses(ctx),
    isMarked = t => (readsAlphaLookalikes(ctx) ? hasAlphaMark(t) : t.includes('(α)')),
    at = list.findIndex(t => isMarked(t) || (!own && followsOriginal(ctx) && t.includes('별도의 비용이 발생')));
  return (
    list.map((t, i) => '<p class="' + pCls(t) + cls + '">' + esc(t) + '</p>' + (i === at ? box : '')).join('') +
    (at < 0 && !own ? box : '')
  );
}
/** 상품 화면 미리보기에서만: 표시하지 않기로 한 항목 안내 */
function hiddenNote(r) {
  const names = [r.foot.src === 'h' && '판매 범위 각주', r.notes.src === 'h' && '비고 항목'].filter(Boolean);
  return names.length ? '<p class="hl-h">표시 안 함: ' + names.join(', ') + '</p>' : '';
}
/** 환경공단 안내를 넣는지: 고른 톤수에 정부생산자료 가격이 있을 때. 용도 추가는 시험자료를 사지 않아 뺀다. 문서 버전 5는 티오이십일 후발등록에만 */
const needsNotice = (ctx, m, o, fk) =>
  usesAutoNotes(ctx) &&
  (splitsUses(ctx) ? o.reg !== 'ADD' : fk === 'to') &&
  hasGovernmentPrice(m, o.band) &&
  governmentNote(ctx, m).length > 0;
/** 비고 목록에 환경공단 안내 넣기 */
function noticeList(ctx, m, o, fk, notes) {
  if (!usesAutoNotes(ctx)) return fk.length === 2 && m.keco && notes ? withKeco(notes) : notes || [];
  return needsNotice(ctx, m, o, fk) ? withGovernmentNote(notes || [], governmentNote(ctx, m)) : notes || [];
}
/** 어떤 α 상자를 넣는지. 예전 문서는 상품이나 양식에서 고른 것 */
function alphaChoice(ctx, m, o, chosen) {
  if (!usesAutoNotes(ctx)) return chosen;
  return { v: lacksExposure(ctx, m, o) ? '' : alphaKind(m.kcia), src: 'c' };
}
function noteBlock(env, m, st, fk, hl) {
  const { ctx } = env,
    r = env.resolveApp(m, fk),
    o = orderOfSt(st),
    own = splitsUses(ctx);
  return (
    '<div class="anotes' +
    (needsNotice(ctx, m, o, fk) ? ' tight' : '') + // 비고가 길어져도 α 상자까지 한 쪽에
    '">' +
    (own ? footNote(r.foot, hl, true) : '') +
    (fk === 'kcc' && o.reg === 'UP' ? upgradeNote(m, o) : '') +
    (own ? '' : footNote(r.foot, hl)) +
    noteList(
      ctx,
      noticeList(ctx, m, o, fk, r.notes.v),
      alphaBox(ctx, m, o, alphaChoice(ctx, m, o, r.alpha), hl),
      marked(hl, r.notes.src)
    ) +
    (hl ? hiddenNote(r) : '') +
    '</div>'
  );
}
// vo: 양식관리 편집 미리보기 전용 { blk: 문단마다 data-blk="묶음:번호", auto: 프로그램이 만드는 부분을 점선으로, fk: 양식을 직접 고름 } — 발급 문서·PDF에는 쓰지 않는다
export function fullApp(env, m, st, no, hl, vo) {
  const { ctx } = env;
  vo = vo || {};
  st = { reg: 'NEW', from: null, uses: 1, party: 'NONPARTY', ...st };
  const fk = vo.fk || formKey(m.kcia, st.reg);
  const F = (ctx.APPFORMS || {})[fk] || { head: [], b1: [], b3: [] };
  const original = followsOriginal(ctx),
    nm = m.en || m.name,
    v = {
      업체명: st.b.co,
      주소: st.b.addr,
      계약일: String(st.b.date).replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일')
    };
  const mat = (max, px, bold) => '[' + (original ? nm : nobr(fitW(nm, max, px, bold))) + ', CAS No. ' + m.cas + ']';
  // CAS 번호를 한 줄에 둔다. 보이지 않는 글자를 넣으면 PDF에서 번호로 찾을 수 없으므로 모양으로만 막는다
  const casText = 'CAS No. ' + esc(m.cas);
  const keepCas = html =>
    original ? html.replaceAll(casText, 'CAS No. <span class="cas">' + esc(m.cas) + '</span>') : html;
  const sec = (list, key) =>
    (list || [])
      .filter(x => vo.blk || String(x[1]).trim())
      .map(x => {
        const i = list.indexOf(x),
          ttl = x[0] === 't',
          t = keepCas(fill(x[1], { ...v, 물질: ttl ? mat(330, 21, true) : mat(300, 17) })),
          a = vo.blk ? ' data-blk="' + key + ':' + i + '"' : '';
        return ttl
          ? '<h2 class="ftitle"' + a + '><span>' + t + '</span></h2>'
          : x[0] === 'h'
            ? '<h3' + (/^</.test(x[1]) ? ' class="center"' : '') + a + '>' + t + '</h3>'
            : x[0] === 'c'
              ? '<p class="center day"' + a + '>' + t + '</p>'
              : '<p class="' + pCls(x[1]) + '"' + a + '>' + t + '</p>';
      })
      .join('');
  const auto = (html, label) =>
    vo.auto ? '<div class="auto-gen"><span class="auto-lbl">' + label + '</span>' + html + '</div>' : html;
  const wm = (ctx.WMIMG || {})[WM_KEYS[fk]];
  const foot1 =
    fk === 'kcc' && st.reg === 'UP'
      ? '<p class="s one">*' +
        TON_SHORT[st.from] +
        ' 등록 완료 이후 톤수 범위 상향에 따른 변경등록에 해당하며 중복 항목은(협의체 운영비용, 참조권 행정비용)은 구매 해당사항 없음.</p>'
      : '';
  return (
    '<div class="a4doc v2 f-' +
    (fk === 'to' && original ? 'to4' : fk) +
    '" data-frame="' +
    (fk === 'to' && !original ? 'thin' : 'double') +
    '" data-no="' +
    esc(no || '') +
    '"' +
    (wm ? ' style="background-image:url(' + wm + ')"' : '') +
    '>' +
    (no ? '<div class="a4no">문서번호 ' + esc(no) + '</div>' : '') +
    sec(F.head, 'head') +
    auto(
      '<div class="keep"><h3 class="center">&lt; 구매 동의사항 &gt;</h3>' +
        formTable(env, m, st, fk, false) +
        foot1 +
        buyerBox(ctx, st, fk) +
        '</div>',
      '자동 생성 · 구매 동의사항·구매자 정보 (상품 가격·회원 정보)'
    ) +
    '<div class="pbreak"></div>' +
    sec(F.b1, 'b1') +
    '<div class="pbreak"></div>' +
    auto(
      '<div class="keep"><h3>[별지 2] 참조권 구매항목별 비용</h3><p class="unit">(단위 : 원, 부가세 별도)</p>' +
        formTable(env, m, st, fk, true) +
        '</div>' +
        noteBlock(env, m, st, fk, hl),
      '자동 생성 · [별지 2] 비용 표(상품 가격) + 각주·비고·α(아래 [별지 2] 공통 문구 또는 개별 상품 등록 ④)'
    ) +
    '<div class="pbreak"></div>' +
    sec(F.b3, 'b3') +
    '</div>'
  );
}
/** 신청서 화면이 [별지 2] 표시를 비교할 때 쓰는 비용 줄 (FR-24) */
export const costRows = (env, m, st) => formRows(env, m, st, formKey(m.kcia, st.reg), true);
