// 견적서의 회사명 줄 (FR-17, 2027-01-02): 회사명 | 대표전화. 홈페이지와 '전화'라는 글자는 적지 않는다
import { expect, it } from 'vitest';
import { DOC_VERSION } from '../../src/domain/docShared';
import { quoteDoc } from '../../src/domain/quoteBody';

const LONG_NAME = '한국정밀화학소재산업개발주식회사 울산제2공장 생산본부';
const product = { id: 1, name: '톨루엔', en: 'Toluene', cas: '108-88-3', max: 3, kcia: true, qm: {}, price: {} };
const order = { mid: 1, reg: 'NEW', band: 1, uses: 1, con: 0, krw: 1000, lines: [] };

/** 견적서 위쪽의 [회사명 줄 2칸, 사업자번호 줄 2칸]. 줄바꿈은 / 로 적는다 */
function party({ company = '예시화학(주)', buyerTel, sellerTel, version = DOC_VERSION, count = 1 }) {
  const ME = { company, bizno: '123-45-67890', tel: buyerTel, url: 'www.buyer.example', size: '' };
  const QSET = { co: '판매회사', bizno: '220-81-62517', tel: sellerTel, url: 'www.seller.example' };
  const ctx = { v: version, products: [product], ITEMS: [], ME, SELLER: {}, FX: {}, QSET };
  const html = quoteDoc(ctx, Array(count).fill(order), 'Q-1', count > 1 ? '통합' : '물질별');
  const rows = /<table class="qparty"[^]*?<\/table>/.exec(html)[0].match(/<tr[^]*?<\/tr>/g);
  const cells = row =>
    row
      .match(/<td[^]*?<\/td>/g)
      .map(cell => cell.replace(/<br>/g, '/').replace(/<[^>]+>/g, ''))
      .filter(Boolean);
  return { company: cells(rows[1]), bizNo: cells(rows[3]).filter(text => text !== '사업자번호') };
}

it('개별·통합 견적서: 회사명 옆에 대표전화, 사업자번호 줄은 번호만', () => {
  for (const count of [1, 2])
    expect(party({ buyerTel: '02-000-0000', sellerTel: '02-6005-1200', count })).toEqual({
      company: ['예시화학(주)|02-000-0000', '판매회사|02-6005-1200'],
      bizNo: ['123-45-67890', '220-81-62517']
    });
});
it("대표전화가 없으면 '-'", () => {
  for (const none of ['', null, undefined])
    expect(party({ buyerTel: none, sellerTel: none }).company).toEqual(['예시화학(주)|-', '판매회사|-']);
});
it('회사명이 길어 한 줄에 안 들어가면 전화는 다음 줄에, 줄 끝에 |를 남기지 않음', () => {
  expect(party({ company: LONG_NAME, buyerTel: '02-000-0000' }).company[0]).toBe(LONG_NAME + '/02-000-0000');
});
it('이미 발급한 견적서(문서 버전 12까지)는 홈페이지와 전화가 예전 자리 그대로', () => {
  expect(party({ buyerTel: '02-000-0000', sellerTel: '', version: 12 })).toEqual({
    company: ['예시화학(주)|www.buyer.example', '판매회사|www.seller.example'],
    bizNo: ['123-45-67890|전화 02-000-0000', '220-81-62517|전화 -']
  });
});
