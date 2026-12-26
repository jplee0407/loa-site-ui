// 견적서·신청서의 본문 그리기 (FR-83~87). 발급 문서의 snapshot 에는 문서 버전 v: 2 를 함께 저장한다
// 신청서는 현업 원본(화산협·티오이십일, 후발·변경 4종)의 표·문구 구조를 따른다 — 임의로 바꾸지 않는다
import { BANDS, SIZE_NM } from './format';
import { esc, num, fitW, nobr, fill } from './docText';
import { quoteHead, quoteFoot } from './quoteFrame';
import { calcOrder, bandText, regFullNm, regNm, cuText, expItem, riskDue, ORDER_GROUPS } from './order';

export const TON_LONG = ['1톤 이상-10톤 미만', '10톤 이상-100톤 미만', '100톤 이상-1,000톤 미만', '1,000톤 이상'];
const TON_SHORT = ['1-10톤', '10-100톤', '100-1,000톤', '1,000톤 이상'];
const SYM = { EUR: '€ ', USD: '$ ' };
/** 신청서 양식 열쇠: kc 화산협 / to 티오이십일, 변경등록은 c 를 붙임 */
export const formKey = (kcia, reg) => (kcia ? 'kc' : 'to') + (reg === 'UP' || reg === 'ADD' ? 'c' : '');
export const FORM_CDS = { kc: 'KCIA', to: 'TO21', kcc: 'KCIA_CHG', toc: 'TO21_CHG' };
/** 양식 열쇠 → 워터마크 그림 이름 (imageFiles) */
export const WM_KEYS = { kc: 'kcia', to: 'to21', kcc: 'kcia_chg', toc: 'to21_chg' };

/** 문서용 상품(mockProduct)의 가격 → 금액 계산용 */
export function pricesOf(m) {
  const o = {};
  Object.keys(m.price || {}).forEach(k => {
    o[k.toUpperCase()] = { price_amt: m.price[k][0], currency_cd: m.price[k][1] };
  });
  return o;
}
export const orderProduct = m => ({ max_band: m.max, carc_yn: m.carc ? 'Y' : 'N', simple_yn: m.simple ? 'Y' : 'N' });
/** α 안내 상자 종류 (tb_app_alpha) */
export const ALPHA_OPTS = [
  ['nc', '화산협 · 비발암만'],
  ['ncc', '화산협 · 비발암+발암'],
  ['to', '티오이십일 · 비발암+발암'],
  ['toc', '티오이십일 · 변경등록']
];
// 시험자료를 한국환경공단에서 직접 구매하는 물질의 비고 (화산협·티오이십일 후발등록, 문구는 티오이십일 원본의 3번 항목과 단서, FR-67)
const KECO_NOTE = [
  '‘시험자료 참조권’ 비용은 구매자가 한국환경공단에 업체 단위로 직접 구매해야 하는 금액이며, 구매자는 한국환경공단으로부터 시험자료를 구매한 후 그 결과를 판매자에게 통보해야 한다.',
  '* 단, 한국환경공단에 업체 단위로 직접 구매해야 하는 시험자료 중 ‘100톤 이상-1,000톤 미만’ 및 ‘1,000톤 이상’ 구매비용은 예상비용(부가세 및 수수료 별도)으로 구매 시 변동될 수 있음'
];
/** 비고 목록의 3번 자리에 환경공단 안내를 넣고 뒤 번호를 하나씩 민다. 이미 적혀 있으면 그대로 */
export function withKeco(notes) {
  if (notes.some(t => t.includes('한국환경공단'))) return notes;
  const no = t => +(/^(\d+)\./.exec(t) || [])[1] || 0;
  let at = notes.findIndex(t => no(t) >= 3);
  if (at < 0) at = notes.length;
  const n = Math.min(3, Math.max(0, ...notes.map(no)) + 1);
  return [
    ...notes.slice(0, at),
    n + '. ' + KECO_NOTE[0],
    KECO_NOTE[1],
    ...notes.slice(at).map(t => (no(t) ? t.replace(/^\d+/, d => String(+d + 1)) : t))
  ];
}
/** 기업 구분과 등록 구분에 맞는 정부수입인지 금액 */
export function stampFeeOf(q, size, reg) {
  const k = size === SIZE_NM.LARGE ? 'l' : size === SIZE_NM.SMALL ? 's' : 'm';
  return +(reg === 'NEW' ? q['st' + k] : q['stc' + k]) || 0;
}
/** 문서 자료(QSET·ME·FX·상품)로 신청 1건의 금액 계산. 신청서 금액은 수입인지 없이 */
export function calcDoc(ctx, m, order) {
  return calcOrder({
    product: orderProduct(m),
    prices: pricesOf(m),
    order,
    fx: ctx.FX || {},
    stampFee: stampFeeOf(ctx.QSET || {}, (ctx.ME || {}).size, order.reg),
    sizeNm: (ctx.ME || {}).size || ''
  });
}
/** 신청서(st)·카트의 값 → 계산용 신청 조건. 수입인지는 신청서 금액에 넣지 않음 (FR-87) */
export const orderOfSt = st => ({
  reg: st.reg || 'NEW',
  from: st.from ?? null,
  band: st.band,
  uses: st.uses || 1,
  cu: st.cu === 'O',
  opt: { ...st.opt, stamp: false }
});

export function createV2(ctx, h) {
  const { resolveApp, itemName } = h;
  const mOf = id => ctx.products.find(p => p.id === +id);

  // ───────── 견적서 ─────────
  const won = v => (v == null ? '-' : '<span class="nw">' + num(v) + '</span>');
  // [비고]: 관리자 문구 안의 {{ }} 는 등록한 금액으로 바꿈
  function slot(t, mats) {
    const one = k => {
      const vs = [...new Set(mats.map(m => ((m.price || {})[k] || [])[0]))];
      return vs.length === 1 && vs[0] != null ? num(vs[0]) : mats.length > 1 ? '물질별 금액 ' : '- ';
    };
    return t.replace(/\{\{\s*(.+?)\s*\}\}/g, (a, k) => {
      const c = k.replace(/\s/g, '');
      return c === '별지26호단가' ? one('f26') : c === '소비자용도추가금액' ? one('cu') : a;
    });
  }
  const linesOf = (t, mats) =>
    String(t || '')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => '<p class="nl">' + esc(slot(l, mats)) + '</p>')
      .join('');
  const memoOf = (m, chg) => (chg && !m.memo_same ? m.memo_chg : m.memo);
  function notes(items, foreign) {
    const q = ctx.QSET,
      isC = i => i.reg !== 'NEW';
    const kinds = [false, true].filter(c => items.some(i => isC(i) === c)),
      mix = kinds.length > 1;
    let out = '';
    kinds.forEach(c => {
      const mats = [...new Set(items.filter(i => isC(i) === c).map(i => mOf(i.mid)))];
      out +=
        (mix ? '<p class="nt">[' + (c ? '변경등록' : '후발등록') + ']</p>' : '') +
        linesOf(c ? q.notes_chg : q.notes, mats);
    });
    const seen = new Set();
    items.forEach(i => {
      const m = mOf(i.mid),
        key = m.id + (isC(i) ? 'c' : 'n');
      if (seen.has(key)) return;
      seen.add(key);
      const body = linesOf(memoOf(m, isC(i)), [m]);
      if (!body) return;
      const both = items.some(x => x.mid === i.mid && isC(x) !== isC(i)); // 같은 물질의 후발·변경이 함께 있으면 구분을 붙임
      if (items.length > 1)
        out +=
          '<p class="nt">' +
          esc(fitW(m.en || m.name, 440, 12, true)) +
          ' (CAS No. ' +
          esc(m.cas) +
          ')' +
          (both ? ' · ' + regNm(i.reg) : '') +
          '</p>';
      out += body;
    });
    const f = ctx.FX || {};
    return (
      '<div class="qnotes"><h4>[비고]</h4>' +
      out +
      (foreign
        ? '<p class="nl fxnote">※ 적용 환율(' +
          esc(f.src || '한국수출입은행') +
          '): USD ' +
          num(f.USD) +
          '원, EUR ' +
          num(f.EUR) +
          '원</p>'
        : '') +
      '</div>'
    );
  }
  const cond = (o, size) =>
    (o.reg === 'ADD' ? '추가할 ' : '') +
    '용도 ' +
    (o.uses || 1) +
    '개 · 소비자 용도 ' +
    cuText(o.cu) +
    (size ? ' · ' + esc(size) : '');
  function quoteOne(it, no) {
    const m = mOf(it.mid);
    const rows = [1, 2, 3]
      .map(
        g =>
          '<tr class="grp"><td colspan="4">' +
          g +
          '. ' +
          ORDER_GROUPS[g] +
          '</td></tr>' +
          it.lines
            .filter(l => l.grp === g)
            .map(
              l =>
                '<tr><td class="ind">' +
                esc(l.name) +
                '</td><td class="right">' +
                won(l.unit) +
                '</td><td class="center">' +
                (l.krw == null ? '-' : l.cnt) +
                '</td><td class="right b">' +
                won(l.krw) +
                '</td></tr>'
            )
            .join('')
      )
      .join('');
    return (
      '<div class="doc qdoc qn q1 v2">' +
      quoteHead(ctx, no, it.krw, m.qm) +
      '<table class="cbox"><tr><th>대상 물질</th><td><b>' +
      esc(fitW(m.en || m.name, 430, 12, true)) +
      '</b> (CAS No. ' +
      esc(m.cas) +
      ')</td></tr><tr><th>등록 구분</th><td><b>' +
      regFullNm(it.reg) +
      '</b> · ' +
      bandText(it) +
      '</td></tr><tr><th>등록 조건</th><td>' +
      cond(it, ctx.ME.size) +
      '</td></tr></table>' +
      '<table class="qtab q1tab"><colgroup><col style="width:52%"><col style="width:18%"><col style="width:9%"><col style="width:21%"></colgroup><thead><tr><th>구분</th><th>단가(원)</th><th>건수</th><th>금액(원)</th></tr></thead><tbody>' +
      rows +
      '</tbody><tfoot><tr><th colspan="3">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right">' +
      num(it.krw) +
      '</th></tr></tfoot></table>' +
      notes([it], it.foreign) +
      quoteFoot(ctx, no) +
      '</div>'
    );
  }
  function quoteMulti(items, no) {
    const S = items.slice().sort((a, b) => Number(a.reg !== 'NEW') - Number(b.reg !== 'NEW')); // 후발등록 먼저 (FR-85)
    const tot = S.reduce((a, i) => a + i.krw, 0);
    const w = [11.5, 15.5, 9.5, 8.3, 8.3, 8, 6.7, 8.2, 8, 6.5, 9.5];
    const body = S.map(it => {
      const m = mOf(it.mid),
        c = it.reg !== 'NEW';
      return (
        '<tr><td><b>' +
        esc(fitW(m.en || m.name, 76, 10, true)) +
        '</b><br><span class="nw">' +
        esc(m.cas) +
        '</span></td><td class="center"><b class="' +
        (c ? 'rc' : 'rn') +
        '">' +
        regNm(it.reg) +
        '</b><br><span class="nw ls">' +
        (it.reg === 'UP' ? BANDS[it.from].replace('톤', '') + '→' : '') +
        BANDS[it.band] +
        '</span><br>' +
        (it.reg === 'ADD' ? '용도 추가 ' : '용도 ') +
        it.uses +
        ' · 소비자 ' +
        cuText(it.cu) +
        '</td>' +
        it.lines.map(l => '<td class="right">' + won(l.krw) + '</td>').join('') +
        '<td class="right b">' +
        num(it.krw) +
        '</td></tr>'
      );
    }).join('');
    return (
      '<div class="doc qdoc qn q2 v2">' +
      quoteHead(ctx, no, tot, mOf(S[0].mid).qm, true) +
      '<table class="qtab q2tab m12"><colgroup>' +
      w.map(x => '<col style="width:' + x + '%">').join('') +
      '</colgroup><thead><tr><th rowspan="2">물질명<br>CAS No.</th><th rowspan="2">등록 구분<br>톤수·용도</th><th colspan="4">1. 참조권 비용</th><th>2. 행정<br>수수료</th><th colspan="3">3. 컨설팅 비용</th><th rowspan="2">금액</th></tr><tr><th>협의체<br>참조권</th><th>판매<br>행정비용</th><th>유해성<br>파트</th><th>별도<br>시험</th><th>수입인지</th><th>노출평가</th><th>서류<br>작성</th><th>별지<br>26호</th></tr></thead><tbody>' +
      body +
      '</tbody><tfoot><tr><th colspan="9">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th colspan="2" class="right">₩ ' +
      num(tot) +
      '</th></tr></tfoot></table><p class="qsm">\'-\'는 선택하지 않았거나 해당하지 않는 항목입니다. 노출평가·별지 26호는 용도 수를 곱한 금액입니다.</p>' +
      notes(
        S,
        S.some(i => i.foreign)
      ) +
      quoteFoot(ctx, no) +
      '</div>'
    );
  }
  function quoteDoc(items, no, kind) {
    const L = items.map(it => (it.lines ? it : { ...it, ...calcDoc(ctx, mOf(it.mid), it) }));
    return L.length === 1 && kind !== '통합' ? quoteOne(L[0], no) : quoteMulti(L, no);
  }

  // ───────── 참조권 구매신청서 ─────────
  const pm = (v, cur) => (v == null ? '-' : (SYM[cur] || '') + num(v)); // 외화는 원본처럼 외화 그대로
  const td = (html, cls, attr) => '<td' + (cls ? ' class="' + cls + '"' : '') + (attr || '') + '>' + html + '</td>';
  /** 표의 줄 목록. k 항목, g 0 협의체 참조권 / 1 컨설팅 수수료, n 이름, t 톤수구간, a 구매동의, c 비용. span: 이름 칸을 합칠 줄 수 */
  function formRows(m, st, fk, cost) {
    const p = pricesOf(m),
      o = orderOfSt(st),
      op = orderProduct(m),
      amt = cd => (p[cd] ? pm(p[cd].price_amt, p[cd].currency_cd) : '-');
    const kc = fk[0] === 'k',
      chg = fk.length === 3,
      up = o.reg === 'UP',
      O = (b, none = '-') => (b ? 'O' : none);
    const risk = riskDue(op, o) && (o.opt || {}).risk !== false,
      exp = !!(o.opt || {}).exp && !!expItem(op, o),
      doc = !!(o.opt || {}).doc;
    const star = up && kc ? '<sup>*</sup>' : '';
    const R = [];
    R.push({ k: 'op', g: 0, n: '협의체 운영비용(필수)', t: '-', a: chg ? '-' + star : 'O', c: chg ? '-' : amt('OP') });
    if (!chg)
      TON_LONG.forEach((t, i) =>
        R.push({
          k: 't' + i,
          g: 0,
          n: i === 0 ? '시험자료 참조권<br>(등록 톤수구간 선택 1)' : null,
          span: true,
          t,
          a: O(st.band === i, kc ? '-' : ''),
          c: i <= m.max ? amt('T' + i) : '-'
        })
      );
    else {
      const a = p['T' + o.band],
        b = p['T' + o.from];
      let c = '-';
      if (up && a && b && a.price_amt != null && b.price_amt != null)
        c =
          a.currency_cd === b.currency_cd
            ? pm(Number(a.price_amt) - Number(b.price_amt), a.currency_cd)
            : num(calcDoc(ctx, m, o).lines[0].krw || 0);
      R.push({
        k: 't',
        g: 0,
        n: '시험자료 참조권' + (cost ? star : ''),
        tall: true,
        t: up
          ? '<span class="nw">' +
            TON_LONG[o.from] +
            '</span><br><span class="nw">→' +
            (kc ? '<b class="ul">' + TON_LONG[o.band] + (cost ? star : '') + '</b>' : ' ' + TON_LONG[o.band]) +
            '</span>'
          : '<span class="nw">' + TON_LONG[o.band] + '</span>',
        a: O(up),
        c
      });
    }
    R.push({
      k: 'risk',
      g: 0,
      n: kc
        ? chg && cost
          ? '위해성에 관한 자료(선택)'
          : '위해성에 관한 자료<br>- 유해성 파트(공통)'
        : chg
          ? '위해성에 관한 자료<br>' +
            (cost ? '(필수)' : m.simple ? '(소비자용도 있을 경우,<br>10톤이상 필수)' : '(10톤이상 필수)')
          : cost
            ? '위해성에 관한 자료(선택)'
            : '위해성에 관한 자료<br>(10톤 이상 필수)',
      t: kc ? (chg && cost ? '-' : '10톤 이상') : chg && cost && up ? '톤수 상향' : '-',
      a: O(risk),
      c: chg ? (risk ? amt('RISK') : '-') : kc ? amt('RISK') : 'α'
    });
    R.push({
      k: 'adm',
      g: 1,
      n: '컨설팅 기관의 참조권<br>행정비용(필수)',
      t: '-',
      a: chg ? '-' + star : 'O',
      c: chg ? '-' : amt('ADM')
    });
    R.push({
      k: 'doc',
      g: 1,
      n: '개별등록서류 작성' + (cost ? '<br>대행(선택)' : ' 대행(선택)'),
      t: '-',
      a: O(doc),
      c: amt(chg ? 'REDOC' : 'DOC')
    });
    if (kc)
      R.push({
        k: 'exp',
        g: 1,
        n: '위해성에 관한 자료<br>- ' + (cost ? '노출 시나리오' : '노출시나리오') + ' 작성(선택)',
        t: '10톤 이상',
        a: O(exp),
        c: 'α'
      });
    return R.filter(r => !(resolveApp(m, fk).hide || []).includes(r.k));
  }
  function formTable(m, st, fk, cost) {
    const R = formRows(m, st, fk, cost),
      nT = R.filter(r => r.span).length;
    const w = cost ? [10, 38, 35, 17] : [10, 43, 34, 13];
    let out =
      '<table class="ftab"><colgroup>' +
      w.map(x => '<col style="width:' + x + '%">').join('') +
      '</colgroup><thead><tr><th colspan="2">구매항목</th><th>등록 톤수구간</th><th>' +
      (cost ? '비용' : '구매동의') +
      '</th></tr></thead><tbody>';
    let firstT = true;
    R.forEach((r, i) => {
      out += '<tr' + (r.tall ? ' class="tall"' : '') + '>';
      if (i === 0 || R[i - 1].g !== r.g)
        out += td(
          r.g ? '컨설팅<br>수수료' : '협의체<br>참조권',
          'g' + (fk === 'kcc' ? ' mid' : ''),
          ' rowspan="' + R.filter(x => x.g === r.g).length + '"'
        );
      if (r.span) {
        if (firstT) out += td('시험자료 참조권<br>(등록 톤수구간 선택 1)', '', ' rowspan="' + nT + '"');
        firstT = false;
      } else out += td(r.n);
      out += td(r.t) + (cost ? td(r.c, 'right') : td(r.a)) + '</tr>';
    });
    // 소비자용도 O/X 줄은 원본에 있는 티오이십일 변경등록 양식에만 (FR-70)
    if (!cost && fk === 'toc')
      out += '<tr><td colspan="2">소비자용도 유무(O/X)(필수)</td><td>-</td><td>' + esc(st.cu || '') + '</td></tr>';
    return out + '</tbody></table>';
  }
  function buyerBox(st, fk) {
    const kc = fk[0] === 'k',
      pn = kc ? '규약당사자' : '협약당사자',
      b = st.b,
      party = fk.length === 3 && st.party === 'PARTY';
    // 원본 순서: 티오이십일 변경등록만 <참조권 구매자>가 위, 나머지는 아래 (12-23)
    // 빈칸 n개. &nbsp; 는 신청서 글꼴에 없는 글자라 파이어폭스에서 네모로 찍힘 (12-24)
    const blank = n => '<span style="white-space:pre">' + ' '.repeat(n) + '</span>';
    const tag = '<b>&lt;참조권 구매자&gt;</b>',
      nm = party ? pn : pn + '가<br>아닌 공동제출의무자';
    const who = fk === 'toc' ? tag + '<br>' + (party ? blank(2) : '') + nm : nm + '<br>' + tag;
    const no = esc(b.no || '');
    const L =
      fk === 'to'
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
  function noteBlock(m, st, fk, hl) {
    const r = resolveApp(m, fk),
      mark = src => (hl && src === 'p' ? ' hl-p' : '');
    const o = orderOfSt(st);
    let out = '';
    if (fk === 'kcc' && o.reg === 'UP') {
      const p = pricesOf(m),
        a = p['T' + o.band],
        b = p['T' + o.from];
      out += '<p class="s">* 톤수상향에 따른 참조권 비용</p>';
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
      out += '<div class="sp"></div>';
    }
    if (r.foot.v)
      out +=
        '<p class="s' +
        mark(r.foot.src) +
        '">' +
        String(r.foot.v).replace(/\r\n?/g, '\n').split('\n').map(esc).join('<br>') +
        '</p>';
    const A = (ctx.ALPHA || {})[r.alpha.v] || [],
      box = A.length
        ? '<table class="abox' +
          mark(r.alpha.src) +
          '"><tr><td>' +
          A.map(x => '<div' + (/^\s*\*/.test(x) ? ' class="st"' : '') + '>' + esc(x) + '</div>').join('') +
          '</td></tr></table>'
        : '';
    const N = fk.length === 2 && m.keco && r.notes.v ? withKeco(r.notes.v) : r.notes.v || [],
      at = N.findIndex(t => t.includes('(α)')); // α 상자는 (α)를 설명하는 비고 바로 아래, 없으면 맨 끝
    N.forEach((t, i) => {
      out += '<p class="' + pCls(t) + mark(r.notes.src) + '">' + esc(t) + '</p>' + (i === at ? box : '');
    });
    if (at < 0) out += box;
    if (hl) {
      const H = [];
      if (r.foot.src === 'h') H.push('판매 범위 각주');
      if (r.notes.src === 'h') H.push('비고 항목');
      if (r.alpha.src === 'h') H.push('α 안내 박스');
      r.hide.forEach(k => H.push("표의 '" + esc(itemName(k)) + "' 줄"));
      if (H.length) out += '<p class="hl-h">표시 안 함: ' + H.join(', ') + '</p>';
    }
    return out;
  }
  // vo: 양식관리 편집 미리보기 전용 { blk: 문단마다 data-blk="묶음:번호", auto: 프로그램이 만드는 부분을 점선으로, fk: 양식을 직접 고름 } — 발급 문서·PDF에는 쓰지 않는다
  function fullApp(m, st, no, hl, vo) {
    vo = vo || {};
    st = { reg: 'NEW', from: null, uses: 1, party: 'NONPARTY', ...st };
    const fk = vo.fk || formKey(m.kcia, st.reg);
    const F = (ctx.APPFORMS || {})[fk] || { head: [], b1: [], b3: [] };
    const nm = m.en || m.name,
      v = {
        업체명: st.b.co,
        주소: st.b.addr,
        계약일: String(st.b.date).replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일')
      };
    const mat = (max, px, bold) => '[' + nobr(fitW(nm, max, px, bold)) + ', CAS No. ' + m.cas + ']';
    const sec = (list, key) =>
      (list || [])
        .filter(x => vo.blk || String(x[1]).trim())
        .map(x => {
          const i = list.indexOf(x),
            ttl = x[0] === 't',
            t = fill(x[1], { ...v, 물질: ttl ? mat(330, 21, true) : mat(300, 17) }),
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
      fk +
      '" data-frame="' +
      (fk === 'to' ? 'thin' : 'double') +
      '" data-no="' +
      esc(no || '') +
      '"' +
      (wm ? ' style="background-image:url(' + wm + ')"' : '') +
      '>' +
      (no ? '<div class="a4no">문서번호 ' + esc(no) + '</div>' : '') +
      sec(F.head, 'head') +
      auto(
        '<div class="keep"><h3 class="center">&lt; 구매 동의사항 &gt;</h3>' +
          formTable(m, st, fk, false) +
          foot1 +
          buyerBox(st, fk) +
          '</div>',
        '자동 생성 · 구매 동의사항·구매자 정보 (상품 가격·회원 정보)'
      ) +
      '<div class="pbreak"></div>' +
      sec(F.b1, 'b1') +
      '<div class="pbreak"></div>' +
      auto(
        '<div class="keep"><h3>[별지 2] 참조권 구매항목별 비용</h3><p class="unit">(단위 : 원, 부가세 별도)</p>' +
          formTable(m, st, fk, true) +
          '</div><div class="anotes">' +
          noteBlock(m, st, fk, hl) +
          '</div>',
        '자동 생성 · [별지 2] 비용 표(상품 가격) + 각주·비고·α(아래 [별지 2] 공통 문구 또는 개별 상품등록 ④)'
      ) +
      '<div class="pbreak"></div>' +
      sec(F.b3, 'b3') +
      '</div>'
    );
  }
  /** 신청서 화면이 [별지 2] 표시를 비교할 때 쓰는 비용 줄 (FR-24) */
  const costRows = (m, st) => formRows(m, st, formKey(m.kcia, st.reg), true);
  return { quoteDoc, fullApp, costRows, calc: (m, o) => calcDoc(ctx, m, o) };
}
