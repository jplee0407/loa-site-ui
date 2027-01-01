// 시험 값 표 rules/application-form.json 의 한 줄을 실제 견적 계산과 신청서 그리기에 넣어 비교할 값만 골라 낸다 (시험 전용)
import { createDocs } from './docs-render';
import { DEFAULT_ALPHA_TEXTS } from './alphaBox';
import { DOC_VERSION } from './docShared';

const NOTES = {
  foot: '',
  notes: ['1. 확정된 금액이다.', '2. ‘위해성에 관한 자료’ 비용에는 별도의 비용(α)이 발생한다.', '3. 물가상승률'],
  alpha: ''
};
const BUYER = { co: '예시회사', addr: '서울', ceo: '김대표', date: '2027-01-02', no: '' };
const textOf = html => html.replace(/<[^>]+>/g, '').trim();

function docsFor(material, fixtures, version) {
  return createDocs({
    v: version,
    products: [material],
    FX: fixtures.fx,
    QSET: { stm: fixtures.stamp.new, stcm: fixtures.stamp.change },
    ME: { size: '중소기업(중기업)' },
    COMMONAPP: { kc: NOTES, kcc: NOTES, to: NOTES, toc: NOTES },
    ALPHA: DEFAULT_ALPHA_TEXTS,
    APPFORMS: {}
  });
}
/** 신청서 본문에서 표 밖의 안내와 구매자 칸을 읽는다 */
function textParts(html) {
  const alphaBox = (/class="abox.*?<\/table>/s.exec(html) || [''])[0],
    upgrade = /\* 톤수상향에 따른 참조권 비용<\/p><p class="s">(.*?)<\/p>/s.exec(html),
    consumer = /소비자용도 유무\(O\/X\)\(필수\)<\/td><td>-<\/td><td>(.*?)<\/td>/s.exec(html),
    buyer = textOf(/class="fbuyer"><tr><td class="w">(.*?)<\/td>/s.exec(html)[1]);
  return {
    alpha: alphaBox.match(/[\d,]+만원/g),
    upgrade: upgrade && upgrade[1],
    keco: html.includes('한국환경공단'),
    consumer: consumer && consumer[1],
    party: /^.약당사자(가 ?아닌)?/.exec(buyer)[0].replace('가아닌', '가 아닌')
  };
}
/** @param {number} [version] 문서 버전. 적지 않으면 지금 발급하는 버전 */
export function applicationForm(input, fixtures, version = DOC_VERSION) {
  const { product, industrial, consumer, opt: chosen, party, ...rest } = input;
  const material = { id: 1, en: 'Example', cas: '50-00-0', qm: {}, ...fixtures.products[product] };
  const opt = Object.fromEntries(['risk', 'exp', 'cu', 'doc', 'f26', 'stamp'].map(k => [k, chosen.includes(k)]));
  const order = { from: null, ...rest, uses: industrial + consumer, con: consumer, opt };
  const docs = docsFor(material, fixtures, version),
    state = { ...order, cu: consumer ? 'O' : 'X', b: BUYER, ...(party && { party }) },
    quote = docs.calcOrder(material, { ...order, cu: consumer > 0 });
  return {
    quote: Object.fromEntries(quote.lines.filter(l => l.krw != null).map(l => [l.item_cd, l.krw])),
    total: quote.krw,
    form: Object.fromEntries(docs.costRows(material, state).map(r => [r.k, textOf(r.a) + ' | ' + textOf(r.c)])),
    ...textParts(docs.fullApp(material, state, ''))
  };
}
