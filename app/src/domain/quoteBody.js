// 견적서 본문 (FR-83~87). 위·아래는 quoteFrame.js, 쪽 나누기는 quotePaginate.js
import { BANDS } from './format';
import { esc, num, fitW } from './docText';
import { noteLines } from './noteSimilar';
import { joinGroups, noteLine } from './noteLine';
import { quoteHead, quoteFoot } from './quoteFrame';
import {
  bandText,
  regFullNm,
  regNm,
  cuText,
  consumerUses,
  useKindText,
  hazardText,
  simpleText,
  ORDER_GROUPS
} from './order';
import {
  alignsNotes,
  calcDoc,
  productOf,
  usesAutoNotes,
  writesNoteOnce,
  hasGovernmentPrice,
  governmentNote,
  splitsUses,
  showsItemNumbers,
  showsTraits,
  usesCommonAlpha
} from './docShared';

const won = v => (v == null ? '-' : '<span class="nw">' + num(v) + '</span>');
// [비고]: 관리자 문구 안의 {{ }} 는 등록한 금액으로 바꿈
function slot(t, mats) {
  const one = k => {
    const vs = [...new Set(mats.map(m => ((m.price || {})[k] || [])[0]))];
    return vs.length === 1 && vs[0] != null ? num(vs[0]) : mats.length > 1 ? '물질별 금액 ' : '- ';
  };
  return t.replace(/\{\{\s*(.+?)\s*\}\}/g, (a, k) => {
    const c = k.replace(/\s/g, '');
    return c === '별지26호단가' ? one('f26') : /^(전문가\/)?소비자용도추가금액$/.test(c) ? one('cu') : a;
  });
}
const linesOf = (ctx, t, mats) =>
  String(t || '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => noteLine(ctx, slot(l, mats)))
    .join('');
const memoOf = (m, chg) => (chg && !m.memo_same ? m.memo_chg : m.memo);
/** 물질의 비고 방식: INHERIT 공통 비고와 이 물질의 문구(있을 때), CUSTOM 직접 입력한 문구만, HIDE 넣지 않음. 방식을 고르기 전(12-31)의 견적서는 빈 값이고 공통 비고와 물질별 문구를 함께 적는다 */
const modeOf = (m, chg) => (chg ? m.memo_chg_mode : m.memo_mode) || '';
const followsCommon = (ctx, i) => ['', 'INHERIT'].includes(modeOf(productOf(ctx, i.mid), isChange(i)));
const hasOwnNote = (ctx, i) => ['', 'INHERIT', 'CUSTOM'].includes(modeOf(productOf(ctx, i.mid), isChange(i)));
const isChange = i => i.reg !== 'NEW';
const commonText = (ctx, chg) => (chg ? ctx.QSET.notes_chg : ctx.QSET.notes);
const hasSlot = line => line.includes('{{'); // 물질마다 금액이 달라지는 줄은 같은 줄로 보지 않는다
/** 위에 적을 공통 비고의 줄: 공통을 따르는 물질이 있으면 전부, 없으면 두 물질 이상이 직접 적은 공통 비고의 줄만 */
function commonLines(ctx, items, chg) {
  const lines = noteLines(commonText(ctx, chg)),
    kind = items.filter(i => isChange(i) === chg);
  if (kind.some(i => followsCommon(ctx, i))) return lines;
  if (!writesNoteOnce(ctx)) return [];
  const own = [...new Set(kind.filter(i => hasOwnNote(ctx, i)).map(i => productOf(ctx, i.mid)))].map(m =>
    noteLines(memoOf(m, chg))
  );
  return lines.filter(l => !hasSlot(l) && own.filter(o => o.includes(l)).length > 1);
}
/** 물질별 비고에서 위에 이미 적은 줄을 뺀다 */
function ownText(ctx, items, i) {
  const text = memoOf(productOf(ctx, i.mid), isChange(i));
  if (!writesNoteOnce(ctx)) return text;
  const written = commonLines(ctx, items, isChange(i));
  return noteLines(text)
    .filter(l => hasSlot(l) || !written.includes(l))
    .join('\n');
}
/** 공통 비고: 견적서에 후발등록과 변경등록이 섞이면 구분 제목을 붙인다. 공통 비고를 쓰는 쪽이 하나뿐이어도 어느 쪽의 문구인지 알 수 있게 */
function commonNotes(ctx, all) {
  const items = all.filter(i => followsCommon(ctx, i)),
    isMixed = all.some(isChange) && !all.every(isChange);
  return [false, true]
    .filter(c => commonLines(ctx, all, c).length || items.some(i => isChange(i) === c))
    .map(c => {
      const mats = [...new Set(items.filter(i => isChange(i) === c).map(i => productOf(ctx, i.mid)))];
      const heading = isMixed
        ? '<p class="nt' + (alignsNotes(ctx) ? ' rt' : '') + '">[' + (c ? '변경등록' : '후발등록') + ']</p>'
        : '';
      return heading + linesOf(ctx, commonLines(ctx, all, c).join('\n'), mats);
    })
    .join('');
}
/** 물질별 비고: 같은 물질의 같은 구분은 한 번만. 물질이 여럿이면 물질 이름을 붙이고, 직접 입력한 문구가 같은 물질은 이름을 모아 한 번만 적는다 */
function productNotes(ctx, items) {
  const seen = new Set(),
    groups = new Map(); // 문구 → { names, body }
  items
    .filter(i => hasOwnNote(ctx, i))
    .forEach(i => {
      const m = productOf(ctx, i.mid),
        key = m.id + (isChange(i) ? 'c' : 'n');
      if (seen.has(key)) return;
      seen.add(key);
      const body = linesOf(ctx, ownText(ctx, items, i), [m]);
      if (!body) return;
      const both = items.some(x => x.mid === i.mid && isChange(x) !== isChange(i)); // 같은 물질의 후발·변경이 함께 있으면 구분을 붙임
      const name =
        esc(fitW(m.en || m.name, 440, 12, true)) + ' (CAS No. ' + esc(m.cas) + ')' + (both ? ' · ' + regNm(i.reg) : '');
      const group = modeOf(m, isChange(i)) ? body : key + body;
      groups.set(group, { body, names: [...(groups.get(group)?.names || []), name] });
    });
  return [...groups.values()]
    .map(({ names, body }) => (items.length > 1 ? '<p class="nt">' + names.join(', ') + '</p>' : '') + body)
    .join('');
}
/** 고른 톤수에 정부생산자료 가격이 있으면 환경공단 안내. 통합 견적서는 어느 물질인지 이름도 적는다. 용도 추가는 시험자료를 사지 않으므로 뺀다 */
function governmentNotes(ctx, items) {
  if (!usesAutoNotes(ctx)) return '';
  const isDue = i => i.reg !== 'ADD' && hasGovernmentPrice(productOf(ctx, i.mid), i.band),
    due = items.filter(i => isDue(i) && governmentNote(ctx, productOf(ctx, i.mid)).length),
    mark = usesCommonAlpha(ctx) ? '' : '※ ';
  if (!due.length) return '';
  // 문구가 같은 물질은 한 번만 적는다
  const groups = new Map();
  for (const m of new Set(due.map(i => productOf(ctx, i.mid)))) {
    const text = governmentNote(ctx, m).join('\n');
    groups.set(text, [...(groups.get(text) || []), m]);
  }
  return [...groups]
    .map(([text, products]) => {
      const names = products
        .map(m => esc(fitW(m.en || m.name, 440, 12, true)) + ' (CAS No. ' + esc(m.cas) + ')')
        .join(', ');
      const heading = items.length > 1 ? '<p class="nt">[한국환경공단 자료] ' + names + '</p>' : '';
      const lines = text.split('\n').map((t, k) => noteLine(ctx, (k ? '' : mark) + t));
      return heading + lines.join('');
    })
    .join('');
}
function notes(ctx, items, foreign) {
  const f = ctx.FX || {},
    rate = '※ 적용 환율(' + (f.src || '한국수출입은행') + '): USD ' + num(f.USD) + '원, EUR ' + num(f.EUR) + '원';
  return (
    '<div class="qnotes' +
    (alignsNotes(ctx) ? ' aligned' : '') +
    '"><h4>[비고]</h4>' +
    joinGroups(ctx, [commonNotes(ctx, items), productNotes(ctx, items), governmentNotes(ctx, items)]) +
    (foreign ? noteLine(ctx, rate, 'fxnote') : '') +
    '</div>'
  );
}
/** 등록 조건 줄의 용도 수. 예전 견적서는 전체 용도 수와 소비자 용도 O/X */
function usesText(ctx, o) {
  if (!usesAutoNotes(ctx)) return '용도 ' + (o.uses || 1) + '개 · 소비자 용도 ' + cuText(o.cu);
  const consumers = consumerUses(o);
  return (
    '산업적(전문적) 용도 ' +
    ((o.uses || 1) - consumers) +
    '개 · ' +
    (splitsUses(ctx) ? '전문가/' : '') +
    '소비자 용도 ' +
    consumers +
    '개'
  );
}
function cond(ctx, o) {
  const uses = (o.reg === 'ADD' ? '추가할 ' : useKindText(o) && useKindText(o) + ' · ') + usesText(ctx, o),
    size = ctx.ME.size ? [esc(ctx.ME.size)] : [];
  return (showsTraits(ctx) ? [...size, uses] : [uses, ...size]).join(' · ');
}
/** 상자 오른쪽의 칸(발암 여부, 간소화 여부). 예전 견적서에는 없다 */
const traitCell = (ctx, name, value) => (showsTraits(ctx) ? '<th>' + name + '</th><td>' + value + '</td>' : '');
/** 개별 견적서의 가격 표 위 상자 */
function conditionBox(ctx, it, m) {
  const yn = flag => (flag ? 'Y' : 'N'),
    wide = showsTraits(ctx);
  return (
    (wide
      ? '<table class="cbox cbox4"><colgroup><col style="width:15%"><col style="width:53%"><col style="width:14%"><col style="width:18%"></colgroup>'
      : '<table class="cbox">') +
    '<tr><th>대상 물질</th><td><b>' +
    esc(fitW(m.en || m.name, 430, 12, true)) +
    '</b> (CAS No. ' +
    esc(m.cas) +
    ')</td>' +
    traitCell(ctx, '발암 여부', hazardText({ carc_yn: yn(m.carc), noncarc_yn: yn(m.noncarc) })) +
    '</tr><tr><th>등록 구분</th><td><b>' +
    regFullNm(it.reg) +
    '</b> · ' +
    bandText(it) +
    '</td>' +
    traitCell(ctx, '간소화 여부', simpleText({ simple_yn: yn(m.simple) })) +
    '</tr><tr><th>등록 조건</th><td' +
    (wide ? ' colspan="3">' : '>') +
    cond(ctx, it) +
    '</td></tr></table>'
  );
}
/** 항목 번호: 묶음 번호와 묶음 안의 순서(1.1). 예전 견적서에는 없다 */
const itemNumber = (ctx, line, index) =>
  showsItemNumbers(ctx) ? '<span class="lno">' + line.grp + '.' + (index + 1) + '</span> ' : '';
function quoteOne(ctx, it, no) {
  const m = productOf(ctx, it.mid);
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
            (l, i) =>
              '<tr><td class="ind">' +
              itemNumber(ctx, l, i) +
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
    conditionBox(ctx, it, m) +
    '<table class="qtab q1tab"><colgroup><col style="width:52%"><col style="width:18%"><col style="width:9%"><col style="width:21%"></colgroup><thead><tr><th>구분</th><th>단가(원)</th><th>건수</th><th>금액(원)</th></tr></thead><tbody>' +
    rows +
    '</tbody><tfoot><tr><th colspan="3">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th class="right">' +
    num(it.krw) +
    '</th></tr></tfoot></table>' +
    notes(ctx, [it], it.foreign) +
    quoteFoot(ctx, no) +
    '</div>'
  );
}
/** 통합 견적서: 소비자 용도 추가금액은 노출평가 칸에 합친다 */
function combinedLines(lines) {
  const extra = lines.find(l => l.item_cd === 'CU');
  return lines
    .filter(l => l.item_cd !== 'CU')
    .map(l => (l.item_cd === 'EXP' && extra && extra.krw ? { ...l, krw: (l.krw || 0) + extra.krw } : l));
}
function quoteMulti(ctx, items, no) {
  const S = items.slice().sort((a, b) => Number(a.reg !== 'NEW') - Number(b.reg !== 'NEW')); // 후발등록 먼저 (FR-85)
  const tot = S.reduce((a, i) => a + i.krw, 0),
    auto = usesAutoNotes(ctx); // 용도 수는 적지 않는다 (12-28)
  const w = [11.5, 15.5, 9.5, 8.3, 8.3, 8, 6.7, 8.2, 8, 6.5, 9.5];
  const body = S.map(it => {
    const m = productOf(ctx, it.mid),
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
      '</span>' +
      (auto ? '' : '<br>' + (it.reg === 'ADD' ? '용도 추가 ' : '용도 ') + it.uses + ' · 소비자 ' + cuText(it.cu)) +
      '</td>' +
      combinedLines(it.lines)
        .map(l => '<td class="right">' + won(l.krw) + '</td>')
        .join('') +
      '<td class="right b">' +
      num(it.krw) +
      '</td></tr>'
    );
  }).join('');
  return (
    '<div class="doc qdoc qn q2 v2">' +
    quoteHead(ctx, no, tot, productOf(ctx, S[0].mid).qm, true) +
    '<table class="qtab q2tab m12"><colgroup>' +
    w.map(x => '<col style="width:' + x + '%">').join('') +
    '</colgroup><thead><tr><th rowspan="2">물질명<br>CAS No.</th><th rowspan="2">등록 구분<br>' +
    (auto ? '톤수' : '톤수·용도') +
    '</th><th colspan="4">1. 참조권 비용</th><th>2. 행정<br>수수료</th><th colspan="3">3. 컨설팅 비용</th><th rowspan="2">금액</th></tr><tr><th>협의체<br>참조권</th><th>판매<br>행정비용</th><th>유해성<br>파트</th><th>별도<br>시험</th><th>수입인지</th><th>노출평가</th><th>서류<br>작성</th><th>별지<br>26호</th></tr></thead><tbody>' +
    body +
    '</tbody><tfoot><tr><th colspan="9">총&nbsp;&nbsp;&nbsp;계 (VAT 별도)</th><th colspan="2" class="right">₩ ' +
    num(tot) +
    '</th></tr></tfoot></table><p class="qsm">\'-\'는 선택하지 않았거나 해당하지 않는 항목입니다. ' +
    (auto
      ? splitsUses(ctx)
        ? '노출평가는 전문가/소비자 용도 추가금액을 더한 금액입니다.'
        : '노출평가와 별지 26호는 용도 수를 곱한 금액이고, 노출평가에는 소비자 용도 추가금액이 들어 있습니다.'
      : '노출평가·별지 26호는 용도 수를 곱한 금액입니다.') +
    '</p>' +
    notes(
      ctx,
      S,
      S.some(i => i.foreign)
    ) +
    quoteFoot(ctx, no) +
    '</div>'
  );
}
export function quoteDoc(ctx, items, no, kind) {
  const L = items.map(it => (it.lines ? it : { ...it, ...calcDoc(ctx, productOf(ctx, it.mid), it) }));
  return L.length === 1 && kind !== '통합' ? quoteOne(ctx, L[0], no) : quoteMulti(ctx, L, no);
}
