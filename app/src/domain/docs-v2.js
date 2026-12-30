// 견적서·신청서 본문의 입구 (FR-83~87). 발급 문서의 snapshot 에는 문서 버전 v 를 함께 저장한다(3부터 α 안내에 등록 가격, alphaBox.js)
// 견적서는 quoteBody.js, 신청서는 applicationBody.js, 함께 쓰는 계산은 docShared.js
import { quoteDoc } from './quoteBody';
import { fullApp, costRows } from './applicationBody';
import { calcDoc } from './docShared';
export {
  TON_LONG,
  formKey,
  FORM_CDS,
  WM_KEYS,
  pricesOf,
  orderProduct,
  alphaKind,
  withKeco,
  withGovernmentNote,
  splitsUses,
  stampFeeOf,
  calcDoc,
  orderOfSt
} from './docShared';

export function createV2(ctx, { resolveApp }) {
  const env = { ctx, resolveApp };
  return {
    quoteDoc: (items, no, kind) => quoteDoc(ctx, items, no, kind),
    fullApp: (m, st, no, hl, vo) => fullApp(env, m, st, no, hl, vo),
    costRows: (m, st) => costRows(env, m, st),
    calc: (m, o) => calcDoc(ctx, m, o)
  };
}
