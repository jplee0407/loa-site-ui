// 수기 발급 화면의 고객사와 그 고객사의 카트 (FR-91). [견적 발급]과 [견적 카트] 탭이 함께 쓴다. 고객사와 카트는 모든 관리자가 함께 본다
import { computed, ref } from 'vue';
import { api } from '@/api';
import { run } from './ui';
import { bandText, regFullNm } from '@/domain/order';

export function useManualDesk() {
  const customers = ref([]),
    customerId = ref(null), // 고르지 않았으면 null
    cart = ref([]);
  const customer = computed(() => customers.value.find(c => c.customer_id === customerId.value) || null);

  async function loadCart() {
    const id = customerId.value,
      rows = id ? await run(() => api.listManualCart({ customer_id: id })) : [];
    if (id === customerId.value) cart.value = rows.toSorted((a, b) => b.cart_item_id - a.cart_item_id); // 최근에 담은 것이 위
  }
  async function loadCustomers() {
    customers.value = await run(() => api.listManualCustomers());
    if (!customer.value) customerId.value = null;
  }
  async function select(id) {
    customerId.value = id;
    cart.value = [];
    await loadCart();
  }
  /** 고른 고객사를 고치거나, 고르지 않았으면 새로 만든다 */
  async function save(company) {
    const saved = await api.saveManualCustomer({ customer_id: customerId.value, company });
    customerId.value = saved.customer_id;
    await Promise.all([loadCustomers(), loadCart()]);
  }
  /** 다른 관리자가 담은 것도 알 수 있게 카트를 다시 읽고 견준다 */
  async function putInCart(order, confirm) {
    await loadCart();
    const same = cart.value.filter(i => i.product_id === order.product_id);
    if (same.length && !confirm) {
      const items = same.map(i => ({
        reg_nm: regFullNm(i.order.reg, i.order.use_kind),
        band: bandText(i.order),
        done_yn: 'N',
        reg_dt: i.reg_dt
      }));
      throw Object.assign(new Error('이미 담은 물질입니다.'), { code: 'CART_DUP', items });
    }
    await api.addManualCart({ customer_id: customerId.value, ...order });
    await loadCart();
  }
  async function remove(ids) {
    await run(() => api.removeManualCart({ customer_id: customerId.value, cart_item_ids: ids }));
    await loadCart();
  }
  return { customers, customerId, customer, cart, loadCart, loadCustomers, select, save, putInCart, remove };
}
