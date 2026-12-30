// 견적서와 신청서의 조건 비교 (FR-24, 2026-12-24): 조건이 다르면 견적서를 다시 받아야 신청서를 저장할 수 있다.
// 화면과 서비스가 같은 규칙을 쓴다.
import { bandText, consumerUses, hasConsumer, mustBuyExposure, optAvail, riskDue, useKindText } from './order';

/** 고를 수 없는 선택 항목(금액 없음, 10톤 미만 노출평가 등)을 빼고, 꼭 사야 하는 항목(비화산협의 노출평가)을 넣은 조건
 * @param {import('./order').OrderProduct} product @param {import('./types').PriceMap} prices @param {import('./order').Order} order
 * @returns {import('./order').Order} */
export function availableOrder(product, prices, order) {
  const can = optAvail(product, prices, order),
    opt = order.opt || {},
    must = mustBuyExposure(product);
  return {
    ...order,
    opt: {
      ...opt,
      exp: (must || !!opt.exp) && can.exp,
      cu: (must || opt.cu !== false) && can.cu,
      doc: !!opt.doc && can.doc,
      f26: !!opt.f26 && can.f26,
      risk: !riskDue(product, order) || opt.risk !== false // 해당 없는 조건이면 뺀 것으로 보지 않음
    }
  };
}

const choice = v => (v ? '선택' : '선택 안 함');
/** 비교하는 조건: [이름, 화면에 보일 값]. 값이 '' 이면 저장된 값이 없어 비교하지 않음(v0.80 전에 저장한 신청서의 정부수입인지)
 * @returns {[string, string][]} */
const conditions = (product, o) => {
  const opt = o.opt || {};
  return [
    ['등록 톤수', bandText(o)],
    ['용도', useKindText(o)],
    ['산업적(전문적) 용도 수', (o.uses || 1) - consumerUses(o) + '개'],
    ['전문가/소비자 용도 수', consumerUses(o) + '개'],
    ['유해성 파트', choice(riskDue(product, o) && opt.risk !== false)],
    ['노출평가', choice(opt.exp)],
    ['전문가/소비자 용도 추가금액', opt.cu == null || !hasConsumer(o) ? '' : choice(opt.cu)],
    ['서류 작성 대행', choice(opt.doc)],
    ['별지 26호', choice(opt.f26)],
    ['정부수입인지', opt.stamp == null ? '' : choice(opt.stamp)]
  ];
};

/** 달라진 조건 목록. 비어 있으면 같은 조건
 * @param {import('./order').OrderProduct} product @param {import('./order').Order} before @param {import('./order').Order} after
 * @returns {{name: string, before: string, after: string}[]} */
export function changedConditions(product, before, after) {
  const now = conditions(product, after);
  return conditions(product, before)
    .map(([name, value], i) => ({ name, before: value, after: now[i][1] }))
    .filter(c => c.before && c.after && c.before !== c.after);
}

/** 같은 신청 조건인지 @param {import('./order').OrderProduct} product @param {import('./order').Order} a @param {import('./order').Order} b */
export const sameOrder = (product, a, b) => a.reg === b.reg && !changedConditions(product, a, b).length;

/** 가장 비슷한 견적 줄(달라진 조건이 가장 적은 것) @template {import('./order').Order} T
 * @param {import('./order').OrderProduct} product @param {T[]} lines @param {import('./order').Order} order @returns {T | null} */
export function closestOrder(product, lines, order) {
  const count = l => changedConditions(product, l, order).length;
  return lines.length ? lines.reduce((best, l) => (count(l) < count(best) ? l : best)) : null;
}

/** 항목별 금액 비교: 두 견적 중 하나라도 있는 항목만, 견적서 순서대로
 * @param {import('./order').OrderLine[]} before @param {import('./order').OrderLine[]} after
 * @returns {{item_cd: string, grp: 1|2|3, name: string, before: number | null, after: number | null, tag: ''|'추가'|'제외'|'변경'}[]} */
export function changedAmounts(before, after) {
  return after
    .map(line => {
      const old = before.find(l => l.item_cd === line.item_cd),
        was = old ? old.krw : null;
      const tag = was === line.krw ? '' : was == null ? '추가' : line.krw == null ? '제외' : '변경';
      return {
        item_cd: line.item_cd,
        grp: line.grp,
        name: old && line.krw == null ? old.name : line.name,
        before: was,
        after: line.krw,
        tag: /** @type {''|'추가'|'제외'|'변경'} */ (tag)
      };
    })
    .filter(l => l.before != null || l.after != null);
}
