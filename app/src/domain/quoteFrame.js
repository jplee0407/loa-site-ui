// 견적서의 위(견적번호·로고·구매자/판매자·조건·견적금액)와 아래(발급 안내). 물질별·통합 견적서가 같이 쓴다 (FR-17)
import { quoteValidUntil } from './quoteValid';
import { localYmd } from './format';
import { esc, num, textWidth } from './docText';
import { hasShortFoot, showsCompanyTel } from './docShared';

// 고정 문구 (FR-17)
const SLOGAN = '“사람을 먼저 생각하고, 기술에 도전하는 기업”';
const TAG = 'Chemical Management Expert Group, TO21';
const SITE = 'LOAHUB 참조권 구매사이트';
const MAIL_NM = 'K-REACH 대표 메일'; // 문서 버전 13까지
const SEP = '<span class="sep">|</span>';
const GAP = '<td class="gap"></td>';
// 담당자 줄: 칸 너비와 글자 크기(px). full.css 의 .qparty td.who 와 같아야 한다
const PERSON = { width: 320, namePx: 13, textPx: 12.5, minPx: 7, sepWidth: 16 };

const dash = v => (v != null && String(v).trim() ? esc(v) : '-');
const nowrap = html => '<span class="nw">' + html + '</span>';
/** 이름표: 글자를 칸 너비에 고르게 벌리려고 한 글자씩 감싼다 */
const label = t => '<span class="lbl">' + [...t].map(c => '<span>' + c + '</span>').join('') + '</span>';
const kvTable = rows =>
  '<table class="qkv">' +
  rows.map(([k, v]) => '<tr><th>' + label(k) + '</th><td>' + v + '</td></tr>').join('') +
  '</table>';

function logoImg({ WMIMG }) {
  const src = WMIMG && (WMIMG.qlogo || WMIMG.logo);
  return src ? '<img class="qlogo" src="' + src + '" alt="TO21">' : '<span class="logo">TO21</span>';
}
const sealImg = ({ WMIMG }) => (WMIMG && WMIMG.seal ? '<img class="qseal" src="' + WMIMG.seal + '" alt="직인">' : '');

function addressLines(o) {
  const line1 = o.addr1 ?? (o.addr || '');
  return [(o.zip ? '(' + esc(o.zip) + ') ' : '') + dash(line1), o.addr1 != null ? esc(o.addr2 || '') : ''];
}
/** 담당자 줄: 이름 | 전화 | 이메일. 한 줄에 안 들어가면 이메일을 다음 줄에, 전화번호 첫 숫자에 맞춰 쓴다 (FR-17) */
function personLine(name, tel, email) {
  const { width, namePx, textPx, minPx, sepWidth } = PERSON;
  const room = width - textWidth(name, namePx, true) - sepWidth, // 이름 오른쪽에 남는 너비
    mailWidth = textWidth(email || '-', textPx);
  const nameHtml = '<b>' + esc(name) + '</b>' + SEP,
    telHtml = nowrap(dash(tel));
  if (textWidth(tel || '-', textPx) + sepWidth + mailWidth <= room)
    return nameHtml + telHtml + SEP + '<span class="nw qmail">' + dash(email) + '</span>';
  const small =
    mailWidth > room ? ' style="font-size:' + Math.max(minPx, (textPx * room) / mailWidth).toFixed(1) + 'px"' : '';
  return (
    '<div class="person">' +
    nameHtml +
    '<div>' +
    telHtml +
    '<br><span class="nw qmail"' +
    small +
    '>' +
    dash(email) +
    '</span></div></div>'
  );
}
/** 회사명 줄: 회사명 | 대표전화. 한 줄에 안 들어가면 전화를 다음 줄에 쓴다 (FR-17) */
function companyLine(name, tel) {
  const { width, namePx, textPx, sepWidth } = PERSON;
  const fits = textWidth(name || '-', namePx, true) + sepWidth + textWidth(tel || '-', textPx) <= width;
  return '<b>' + dash(name) + '</b>' + (fits ? SEP : '<br>') + nowrap(dash(tel));
}
// 문서 버전 12까지의 모양: 회사명 | 홈페이지, 사업자번호 | 전화
const companyAndHomepage = (name, url) => '<b>' + dash(name) + '</b>' + SEP + dash(url);
const bizNoAndTel = o => nowrap(dash(o.bizno)) + SEP + nowrap('전화 ' + dash(o.tel));

const whoCells = (left, right) =>
  '<td class="who" colspan="2">' + left + '</td>' + GAP + '<td class="who" colspan="2">' + right + '</td>';
function kvCells(name, left, right, rightCls) {
  const key = '<td class="k">' + (name ? label(name) : '') + '</td>';
  return (
    key +
    '<td>' +
    left +
    '</td>' +
    GAP +
    key +
    '<td' +
    (rightCls ? ' class="' + rightCls + '"' : '') +
    '>' +
    right +
    '</td>'
  );
}
/** 공급받는자(구매자, 왼쪽)·공급자(판매자, 오른쪽): 같은 줄에 같은 항목 */
function partyTable(ctx, manager) {
  const seller = ctx.QSET,
    buyer = ctx.ME;
  const [buyerAddr1, buyerAddr2] = addressLines(buyer),
    [sellerAddr1, sellerAddr2] = addressLines(seller);
  const buyerNm = [buyer.name || '-', buyer.title].filter(Boolean).join(' '),
    managerNm = manager.name + (manager.title && !manager.name.includes(manager.title) ? ' ' + manager.title : '');
  const telByName = showsCompanyTel(ctx),
    company = (name, o) => (telByName ? companyLine(name, o.tel) : companyAndHomepage(name, o.url)),
    bizNo = o => (telByName ? nowrap(dash(o.bizno)) : bizNoAndTel(o));
  const sealed = dash(seller.ceo) + '<span class="in">(인)' + sealImg(ctx) + '</span>';
  return (
    '<table class="qparty"><colgroup><col style="width:12%"><col style="width:35%"><col style="width:6%"><col style="width:12%"><col style="width:35%"></colgroup>' +
    '<tr class="hd"><th colspan="2"><span class="tt">공급받는자</span><span class="ts">(구매자)</span></th><th class="gap"></th><th colspan="2"><span class="tt">공급자</span><span class="ts">(판매자)</span></th></tr>' +
    '<tr>' +
    whoCells(company(buyer.company, buyer), company(seller.co, seller)) +
    '</tr><tr class="co">' +
    whoCells(personLine(buyerNm, buyer.phone, buyer.email), personLine(managerNm, manager.tel, manager.email)) +
    '</tr><tr>' +
    kvCells('사업자번호', bizNo(buyer), bizNo(seller)) +
    '</tr><tr>' +
    kvCells('대표자', dash(buyer.ceo), sealed, 'sealcell') +
    '</tr><tr>' +
    kvCells('주소', buyerAddr1, sellerAddr1) +
    '</tr><tr class="last">' +
    kvCells('', buyerAddr2, sellerAddr2) +
    '</tr></table>'
  );
}

const two = n => String(n).padStart(2, '0');
const todayOf = ctx => ctx.today || localYmd(new Date());
const quoteDay = ctx => ctx.date || todayOf(ctx);
function koreanDay(day) {
  const [y, m, d] = day.split('-');
  return y + '년 ' + m + '월 ' + d + '일';
}
function issuedAt(ctx) {
  if (ctx.issued) return ctx.issued;
  const d = new Date();
  return todayOf(ctx) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
}

/** showSize: 기업 구분 줄을 넣음 — 통합 견적서만 (개별 견적서는 표 위 '등록 조건'에 있음) */
export function quoteHead(ctx, no, total, manager, showSize = false) {
  const q = ctx.QSET;
  return (
    '<div class="qhd keep"><div class="qno">견적번호 : <b>' +
    esc(no) +
    '</b></div><div class="qbrand"><div class="l">' +
    logoImg(ctx) +
    '<div class="slogan">' +
    SLOGAN +
    '</div></div><div class="t">견적서</div></div>' +
    partyTable(ctx, manager) +
    '<div class="qcond">' +
    kvTable([
      ['용역기간', esc(q.term)],
      ['납품장소', dash(ctx.ME.company)],
      ['대금지불조건', esc(q.pay)]
    ]) +
    kvTable([
      ['견적일자', koreanDay(quoteDay(ctx))],
      ['견적유효기간', esc(quoteValidUntil(quoteDay(ctx), q.valid)) + '까지'],
      ...(showSize ? [['기업구분', dash(ctx.ME.size)]] : [])
    ]) +
    '</div><div class="qsum"><div class="amt">견적금액 :<em>' +
    nowrap(num(total)) +
    '</em>원 (VAT 별도)</div><div class="unit">(단위: 원)</div></div></div>'
  );
}
const footItem = (name, value) =>
  '<span class="nw"><span class="fk">' + name + '</span><span class="fv">' + value + '</span></span>';
/** 하단 상자의 글: 안내 한 줄, 견적번호·발급일시·문의 한 줄 (FR-17) */
const footText = (ctx, no) =>
  '<div><div class="fh">' +
  SITE +
  '에서 발급한 견적서입니다.</div><div class="fi">' +
  footItem('견적번호', esc(no)) +
  footItem('발급일시', esc(issuedAt(ctx))) +
  footItem('문의', dash(ctx.QSET.email)) +
  '</div></div>';
/** 문서 버전 13까지의 글 */
const oldFootText = (ctx, no) =>
  '<div>본 견적서는 <b>' +
  SITE +
  '</b>에서 발급한 문서입니다.<br><span class="nw">견적번호 ' +
  esc(no) +
  '</span><span class="sep">·</span><span class="nw">발급일시 ' +
  esc(issuedAt(ctx)) +
  '</span><br><span class="nw">문의 ' +
  dash(ctx.QSET.email) +
  ' (' +
  MAIL_NM +
  ')</span></div>';
export function quoteFoot(ctx, no) {
  return (
    '<div class="keep qfootw"><div class="qfoot">' +
    (hasShortFoot(ctx) ? footText(ctx, no) : oldFootText(ctx, no)) +
    logoImg(ctx) +
    '</div><p class="qtag">' +
    TAG +
    '</p></div>'
  );
}
