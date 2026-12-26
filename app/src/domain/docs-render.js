// 견적서·신청서 그리기의 입구: 화면·서비스는 createDocs 하나로 견적서·신청서·금액·쪽 나누기를 쓴다
// 실제 모양은 docs-v2.js(본문 입구), quoteFrame.js(견적서 위·아래), quotePaginate.js(쪽 나누기), docText.js(글자 도구)
import { createV2 } from './docs-v2';
import { paginateQuote } from './quotePaginate';
import { BANDS } from './format';

// 물질별 신청서 문구 (FR-67): 칸마다 공통 따름(inh) / 직접 입력(cus) / 표시 안 함(hide)
const APP_DEFAULT = {
  foot: { m: 'inh', t: '' },
  notes: { m: 'inh', list: [] },
  alpha: { m: 'inh', type: 'nc' },
  hide: []
};

/** 신청서에 넣을 문구 고르기: 상품에 직접 입력한 것 > 양식 공통 문구. src: p 상품, h 표시 안 함, c 공통 */
function resolveApp(commonApp, m, formKey) {
  // 변경등록 양식(kcc·toc)은 양식 공통 문구만 쓰고, 물질별 문구는 후발등록 양식에만. 표에서 뺀 줄은 둘 다 (FR-67)
  const own = m.app || APP_DEFAULT,
    isChange = formKey.length === 3,
    app = isChange ? { ...APP_DEFAULT, hide: own.hide } : own,
    base = commonApp[formKey];
  const pick = (field, ownValue) => {
    const mode = app[field].m;
    if (mode === 'cus') return { v: ownValue, src: 'p' };
    return mode === 'hide' ? { v: null, src: 'h' } : { v: base[field], src: 'c' };
  };
  return {
    foot: pick('foot', app.foot.t),
    notes: pick('notes', app.notes.list),
    alpha: pick('alpha', app.alpha.type),
    hide: app.hide || []
  };
}
/** 공통 문구와 다르게 정한 칸 이름들 (양식관리 화면 표시용) */
function appDiff(m) {
  const app = m.app || APP_DEFAULT,
    names = [];
  if (app.foot.m !== 'inh') names.push('각주');
  if (app.notes.m !== 'inh') names.push('비고');
  if (app.alpha.m !== 'inh') names.push('α 안내');
  if ((app.hide || []).length) names.push('뺀 항목');
  return names;
}
/** 팔 수 있는 톤수 구간인지: 최대 톤수 이하이고 금액이 있음 (FR-62) */
function bandOk(m, band) {
  const price = m.price['t' + band];
  return band <= m.max && !!price && price[0] != null;
}

export function createDocs(ctx) {
  const itemName = key => {
    const item = ctx.ITEMS.find(i => i.k === key);
    return item.n + (item.band != null ? ' ' + BANDS[item.band] : '');
  };
  const doc = createV2(ctx, { resolveApp: (m, formKey) => resolveApp(ctx.COMMONAPP, m, formKey), itemName });
  return {
    quoteDoc: doc.quoteDoc,
    fullApp: doc.fullApp,
    calcOrder: doc.calc,
    costRows: doc.costRows,
    appDiff,
    bandOk,
    paginateQuote,
    template: m => (m.kcia ? '화산협 양식' : '티오이십일 양식'),
    watermark: m => (m.kcia ? '화산협(KCIA)' : '티오이십일(TO21)')
  };
}
