// 견적서와 신청서의 조건 비교 (FR-24, 2026-12-24): 조건이 다르면 견적서를 다시 받아야 신청서를 저장할 수 있다.
// 화면과 서비스가 같은 규칙을 쓴다. 정부수입인지는 신청서에서 고르지 않으므로 비교하지 않는다.
import { bandText, cuText, optAvail, riskDue } from './order';

/** 고를 수 없는 선택 항목(금액 없음, 10톤 미만 노출평가 등)을 뺀 조건
 * @param {import('./order').OrderProduct} product @param {import('./types').PriceMap} prices @param {import('./order').Order} order
 * @returns {import('./order').Order} */
export function availableOrder(product, prices, order) {
  const can = optAvail(product, prices, order),
    opt = order.opt || {};
  return {
    ...order,
    opt: {
      ...opt,
      exp: !!opt.exp && can.exp,
      doc: !!opt.doc && can.doc,
      f26: !!opt.f26 && can.f26,
      risk: !riskDue(product, order) || opt.risk !== false // 해당 없는 조건이면 뺀 것으로 보지 않음
    }
  };
}

const choice = v => (v ? '선택' : '선택 안 함');
/** 비교하는 조건: [이름, 화면에 보일 값] @returns {[string, string][]} */
const conditions = (product, o) => {
  const opt = o.opt || {};
  return [
    ['등록 톤수', bandText(o)],
    ['용도 수', (o.uses || 1) + '개'],
    ['소비자 용도', cuText(o.cu)],
    ['유해성 파트', choice(riskDue(product, o) && opt.risk !== false)],
    ['노출평가', choice(opt.exp)],
    ['서류 작성 대행', choice(opt.doc)],
    ['별지 26호', choice(opt.f26)]
  ];
};

/** 달라진 조건 목록. 비어 있으면 같은 조건
 * @param {import('./order').OrderProduct} product @param {import('./order').Order} before @param {import('./order').Order} after
 * @returns {{name: string, before: string, after: string}[]} */
export function changedConditions(product, before, after) {
  const now = conditions(product, after);
  return conditions(product, before)
    .map(([name, value], i) => ({ name, before: value, after: now[i][1] }))
    .filter(c => c.before !== c.after);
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
 * @returns {{item_cd: string, name: string, before: number | null, after: number | null, tag: ''|'추가'|'제외'|'변경'}[]} */
export function changedAmounts(before, after) {
  return after
    .map(line => {
      const old = before.find(l => l.item_cd === line.item_cd),
        was = old ? old.krw : null;
      const tag = was === line.krw ? '' : was == null ? '추가' : line.krw == null ? '제외' : '변경';
      return {
        item_cd: line.item_cd,
        name: old && line.krw == null ? old.name : line.name,
        before: was,
        after: line.krw,
        tag: /** @type {''|'추가'|'제외'|'변경'} */ (tag)
      };
    })
    .filter(l => l.before != null || l.after != null);
}

const HIDE_KEY = { EXP: 'exp', RISK: 'risk', DOC: 'doc', REDOC: 'doc', ADM: 'adm' };
/** 견적 항목이 신청서 양식에 어떻게 나오는지 (FR-24, FR-87). '' 그대로 나옴 / NONE 신청서에 없음 / AMOUNT 동의만 적고 금액은 견적서에만
 * @param {string} item_cd @param {{kcia: boolean, reg: import('./order').RegKind, hide?: string[]}} form 화산협 양식인지, 등록 구분, 양식에서 뺀 항목
 * @returns {''|'NONE'|'AMOUNT'} */
export function formMark(item_cd, { kcia, reg, hide = [] }) {
  if (['STAMP', 'F26', 'ETC'].includes(item_cd) || hide.includes(HIDE_KEY[item_cd])) return 'NONE';
  if (item_cd === 'EXP') return kcia ? 'AMOUNT' : 'NONE'; // 티오이십일 양식에는 노출평가 줄이 없음
  if (item_cd === 'RISK' && !kcia && reg === 'NEW') return 'AMOUNT'; // 원본 양식에 금액 대신 α
  return '';
}
