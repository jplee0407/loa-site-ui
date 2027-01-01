// 견적서·신청서의 정답을 내는 별도 계산기. 요구사항(FR-62, 63, 67, 70, 84, 87)과 12-23 현업 답만 보고 적었다.
// 앱 코드(src)를 가져다 쓰지 않는다. 가져다 쓰면 앱이 틀려도 같이 틀려서 잡지 못한다. 규칙이 바뀌면 여기를 먼저 고친다
const TONS = ['1톤 이상-10톤 미만', '10톤 이상-100톤 미만', '100톤 이상-1,000톤 미만', '1,000톤 이상'];
const comma = v => v.toLocaleString('ko-KR');
const signed = ([v, currency]) => (currency === 'EUR' ? '€ ' : '') + comma(v);
/** 신청서의 비용 칸: 없거나 0이면 '-' */
const cell = price => (price && price[0] ? signed(price) : '-');
const exposureKind = o => (o.reg === 'NEW' ? 'EXP' : o.reg === 'UP' && o.use_kind === 'SAME' ? 'REEXP' : 'ADD');

/** 여러 곳에서 쓰는 판단 */
function facts(product, o, fixtures) {
  const price = cd => product.price[cd.toLowerCase()];
  const won = cd => (price(cd) ? price(cd)[0] * (price(cd)[1] === 'EUR' ? fixtures.fx.EUR : 1) : 0);
  const isNew = o.reg === 'NEW',
    isUp = o.reg === 'UP';
  const needsRisk = o.band >= 1 && (!product.simple || o.consumer > 0); // 위해성 자료를 받는 조건
  const kind = exposureKind(o);
  return {
    price,
    won,
    isNew,
    isUp,
    needsRisk,
    kind,
    exposure: kind + (product.carc ? 'C' : ''),
    docItem: isNew ? 'DOC' : 'REDOC',
    paysRisk: needsRisk && (isNew || (isUp && o.from === 0))
  };
}
/** 구매자가 실제로 고를 수 있는 조합인지. 비화산협은 노출평가와 추가금액이 필수 */
export function isPossible(product, o, fixtures) {
  const f = facts(product, o, fixtures),
    canExposure = f.needsRisk && f.won(f.exposure) > 0;
  const can = {
    risk: f.paysRisk && f.won('RISK') > 0,
    exp: canExposure,
    cu: canExposure && o.consumer > 0 && f.won('CU') > 0,
    doc: f.won(f.docItem) > 0,
    f26: f.won('F26') > 0,
    stamp: true
  };
  const isMissingMust = !product.kcia && ['exp', 'cu'].some(k => can[k] && !o.opt.includes(k));
  return o.opt.every(k => can[k]) && !isMissingMust;
}
/** 견적서 금액 줄 */
function quoteLines(product, o, f, fixtures) {
  const chosen = k => o.opt.includes(k),
    count = n => (product.simple ? 1 : n); // 간소화 물질은 1개분만
  const all = {
    REF: f.isNew
      ? f.won('OP') + f.won('T' + o.band) + f.won('G' + o.band)
      : f.won('T' + o.band) - f.won('T' + o.from) + f.won('G' + o.band) - f.won('G' + o.from),
    ADM: f.won('ADM'),
    ETC: f.won('ETC'),
    RISK: chosen('risk') ? f.won('RISK') : 0,
    STAMP: chosen('stamp') ? fixtures.stamp[f.isNew ? 'new' : 'change'] : 0,
    EXP: chosen('exp') ? f.won(f.exposure) * count(o.industrial) : 0,
    CU: chosen('cu') ? f.won('CU') * count(o.consumer) : 0,
    DOC: chosen('doc') ? f.won(f.docItem) : 0,
    F26: chosen('f26') ? f.won('F26') * o.industrial : 0
  };
  if (!f.isNew) all.ADM = all.ETC = 0;
  if (o.reg === 'ADD') all.REF = 0;
  return Object.fromEntries(Object.entries(all).filter(([k, v]) => v || (k === 'REF' && f.isUp)));
}
/** [별지 2] 시험자료 줄: 후발등록은 구간 4개, 톤수 상향은 차액 */
function testDataRows(product, o, f) {
  if (f.isNew)
    return TONS.map((_, t) => [
      't' + t,
      (t === o.band ? 'O' : product.kcia ? '-' : '') + ' | ' + cell(f.price('T' + t))
    ]);
  if (!f.isUp) return [['t', '- | -']];
  const [to, from] = [f.price('T' + o.band), f.price('T' + o.from)];
  const difference = to[1] === from[1] ? [to[0] - from[0], to[1]] : [f.won('T' + o.band) - f.won('T' + o.from), 'KRW'];
  return [['t', 'O | ' + cell(difference)]];
}
/** 구매신청서 표: '구매동의 | 비용' */
function formRows(product, o, f) {
  const chosen = k => o.opt.includes(k),
    unpaid = f.isUp && product.kcia ? '-*' : '-';
  const fixed = cd => (f.isNew ? 'O | ' + cell(f.price(cd)) : unpaid + ' | -');
  const skipsRisk = product.simple && !o.consumer; // 간소화 물질: 소비자 용도가 없으면 위해성 자료는 모두 '-'
  const risk = f.paysRisk && chosen('risk') ? 'O' : '-',
    riskPrice = cell(f.price('RISK'));
  const newRisk = skipsRisk || riskPrice === '-' ? '-' : product.kcia ? riskPrice : 'α';
  const rows = [
    ['op', fixed('OP')],
    ...testDataRows(product, o, f),
    ['risk', risk + ' | ' + (f.isNew ? newRisk : risk === 'O' ? riskPrice : '-')],
    ['adm', fixed('ADM')],
    ['doc', (chosen('doc') ? 'O' : '-') + ' | ' + cell(f.price(f.docItem))] // 변경등록의 금액은 현업 확인 중(질문 3-13)
  ];
  if (product.kcia) rows.push(['exp', (chosen('exp') ? 'O' : '-') + ' | ' + (skipsRisk || !f.won(f.kind) ? '-' : 'α')]);
  return Object.fromEntries(rows);
}
/** α 안내에 나오는 금액(차례대로). 간소화 물질과 노출평가 가격이 없는 물질은 없음 */
function alphaAmounts(product, f) {
  if (product.simple || !f.won(f.kind)) return null;
  const text = cd => f.won(cd) / 10000 + '만원',
    own = [product.noncarc && text(f.kind), product.carc && text(f.kind + 'C')].filter(Boolean);
  return [...own, ...(f.won('CU') ? [text('CU')] : []), ...own];
}
/** 톤수 상향의 차액 계산식: 화산협 양식이고 두 구간의 통화가 같을 때 */
function upgradeFormula(product, o, f) {
  if (!f.isUp || !product.kcia) return null;
  const [to, from] = [f.price('T' + o.band), f.price('T' + o.from)];
  if (to[1] !== from[1]) return null;
  const side = (price, band) => signed(price) + '(' + TONS[band] + ')';
  return '(' + signed([to[0] - from[0], to[1]]) + ' = ' + side(to, o.band) + ' – ' + side(from, o.from) + ')';
}
/** 이 조건에서 나와야 하는 견적서와 신청서 */
export function expectedDocuments(product, o, fixtures) {
  const f = facts(product, o, fixtures),
    quote = quoteLines(product, o, f, fixtures);
  return {
    quote,
    total: Object.values(quote).reduce((a, b) => a + b, 0),
    form: formRows(product, o, f),
    alpha: alphaAmounts(product, f),
    upgrade: upgradeFormula(product, o, f),
    keco: o.reg !== 'ADD' && f.won('G' + o.band) > 0,
    consumer: product.kcia ? null : o.consumer ? 'O' : 'X',
    party: (product.kcia ? '규' : '협') + '약당사자' + (o.party === 'PARTY' ? '' : '가 아닌')
  };
}
