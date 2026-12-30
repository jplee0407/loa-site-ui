// 견적서·신청서 그리기의 입구: 화면·서비스는 createDocs 하나로 견적서·신청서·금액·쪽 나누기를 쓴다
// 실제 모양은 docs-v2.js(본문 입구), quoteFrame.js(견적서 위·아래), quotePaginate.js(쪽 나누기), docText.js(글자 도구)
import { createV2, splitsUses } from './docs-v2';
import { paginateQuote } from './quotePaginate';

// 물질별 신청서 문구 (FR-67): 칸마다 공통 따름(inh) / 직접 입력(cus) / 표시 안 함(hide)
// alpha(α 상자)와 hide(표에서 뺄 줄)는 문서 버전 4까지의 신청서에만 있다
const APP_DEFAULT = {
  foot: { m: 'inh', t: '' },
  notes: { m: 'inh', list: [] },
  alpha: { m: 'inh', type: 'nc' },
  hide: []
};

/** 신청서에 넣을 문구 고르기: 상품에 직접 입력한 것 > 양식 공통 문구. src: p 상품, h 표시 안 함, c 공통 */
function resolveApp(commonApp, m, formKey, ownInChange) {
  // 변경등록 양식(kcc·toc)은 변경등록용 비고를 따로 쓴다. 문서 버전 5까지는 양식 공통 문구만 썼다. 표에서 뺀 줄은 둘 다 (FR-67)
  const own = m.app || APP_DEFAULT,
    isChange = formKey.length === 3,
    changeTexts = ownInChange ? { foot: own.foot, notes: own.notes_chg || APP_DEFAULT.notes } : {},
    app = isChange ? { ...APP_DEFAULT, hide: own.hide, ...changeTexts } : { ...APP_DEFAULT, ...own },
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
  if (app.notes_chg && app.notes_chg.m !== 'inh') names.push('변경등록 비고');
  return names;
}
/** 팔 수 있는 톤수 구간인지: 최대 톤수 이하이고 금액이 있음 (FR-62) */
function bandOk(m, band) {
  const price = m.price['t' + band];
  return band <= m.max && !!price && Number(price[0]) > 0;
}

export function createDocs(ctx) {
  const doc = createV2(ctx, { resolveApp: (m, formKey) => resolveApp(ctx.COMMONAPP, m, formKey, splitsUses(ctx)) });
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
