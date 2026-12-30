// 금액 규칙(domain/order.js)으로 서버 시험의 기대 값을 만든다: node scripts/make-golden.mjs <loa-site-api 폴더>
// 물질 5개와 신청 조건의 조합을 계산해 src/test/resources/golden 의 order-amounts.txt, order-products.json 을 다시 쓴다
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const FOLDER = path.join(process.argv[2] || '../../loa-site-api', 'src/test/resources/golden');
const setupFile = path.join(FOLDER, 'order-products.json');
const YES_NO = ['N', 'Y'];
// 용도 수, 소비자 용도: 0 없음, 1 있음(개수를 나누기 전의 자료), cN N개
const USES = [
  [1, '0'],
  [3, '1'],
  [3, 'c0'],
  [3, 'c2']
];
const WRONG_USES = [
  [2, 'c2'],
  [1, 'c4']
]; // 산업적 용도가 없거나 전체보다 많음. 후발등록에서만 확인한다
// 노출평가, 추가금액(- 는 고르기 전의 자료), 서류 작성, 별지 26호, 정부수입인지, 유해성 파트
const CHOICES = ['111111', '1-1111', '000001', '101011', '010110', '0-0101'];
const PER_ORDER = 2; // 조건마다 선택 항목은 2가지씩 돌아가며 넣는다
const STAMP = { stampFee: 25000, sizeNm: '중소기업(중기업)' };

const orders = [];
for (let band = 0; band < 4; band++) {
  orders.push(['NEW', '', '', band], ['ADD', '', '', band]);
  for (let from = 0; from < band; from++) for (const kind of ['', 'SAME', 'ADD']) orders.push(['UP', kind, from, band]);
}
orders.push(['UP', 'SAME', 1, 1]); // 기등록 구간과 같으면 오류

function* keys(products) {
  let turn = 0;
  for (const id of products)
    for (const carc of YES_NO)
      for (const simple of YES_NO)
        for (const must of YES_NO)
          for (const order of orders)
            for (const [uses, consumers] of order[0] === 'NEW' ? [...USES, ...WRONG_USES] : USES)
              for (let i = 0; i < PER_ORDER; i++)
                yield [id, carc, simple, must, ...order, uses, consumers, CHOICES[turn++ % CHOICES.length]];
}
const toOrder = ([, , , , reg, kind, from, band, uses, consumers, choice]) => {
  const on = [...choice].map(c => c === '1');
  return {
    reg,
    use_kind: kind || null,
    from: from === '' ? null : from,
    band,
    uses,
    cu: consumers !== '0' && consumers !== 'c0',
    con: consumers.startsWith('c') ? +consumers.slice(1) : null,
    opt: { exp: on[0], cu: choice[1] === '-' ? undefined : on[1], doc: on[2], f26: on[3], stamp: on[4], risk: on[5] }
  };
};

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { calcOrder, optAvail, orderError } = await server.ssrLoadModule('/src/domain/order.js');
const setup = JSON.parse(fs.readFileSync(setupFile, 'utf8')),
  names = [];
const nameNo = text => (names.includes(text) ? names.indexOf(text) : names.push(text) - 1);
function resultOf(key) {
  const [id, carc_yn, simple_yn, must] = key,
    { max_band, prices } = setup.products[id],
    product = { max_band, carc_yn, simple_yn, kcia_yn: must === 'Y' ? 'N' : 'Y' },
    order = toOrder(key),
    error = orderError(product, prices, order);
  if (error) return error.code + ' ' + error.msg;
  const { lines, krw, foreign } = calcOrder({ product, prices, order, fx: setup.fx, ...STAMP }),
    can = optAvail(product, prices, order);
  const amounts = lines.map(l => [l.unit ?? '-', l.cnt, l.krw ?? '-'].join(':')).join(' ');
  return [
    [amounts, krw, foreign, [can.exp, can.cu, can.doc, can.f26].join(':')].join(' '),
    nameNo(lines.map(l => l.name).join(';')),
    lines.map(l => l.raw).join(';')
  ].join('|');
}
const rows = [...keys(Object.keys(setup.products))].map(key => key.join(',') + '|' + resultOf(key));
fs.writeFileSync(path.join(FOLDER, 'order-amounts.txt'), rows.join('\n') + '\n');
fs.writeFileSync(setupFile, JSON.stringify({ ...setup, names }, null, 1) + '\n');
console.log(`${rows.length}줄, 이름 ${names.length}가지`);
await server.close();
