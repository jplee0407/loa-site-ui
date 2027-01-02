// 필수 시험(2027-01-02 상무): 나올 수 있는 모든 조건에서 견적서와 구매신청서가 정해진 규칙대로 나오는지 본다
// 실행: npm run test:cases. 규칙을 바꿀 때는 expected.js(정답)를 먼저 고치고 앱을 맞춘다
import { describe, it, expect } from 'vitest';
import { applicationForm } from '@/domain/applicationCase.testkit';
import { FIXTURES, OPTION_SETS, REGISTRATIONS, testProducts } from './conditions';
import { expectedDocuments, isPossible } from './expected';

const SHOWN = 5; // 실패했을 때 보여 줄 개수
const products = testProducts(),
  fixtures = { ...FIXTURES, products };
const sorted = value => JSON.stringify(value, (k, v) => (k === 'quote' ? Object.entries(v).sort() : v));

function casesOf(name) {
  const inputs = REGISTRATIONS.flatMap(registration =>
    [1, 2].flatMap(industrial =>
      [0, 1, 2].flatMap(consumer =>
        OPTION_SETS.map(opt => ({ product: name, ...registration, industrial, consumer, opt }))
      )
    )
  ).filter(o => isPossible(products[name], o, fixtures));
  // 구매자 구분은 구매자 칸만 바꾸므로 톤수 상향의 한 조합으로만 본다
  const party = inputs.find(o => o.reg === 'UP' && o.consumer === 1);
  return [...inputs, { ...party, party: 'PARTY' }];
}
function differences(inputs, version) {
  return inputs
    .map(input => ({
      input,
      expected: expectedDocuments(products[input.product], input, fixtures),
      actual: applicationForm(input, fixtures, version)
    }))
    .filter(c => sorted(c.expected) !== sorted(c.actual));
}

/** 한 양식(화산협/티오이십일)의 모든 조건을 시험한다
 * @param {string} form @param {number} possibleCases 시험할 조건의 수. 조건을 바꾸면 함께 고친다. 시험이 모르는 사이에 줄어드는 것을 막는다 */
export function checkDocuments(form, possibleCases) {
  describe('견적서와 구매신청서, 나올 수 있는 모든 조건: ' + form, () => {
    let count = 0;
    for (const name of Object.keys(products).filter(n => n.startsWith(form + '/')))
      it(
        name,
        () => {
          const inputs = casesOf(name);
          count += inputs.length;
          const wrong = differences(inputs);
          expect(wrong.slice(0, SHOWN), '규칙과 다른 조건 ' + wrong.length + '개').toEqual([]);
        },
        60000
      );
    it('시험한 조건의 수가 그대로다', () => expect(count).toBe(possibleCases));
    it('규칙과 다른 문서를 찾아낸다(예전 문서 버전 8의 간소화 물질)', () => {
      expect(differences(casesOf(form + '/비발암/간소화/기본'), 8).length).toBeGreaterThan(0);
    }, 60000);
  });
}
