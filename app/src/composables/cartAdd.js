// 견적 카트에 담기 (FR-14, FR-29): 물질 상세와 구매 이력의 [다시 담기]가 같이 씀. 관리자의 수기 발급은 담는 곳(put)만 다르다
import { ref } from 'vue';
import { api } from '@/api';
import { toast, errMsg } from './ui';
import { rememberAdded } from './cartChecks';

async function putInMyCart(order, confirm) {
  const { cart_item_id } = await api.addCart({ ...order, confirm });
  rememberAdded(cart_item_id);
  window.dispatchEvent(new Event('cart-changed'));
}

/** @param {(order: any, confirm: boolean) => Promise<void>} [put] 담는 일. 같은 물질이 있으면 code가 CART_DUP인 오류를 낸다 */
export function useCartAdd(put = putInMyCart) {
  const busy = ref(false),
    dup = ref(null); // 이미 담았거나 신청한 줄. 있으면 CartDup 창으로 묻는다
  /** 담았으면 true. 같은 물질이 있으면 담지 않고 dup을 채운다. confirm이면 묻지 않고 담는다 */
  async function addToCart(order, confirm = false) {
    busy.value = true;
    try {
      await put(order, confirm);
      dup.value = null;
      return true;
    } catch (e) {
      if (e.code === 'CART_DUP') dup.value = e.items || [];
      else toast(errMsg(e), true);
      return false;
    } finally {
      busy.value = false;
    }
  }
  return { busy, dup, addToCart };
}
