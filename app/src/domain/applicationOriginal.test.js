// 후발등록 신청서를 현업 원본 Word와 맞춘 모양 (FR-49, FR-70, FR-87, 2026-12-27)
import { DOC_VERSION } from './docShared';
import { createV2 } from './docs-v2';

const LONG_NAME = 'Reaction mass of 2,2-dimethyl-1,3-propanediol and bis(2-ethylhexyl) benzene-1,4-dicarboxylate';
const PRICE = { op: [7500000, 'KRW'], t1: [6900, 'EUR'], adm: [2000000, 'KRW'], risk: [1300000, 'KRW'] };
const NOTES = { v: ['1. 별도의 비용이 발생한다.', '2. 물가상승률'], src: '' };
const RESOLVED = { hide: [], notes: NOTES, foot: { v: '', src: '' }, alpha: { v: 'to', src: '' } };

/** 문서 버전 v로 그린 후발등록 신청서 */
function render(v, kcia, over = {}) {
  const material = { id: 1, kcia, max: 2, en: LONG_NAME, cas: '68412-48-6', price: PRICE, app: RESOLVED, ...over };
  const ctx = {
    v,
    products: [material],
    FX: { EUR: 1500 },
    QSET: { stm: 100000, stcm: 25000 },
    ME: { size: '중소기업(중기업)' },
    ALPHA: { to: ['α 상자'] },
    APPFORMS: { [kcia ? 'kc' : 'to']: { head: [['p', '{{물질}} 협의체']], b1: [], b3: [] } }
  };
  const buyer = { co: '예시화학(주)', no: '선임-1', addr: '서울', ceo: '김대표', date: '2026-12-27' };
  const D = createV2(ctx, { resolveApp: x => x.app, itemName: () => '' });
  return D.fullApp(material, { band: 1, uses: 1, cu: 'X', opt: {}, b: buyer }, '');
}

describe('원본 Word와 맞춘 후발등록 신청서 (문서 버전 4)', () => {
  it('긴 물질 이름을 자르지 않고 CAS 번호는 줄 끝에서 나뉘지 않는다', () => {
    const html = render(4, true);
    expect(html).toContain('[' + LONG_NAME + ', CAS No. <span class="cas">68412-48-6</span>]');
    expect(html).not.toContain('…');
  });
  it('지금 발급하는 신청서도 물질 이름을 줄이지 않는다', () => {
    for (const kcia of [true, false]) {
      expect(render(DOC_VERSION, kcia)).toContain('[' + LONG_NAME + ', CAS No.');
      expect(render(DOC_VERSION, kcia)).not.toContain('…');
    }
  });
  it('티오이십일 양식에 소비자용도 줄, 선임번호, 택일 문구가 있고 테두리는 이중선', () => {
    const html = render(4, false);
    for (const text of ['소비자용도 유무(O/X)(필수)', '선임번호', '선임-1', '택일', 'data-frame="double"'])
      expect(html).toContain(text);
  });
  it('위해성 조건은 간소화 등록 물질만 소비자용도 조건으로 적는다', () => {
    expect(render(4, false)).toContain('(10톤이상 필수)');
    expect(render(4, false, { simple: true })).toContain('(소비자용도 있을 경우,<br>10톤이상 필수)');
  });
  it('α 상자는 별도 비용을 설명하는 비고 바로 아래', () => {
    const html = render(4, true);
    const at = ['별도의 비용이 발생', 'class="abox"', '물가상승률'].map(t => html.indexOf(t));
    expect(at[0]).toBeGreaterThan(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});

describe('그 전에 발급한 신청서 (문서 버전 3)', () => {
  it('발급한 때의 모양 그대로 그린다', () => {
    const html = render(3, false);
    expect(html).toContain('…');
    expect(html).toContain('data-frame="thin"');
    for (const text of ['소비자용도 유무', '선임번호', '택일']) expect(html).not.toContain(text);
  });
  it('신청서 글꼴에 없는 줄바꿈 금지 빈칸은 쓰지 않는다', () => {
    expect(render(3, true) + render(4, true)).not.toContain('\u00a0');
  });
});
