// 견적서와 신청서 비고의 정답을 내는 별도 계산기. 요구사항(FR-63, 67, 85)만 보고 적었다. 앱 코드(src)를 가져다 쓰지 않는다
export const OFFICIAL = ['‘시험자료 참조권’ 비용은 구매자가 한국환경공단에', '* 단, 한국환경공단에']; // 기본 환경공단 안내의 첫머리
const RISK = /^\d+\. ‘위해성에 관한 자료/;
const numberOf = line => Number((/^(\d+)\./.exec(line) || [0, 0])[1]);

/** 환경공단 안내 문구: 적은 적이 없으면 기본 문구, 비우고 저장하면 없음 */
const governmentText = text => (text == null ? OFFICIAL : text.split('\n').filter(Boolean));
/** 고른 톤수에 정부생산자료 가격이 있을 때만. 용도 추가는 뺀다 */
const needsGovernment = (product, reg) => reg !== 'ADD' && product.hasGovernmentPrice;

/** 신청서 [별지 2]의 비고. 상자는 '[α 비발암]'처럼 적는다 */
export function expectedFormNotes({ common, product, reg }) {
  let lines = { inh: common, cus: product.own, hide: [] }[product.mode];
  const text = needsGovernment(product, reg) ? governmentText(product.governmentText) : [];
  if (text.length) {
    const at = lines.findIndex(l => RISK.test(l)),
      number = at < 0 ? Math.max(0, ...lines.map(numberOf)) + 1 : numberOf(lines[at]);
    const added = [number + '. ' + text[0], ...text.slice(1)];
    const pushed = at < 0 ? [] : lines.slice(at).map(l => l.replace(/^\d+/, n => String(Number(n) + 1)));
    lines = [...(at < 0 ? lines : lines.slice(0, at)), ...added, ...pushed];
  }
  const showsBox = product.hasExposurePrice && !product.simple && !product.alphaOff,
    at = lines.findIndex(l => l.includes('(α)') || l.includes('(ɑ)')); // 둘째는 모양이 비슷한 다른 글자
  return showsBox && at >= 0
    ? [...lines.slice(0, at + 1), '[α ' + product.hazard + ']', ...lines.slice(at + 1)]
    : lines;
}

/** 견적서 [비고]. items: {name, reg, mode, own, hasGovernmentPrice, governmentText} */
export function expectedQuoteNotes({ common, items: chosen, rate }) {
  const items = [...chosen].sort((a, b) => Number(a.reg !== 'NEW') - Number(b.reg !== 'NEW')); // 통합 견적서는 후발등록 먼저
  const kind = i => (i.reg === 'NEW' ? '후발등록' : '변경등록'),
    isMixed = new Set(items.map(kind)).size > 1,
    title = names => (items.length > 1 ? ['<' + names.join(', ') + '>'] : []);
  const shared = {}; // 구분 → 위에 한 번 적는 공통 비고의 줄
  for (const k of ['후발등록', '변경등록']) {
    const same = items.filter(i => kind(i) === k),
      wrote = line => same.filter(i => i.mode !== 'HIDE' && i.own.includes(line)).length > 1;
    shared[k] = same.some(i => i.mode === 'INHERIT') ? common[k] : common[k].filter(wrote);
  }
  const top = Object.entries(shared).flatMap(([k, lines]) =>
    lines.length ? [...(isMixed ? ['<' + k + '>'] : []), ...lines] : []
  );
  const grouped = pairs => {
    const names = new Map();
    for (const [name, lines] of pairs)
      if (lines.length) names.set(lines.join('\n'), [...(names.get(lines.join('\n')) || []), name]);
    return [...names].map(([text, who]) => [who, text.split('\n')]);
  };
  const own = grouped(
    items
      .filter(i => i.mode !== 'HIDE')
      .map(i => [i.name + ' (CAS No. 1-1-1)', i.own.filter(l => !shared[kind(i)].includes(l))])
  );
  const government = grouped(
    items
      .filter(i => needsGovernment(i, i.reg))
      .map(i => [i.name + ' (CAS No. 1-1-1)', governmentText(i.governmentText)])
  );
  return [
    ...top,
    ...own.flatMap(([who, lines]) => [...title(who), ...lines]),
    ...government.flatMap(([who, lines]) => [
      ...(items.length > 1 ? ['<[한국환경공단 자료] ' + who.join(', ') + '>'] : []),
      ...lines
    ]),
    ...(rate ? ['※ 적용 환율(시험은행): USD 1,400원, EUR 1,500원'] : [])
  ];
}
