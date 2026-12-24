// 신청서에서 조건을 바꾸면 견적서를 다시 받게 하는 흐름 (FR-24, 2026-12-24)
import { computed, ref, watch } from 'vue';
import { api } from '@/api';
import { orderProduct } from '@/domain/docs-v2';
import { orderSig } from '@/domain/order';
import { closestOrder, sameOrder } from '@/domain/quoteChange';

const WAIT_MS = 300; // 숫자를 이어서 입력하는 동안은 기다림

/** material 물질, quoteInfo 기준 견적 정보, order 신청서의 지금 조건, blocked 견적·조건이 맞지 않아 비교할 수 없음, useBasis 기준 견적을 바꿔 넣는 함수 */
export function useRequote({ material, quoteInfo, order, blocked, useBasis }) {
  const next = ref(null); // 바꾼 조건을 오늘 가격으로 계산한 금액
  const product = computed(() => material.value && orderProduct(material.value));
  const quoted = computed(() => (quoteInfo.value && quoteInfo.value.conds) || []);
  const matched = computed(() => quoted.value.find(q => sameOrder(product.value, q, order.value)) || null);
  const base = computed(() => matched.value || closestOrder(product.value, quoted.value, order.value));
  const needed = computed(() => !!product.value && !blocked.value && !!base.value && !matched.value);
  // 정부수입인지는 신청서에서 고르지 않으므로 기존 견적서를 따름
  const wanted = computed(() => ({ ...order.value, opt: { ...order.value.opt, stamp: base.value?.opt.stamp } }));

  let turn = 0;
  async function refresh() {
    const mine = ++turn,
      product_id = material.value.id,
      stale = () => mine !== turn;
    // 바꾼 조건으로 받아 둔 견적서가 이미 있으면 다시 받지 않고 그 견적서를 기준으로 씀
    const found = await api.loadApplicationData({ product_id, ...order.value });
    if (stale()) return;
    const usable = !found.quote.none && !found.quote.expired;
    if (usable && found.quote.conds.some(q => sameOrder(product.value, q, order.value))) {
      await useBasis(found);
      return;
    }
    const amount = await api.previewAmount({ product_id, ...wanted.value });
    if (!stale()) next.value = amount.error ? null : amount;
  }
  let timer = 0;
  watch(
    () => (needed.value ? JSON.stringify(order.value) : ''),
    key => {
      clearTimeout(timer);
      turn++; // 앞서 보낸 계산은 버림
      next.value = null;
      if (key) timer = setTimeout(refresh, WAIT_MS);
    }
  );
  /** 발급 요청에 넣을 값: 화면에 보인 금액을 같이 보내 그 사이 가격이 바뀌었으면 서버가 멈춤 */
  const request = () => ({
    ...wanted.value,
    ...(next.value ? { expect: orderSig(next.value), shown_krw: next.value.krw } : {})
  });
  return { next, product, matched, base, needed, refresh, request };
}
