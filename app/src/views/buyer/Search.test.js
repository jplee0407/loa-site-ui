import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createApp, nextTick, reactive } from 'vue';

const route = reactive({ query: { q: '니켈' } });
const searchProducts = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('@/api', () => ({ api: { searchProducts: p => searchProducts(p) } }));
vi.mock('@/composables/ui', () => ({ toast: vi.fn(), errMsg: e => e.message }));
vi.mock('@/components/SearchForm.vue', () => ({ default: { render: () => null } }));
vi.mock('@/components/ProductDetail.vue', () => ({ default: { render: () => null } }));
import Search from './Search.vue';

const NICKEL = { product_id: 1, cas_no: '7440-02-0', name_ko: '니켈', ke_no: 'KE-1', max_band: 3 };
const page = (rows, total = rows.length) => ({ rows, total, missing: 0 });
const settle = async () => {
  await new Promise(done => setTimeout(done, 20));
  await nextTick();
};
let app;
function open() {
  app?.unmount();
  const box = document.createElement('div');
  app = createApp(Search);
  app.mount(box);
  return box;
}
/** 답을 원하는 때에 보낸다 */
function later() {
  let answer, fail;
  searchProducts.mockReturnValueOnce(new Promise((ok, no) => ([answer, fail] = [ok, no])));
  return { answer: rows => answer(page(rows)), fail: () => fail(new Error('오류')) };
}

describe('검색 결과 화면의 안내 (FR-01)', () => {
  beforeEach(() => {
    searchProducts.mockReset();
    route.query = { q: '니켈' };
  });
  afterEach(() => {
    app.unmount();
    app = null;
  });

  it('찾는 동안에는 결과 없음과 0건을 보여 주지 않는다', async () => {
    const search = later();
    const box = open();
    await settle();
    expect(box.textContent).toContain('검색하고 있습니다');
    expect(box.textContent).not.toMatch(/결과가 없습니다|0건/);
    search.answer([NICKEL]);
    await settle();
    expect(box.textContent).toContain('7440-02-0');
    expect(box.textContent).toContain('검색 결과 1건');
  });
  it('찾았는데 없으면 결과 없음, 실패하면 다시 검색하라고 안내한다', async () => {
    searchProducts.mockResolvedValueOnce(page([]));
    const none = open();
    await settle();
    expect(none.textContent).toContain('검색 결과가 없습니다');
    searchProducts.mockRejectedValueOnce(new Error('오류'));
    const failed = open();
    await settle();
    expect(failed.textContent).toContain('검색하지 못했습니다');
    expect(failed.textContent).not.toContain('결과가 없습니다');
  });
  it('다시 검색하면 늦게 온 앞 검색의 답은 버린다', async () => {
    const first = later();
    const second = later();
    const box = open();
    await settle();
    route.query = { q: '톨루엔' };
    await settle();
    second.answer([{ ...NICKEL, product_id: 2, cas_no: '108-88-3', name_ko: '톨루엔' }]);
    await settle();
    first.answer([NICKEL]);
    await settle();
    expect(box.textContent).toContain('108-88-3');
    expect(box.textContent).not.toContain('7440-02-0');
  });
  it('100건까지는 페이지가 없고, 넘으면 서버에 쪽마다 물어본다 (FR-02)', async () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ ...NICKEL, product_id: i + 1 }));
    searchProducts.mockResolvedValueOnce(page(many));
    const whole = open();
    await settle();
    expect(whole.querySelectorAll('tbody tr')).toHaveLength(100);
    expect(whole.querySelector('.pager-bar')).toBeNull();
    searchProducts
      .mockResolvedValueOnce(page(many, 131))
      .mockResolvedValueOnce(page([{ ...NICKEL, product_id: 101 }], 131));
    const box = open();
    await settle();
    expect(box.textContent).toContain('검색 결과 131건');
    expect(box.querySelector('.ptotal').textContent).toBe('2');
    box.querySelector('[aria-label="다음"]').click();
    await settle();
    expect(searchProducts.mock.lastCall[0]).toMatchObject({ q: '니켈', page: 2, size: 100 });
    expect(box.querySelectorAll('tbody tr')).toHaveLength(1);
  });
});
