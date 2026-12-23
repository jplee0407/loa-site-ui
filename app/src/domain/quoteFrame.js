// 견적서의 위(견적번호·로고·구매자/판매자·조건·견적금액)와 아래(발급 안내). 물질별·통합 견적서가 같이 쓴다 (FR-17)
import { quoteValidUntil } from './quoteValid';
import { esc, num } from './docText';

// 고정 문구 (FR-17)
const SLOGAN = '“사람을 먼저 생각하고, 기술에 도전하는 기업”';
const TAG = 'Chemical Management Expert Group, TO21';
const SITE = 'LOAHUB 참조권 구매사이트';
const MAIL_NM = 'K-REACH 대표 메일';
const SEP = '<span class="sep">|</span>';
const GAP = '<td class="gap"></td>';
const MAIL_FULL_LEN = 38; // 이 글자 수까지는 12.5px 그대로, 더 길면 한 줄에 들어가게 줄인다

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
/** 이메일은 한 줄을 다 쓴다 — 긴 주소가 줄 중간에서 끊기지 않게 */
function mailLine(email) {
  const len = String(email || '').length;
  const small =
    len > MAIL_FULL_LEN ? ' style="font-size:' + Math.max(7, (12.5 * MAIL_FULL_LEN) / len).toFixed(1) + 'px"' : '';
  return '<br><span class="nw qmail"' + small + '>' + dash(email) + '</span>';
}
const bizNoAndTel = o => nowrap(dash(o.bizno)) + SEP + nowrap('전화 ' + dash(o.tel));
const managerName = a => esc(a.name) + (a.title && a.name.indexOf(a.title) < 0 ? ' ' + esc(a.title) : '');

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
  const buyerNm = dash(buyer.name) + (buyer.title ? ' ' + esc(buyer.title) : '');
  const company = (nm, url) => '<b>' + dash(nm) + '</b>' + SEP + dash(url);
  const person = (nm, tel, email) => '<b>' + nm + '</b>' + SEP + nowrap(dash(tel)) + mailLine(email);
  const sealed = dash(seller.ceo) + '<span class="in">(인)' + sealImg(ctx) + '</span>';
  return (
    '<table class="qparty"><colgroup><col style="width:12%"><col style="width:35%"><col style="width:6%"><col style="width:12%"><col style="width:35%"></colgroup>' +
    '<tr class="hd"><th colspan="2"><span class="tt">공급받는자</span><span class="ts">(구매자)</span></th><th class="gap"></th><th colspan="2"><span class="tt">공급자</span><span class="ts">(판매자)</span></th></tr>' +
    '<tr>' +
    whoCells(company(buyer.company, buyer.url), company(seller.co, seller.url)) +
    '</tr><tr class="co">' +
    whoCells(person(buyerNm, buyer.phone, buyer.email), person(managerName(manager), manager.tel, manager.email)) +
    '</tr><tr>' +
    kvCells('사업자번호', bizNoAndTel(buyer), bizNoAndTel(seller)) +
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
const todayOf = ctx => ctx.today || new Date().toISOString().slice(0, 10);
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

export function quoteHead(ctx, no, total, manager) {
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
      ['견적유효기간', esc(quoteValidUntil(quoteDay(ctx), q.valid)) + '까지']
    ]) +
    '</div><div class="qsum"><div class="amt">견적금액 :<em>' +
    nowrap(num(total)) +
    '</em>원 (VAT 별도)</div><div class="unit">(단위: 원)</div></div></div>'
  );
}
export function quoteFoot(ctx, no) {
  return (
    '<div class="keep qfootw"><div class="qfoot"><div>본 견적서는 <b>' +
    SITE +
    '</b>에서 발급한 문서입니다.<br><span class="nw">견적번호 ' +
    esc(no) +
    '</span><span class="sep">·</span><span class="nw">발급일시 ' +
    esc(issuedAt(ctx)) +
    '</span><br><span class="nw">문의 ' +
    dash(ctx.QSET.email) +
    ' (' +
    MAIL_NM +
    ')</span></div>' +
    logoImg(ctx) +
    '</div><p class="qtag">' +
    TAG +
    '</p></div>'
  );
}
