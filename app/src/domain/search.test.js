import { describe, it, expect } from 'vitest';
import { byFound, matchSearch, searchPage, splitTerms, looksCas, normCas, casCheckOk, parseCas } from './search';
const P = [
  { product_id: 1, cas_no: '7440-02-0', name_ko: '니켈', name_en: 'Nickel' },
  { product_id: 2, cas_no: '108-88-3', name_ko: '톨루엔', name_en: 'Toluene' },
  { product_id: 3, cas_no: '1313-99-1', name_ko: '산화니켈', name_en: 'Nickel oxide' }
];
const ids = r => r.map(x => (x.not_found ? (x.cas_invalid ? 'BAD:' : 'X:') + x.term : x.product_id));
describe('CAS 번호 규칙', () => {
  it('하이픈·띄어쓰기·앞의 0과 관계없이 표준 모양으로', () => {
    expect(normCas('7440020')).toBe('7440-02-0');
    expect(normCas(' 7440-020 ')).toBe('7440-02-0');
    expect(normCas('0050-00-0')).toBe('50-00-0');
    expect(normCas('1234')).toBe(null);
    expect(normCas('12345678901')).toBe(null);
  });
  it('확인 숫자 (공식 규칙): 잘 알려진 번호는 맞고, 오타는 틀림', () => {
    ['7732-18-5', '64-17-5', '71-43-2', '50-00-0', '7440-02-0', '108-88-3', '7664-93-9'].forEach(c =>
      expect(casCheckOk(c)).toBe(true)
    );
    ['7732-18-4', '999-99-9', '11-11-1'].forEach(c => expect(casCheckOk(c)).toBe(false));
  });
  it('CAS 번호로 볼 검색어', () => {
    expect(looksCas('7440020')).toBe(true);
    expect(looksCas('니켈')).toBe(false);
    expect(looksCas('KE-0001')).toBe(false);
    expect(looksCas('-')).toBe(false);
  });
  it('parseCas', () => {
    expect(parseCas('7440020')).toEqual({ std: '7440-02-0', ok: true });
    expect(parseCas('11111')).toEqual({ std: '11-11-1', ok: false });
  });
});
describe('검색 규칙 (FR-01)', () => {
  it('검색어는 최대 5개, 빈 칸 제외', () => {
    expect(splitTerms('a; ;b;c;d;e;f')).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('하이픈 없이 입력해도 CAS 번호로 찾음', () => {
    expect(ids(matchSearch(P, '7440020; 108-88-3'))).toEqual([1, 2]);
  });
  it('검색어 순서대로, 없는 번호는 결과 없음, 확인 숫자가 틀리면 확인 요청', () => {
    expect(ids(matchSearch(P, '108-88-3; 7732-18-5; 11111; 톨루엔'))).toEqual([2, 'X:7732-18-5', 'BAD:11111']);
  });
  it('물질명은 국문·영문 일부로 찾고 같은 물질은 한 번만', () => {
    expect(ids(matchSearch(P, 'nickel;니켈;아세톤'))).toEqual([1, 3, 'X:아세톤']);
  });
});

describe('찾은 순서 (FR-02)', () => {
  const rows = ['염화니켈', '니켈', '니켈 황화물', '톨루엔', 'Nickel', '질산니켈'].map((name, id) => ({ id, name }));
  const order = q => byFound(rows, q, r => [r.name]).map(r => r.id);
  it('똑같은 것, 그 글자로 시작하는 것, 들어 있는 것 순서이고 같은 순위는 원래 순서', () => {
    expect(order('니켈')).toEqual([1, 2, 0, 5]);
    expect(order(' NICK ')).toEqual([4]);
  });
  it('찾을 말이 없으면 그대로, 여러 칸이면 가장 앞선 칸을 따른다', () => {
    expect(order('')).toEqual([0, 1, 2, 3, 4, 5]);
    const two = [
      { id: 1, a: '가나', b: null },
      { id: 2, a: '다', b: '나' }
    ];
    expect(byFound(two, '나', r => [r.a, r.b]).map(r => r.id)).toEqual([2, 1]);
  });
  it('물질 검색도 같은 순서', () => {
    const products = rows.map(r => ({ product_id: r.id, name_ko: r.name, name_en: null, cas_no: '108-88-3' }));
    expect(matchSearch(products, '니켈').map(r => r.product_id)).toEqual([1, 2, 0, 5]);
  });
});

describe('검색 결과를 한 페이지씩 (FR-02)', () => {
  const missing = { term: '없는물질', not_found: true };
  const rows = Array.from({ length: 250 }, (_, i) => ({
    product_id: i + 1,
    name_ko: '물질' + String(i + 1).padStart(4, '0'),
    ke_no: null
  })).concat(missing);
  const ids = answer => answer.rows.map(r => r.product_id);
  it('한 페이지만 보내고 전체 수를 알려 준다', () => {
    const last = searchPage(rows, { page: 3, size: 100 });
    expect([last.rows.length, last.total, last.missing]).toEqual([51, 251, 1]);
    expect(ids(last)[0]).toBe(201);
  });
  it('보이는 쪽이 아니라 전체를 정렬하고, 결과 없는 검색어는 맨 뒤', () => {
    expect(ids(searchPage(rows, { page: 1, size: 2, sort: 'name_ko', dir: 'desc' }))).toEqual([250, 249]);
    expect(searchPage([missing, ...rows.slice(0, 2)], { size: 9, sort: 'ke_no', dir: 'asc' }).rows.at(-1)).toBe(
      missing
    );
  });
  it('모르는 칸으로는 정렬하지 않는다', () => {
    expect(ids(searchPage(rows, { size: 3, sort: 'owner_admin_id', dir: 'desc' }))).toEqual([1, 2, 3]);
  });
});
