<template>
  <section class="page">
    <div class="wrap">
      <h1>견적 카트</h1>
      <ul v-if="items.length" class="note note-list" id="cart-note">
        <li>여러 물질을 골라 <b>[통합 견적서]</b>로 한 장에, 또는 줄마다 <b>[개별 견적서]</b>로 받을 수 있습니다.</li>
        <li v-if="onlyNew">방금 담은 물질만 선택되어 있습니다. 모두 고르려면 표 왼쪽 위 네모를 누르세요.</li>
        <li>참조권 구매신청서는 물질별로 작성하며, 같은 물질도 다시 신청할 수 있습니다.</li>
        <li>견적금액은 원화·부가세 별도입니다. 신청을 마친 품목은 <b>신청 완료</b>로 표시됩니다.</li>
        <li>금액이 <b>별도 문의</b>인 품목은 견적서 대신 <b>[문의하기]</b>로 진행합니다.</li>
      </ul>
      <div id="cart">
        <div v-if="loaded && !items.length" class="cart-empty" id="cart-empty">
          <svg
            width="56"
            height="56"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 4h2.2l2.3 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2L21 8H6.1" />
            <circle cx="9.6" cy="20" r="1.3" />
            <circle cx="17" cy="20" r="1.3" />
          </svg>
          <h2>견적 카트가 비어 있습니다</h2>
          <p>물질명이나 CAS 번호로 검색해 견적받을 물질을 담아 주세요.</p>
          <div class="btns">
            <router-link class="btn primary" to="/search">물질 검색하기</router-link
            ><router-link class="btn ghost" to="/mypage">구매 이력 보기</router-link>
          </div>
        </div>
        <MockGrid
          v-else-if="loaded"
          :cols="cols"
          :rows="items"
          pager
          find-ph="물질명·CAS 번호로 찾기"
          row-key="cart_item_id"
          :freeze="3"
          :date-key="[{ key: 'reg_dt', label: '담은 날짜' }]"
        >
          <template #h0
            ><input
              type="checkbox"
              class="chk"
              id="chk-all"
              :checked="quotable.length > 0 && sel.length === quotable.length"
              :indeterminate.prop="sel.length > 0 && sel.length < quotable.length"
              aria-label="전체 선택"
              title="전체 선택"
              @change="sel = $event.target.checked ? quotable.map(i => i.cart_item_id) : []"
          /></template>
          <template #c0="{ row }"
            ><input
              v-if="!bulk(row)"
              type="checkbox"
              class="chk"
              :value="row.cart_item_id"
              v-model="sel"
              aria-label="선택"
          /></template>
          <template #c1="{ row }"
            ><span class="nw">{{ ymdhm(row.reg_dt).slice(0, 10) }}</span
            ><br /><small class="muted">{{ ymdhm(row.reg_dt).slice(11) }}</small></template
          >
          <template #c2="{ row }"
            ><span style="white-space: nowrap">{{ row.product.cas_no }}</span></template
          >
          <template #c3="{ row }"
            ><b class="nm1" style="--nmw: 140px" :title="row.product.name_ko">{{ row.product.name_ko }}</b>
            <span
              v-if="row.done_yn === 'Y'"
              class="tag ok"
              title="날인본을 올려 접수된 품목입니다. 필요하지 않으면 삭제해 주세요."
              >신청 완료</span
            ></template
          >
          <template #c4="{ row }"
            ><b class="nw">{{ regFullNm(row.order.reg) }}</b
            ><br /><span class="nw">{{ bandText(row.order) }}</span></template
          >
          <template #c5="{ row }"
            ><span class="nw">용도 {{ row.order.uses }}개 · 소비자 {{ cuText(row.order.cu) }}</span
            ><br /><small class="optx">{{ optText(row.order) }}</small></template
          >
          <template #c6="{ row }"
            ><b>{{ amtTxt(row) }}</b></template
          >
          <template #c7="{ row }"
            ><button v-if="bulk(row)" class="btn sm" type="button" :data-ask="row.cart_item_id" @click="asking = row">
              문의하기</button
            ><button
              v-else
              class="btn sm btn-quote"
              type="button"
              :data-quote-one="row.cart_item_id"
              title="이 줄 물질의 견적서만 발급합니다"
              @click="issue([row], 'SINGLE')"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h5" /></svg
              >개별 견적서
            </button></template
          >
          <template #c8="{ row }"
            ><router-link
              v-if="!bulk(row)"
              class="btn sm"
              :to="row.open_app_id ? '/application?app=' + row.open_app_id : '/application?cart=' + row.cart_item_id"
              >참조권 구매신청서 작성</router-link
            ></template
          >
          <template #c9="{ row }"
            ><button class="btn sm ghost" @click="row.done_yn === 'Y' ? (delAsk = row) : del(row)">
              삭제
            </button></template
          >
        </MockGrid>
      </div>
      <div v-if="items.length" class="btns end" style="margin-top: 14px">
        <router-link class="btn ghost" to="/search">물질 더 찾기</router-link
        ><button class="btn primary" data-quote="all" @click="issue(selected(), 'COMBINED')">통합 견적서</button>
      </div>
    </div>
  </section>
  <Modal v-if="changed" title="가격이 변경되었습니다" @close="cancelChange">
    <div id="price-changed">
      <p style="margin: 0 0 10px">화면을 연 뒤 관리자가 가격을 바꿨습니다. 아래 바뀐 금액으로 견적서를 발급합니다.</p>
      <table class="grid">
        <thead>
          <tr>
            <th>물질</th>
            <th class="right">화면에 보이던 금액</th>
            <th class="right">바뀐 금액</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in changed.list" :key="c.product_id">
            <td>
              <b class="nm1" :title="c.name">{{ c.name }}</b> <small class="muted">{{ c.cas }}</small>
            </td>
            <td class="right muted" style="text-decoration: line-through">
              {{ c.before == null ? '-' : num(c.before) + '원' }}
            </td>
            <td class="right">
              <b>{{ num(c.after) }}원</b>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" style="font-size: 12px; margin: 8px 0 0">
        부가세 별도 · 환율만 바뀐 경우에는 이 안내가 나오지 않습니다.
      </p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="cancelChange">취소</button
      ><button class="btn primary" id="price-accept" @click="acceptChange">바뀐 금액으로 발급</button></template
    >
  </Modal>
  <Modal v-if="delAsk" title="신청이 완료된 물질입니다" @close="delAsk = null"
    ><div id="cart-del">
      <p>
        <b class="nm1" style="--nmw: 60%" :title="delAsk.product.name_ko">{{ delAsk.product.name_ko }}</b>
        <span class="muted"> CAS No. {{ delAsk.product.cas_no }} · {{ bandText(delAsk.order) }}</span>
      </p>
      <p>날인한 구매신청서를 이미 올린 물질입니다. 견적 카트에서 삭제할까요?</p>
      <p class="note">
        카트에서만 지워지고 <b>신청은 취소되지 않습니다.</b> 신청 내용은 <b>[마이페이지] → 구매 이력</b>에서 확인할 수
        있습니다.
      </p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="delAsk = null">취소</button
      ><button
        class="btn danger"
        id="cart-del-ok"
        @click="
          del(delAsk);
          delAsk = null;
        "
      >
        카트에서 삭제
      </button></template
    ></Modal
  >
  <InquiryForm
    v-if="asking"
    :product="asking.product"
    :band="asking.band_no"
    :reg="asking.order.reg"
    :from="asking.order.from"
    @close="asking = null"
  />
  <QuoteModal v-if="quote" :snapshot="quote" @close="quote = null" />
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import Modal from '@/components/Modal.vue';
import InquiryForm from '@/components/InquiryForm.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run, toast, errMsg } from '@/composables/ui';
import { justAddedIds } from '@/composables/justAdded';
import { docs } from '@/domain/docs';
import { orderProduct, pricesOf } from '@/domain/docs-v2';
import { orderError, orderSig, regFullNm, bandText, cuText, optText } from '@/domain/order';
import { num, ymdhm } from '@/domain/format';
const cols = [
  { label: '', nosort: true },
  { key: 'reg_dt', label: '담은 일시' },
  { label: 'CAS', v: r => r.product.cas_no },
  { label: '물질명', v: r => r.product.name_ko },
  { label: '등록 구분·톤수', v: r => regFullNm(r.order.reg) + ' ' + bandText(r.order) },
  { label: '용도·선택 항목', v: r => '용도 ' + r.order.uses + '개 ' + optText(r.order) },
  { label: '견적금액', cls: 'right', v: r => (bulk(r) ? null : amt(r).krw) },
  { label: '', nosort: true },
  { label: '', nosort: true },
  { label: '', nosort: true }
];
const items = ref([]),
  sel = ref([]),
  loaded = ref(false),
  onlyNew = ref(false), // 방금 담은 물질만 골라 둔 상태(안내 문구용)
  quote = ref(null),
  asking = ref(null),
  delAsk = ref(null), // 신청 완료한 물질 삭제 확인 (12-23)
  changed = ref(null);
let D = null;
// 가격이 없는 구간은 금액·견적서·신청서 없이 별도 문의 (FR-16)
const bulk = r => {
  const m = D_m(r.product_id);
  return !m || !!orderError(orderProduct(m), pricesOf(m), r.order);
};
const quotable = computed(() => items.value.filter(i => !bulk(i)));
const amt = r => D.calcOrder(D_m(r.product_id), r.order); // 관리자 가격·저장된 환율 기준 (견적서 발급 금액과 같음)
function D_m(id) {
  return data.products.find(p => p.id === id);
}
const amtTxt = r => (bulk(r) ? '별도 문의' : num(amt(r).krw) + '원');
let data = null;
// 처음 열 때의 선택: 방금 담은 물질만, 없으면 전체 (FR-16)
function firstSelection() {
  const all = quotable.value.map(i => i.cart_item_id),
    added = justAddedIds().filter(id => all.includes(id));
  onlyNew.value = added.length > 0 && added.length < all.length;
  return added.length ? added : all;
}
async function load() {
  data = await api.loadDocData({});
  D = docs(data);
  items.value = (await api.listCart()).sort((a, b) => b.cart_item_id - a.cart_item_id); // 최근에 담은 것이 위 (12-23)
  sel.value = loaded.value ? sel.value.filter(id => quotable.value.some(i => i.cart_item_id === id)) : firstSelection();
  loaded.value = true;
}
const selected = () => items.value.filter(i => sel.value.includes(i.cart_item_id));
// 발급: 화면에 보이는 금액(환율 뺀 비교값)을 같이 보내고, 관리자가 가격을 바꿨으면 서버가 멈추고 알려 줌 (FR-17)
async function issue(list, kind) {
  const l = [...list].sort((a, b) => a.cart_item_id - b.cart_item_id); // 견적서에는 담은 순서대로
  if (!l.length) {
    toast('견적서를 발급할 물질을 선택해 주세요.');
    return;
  }
  try {
    const r = await api.issueQuote({
      kind,
      items: l.map(i => {
        const c = amt(i);
        return {
          product_id: i.product_id,
          ...i.order,
          expect: orderSig(c),
          shown_krw: c.krw
        };
      })
    });
    quote.value = r.snapshot;
    load();
  } catch (e) {
    // 목록 금액도 발급 시점 값으로 다시 읽음
    if (e.code === 'PRICE_CHANGED') {
      changed.value = { list: e.changes, ids: l.map(i => i.cart_item_id), kind };
      return;
    }
    toast(errMsg(e), true);
  }
}
async function acceptChange() {
  const c = changed.value;
  changed.value = null;
  await load();
  await issue(
    items.value.filter(i => c.ids.includes(i.cart_item_id)),
    c.kind
  );
}
async function cancelChange() {
  changed.value = null;
  await load();
  toast('변경된 금액으로 목록을 갱신했습니다.');
}
async function del(r) {
  await run(() => api.removeCart({ cart_item_ids: [r.cart_item_id] }));
  window.dispatchEvent(new Event('cart-changed'));
  await load();
}
onMounted(load);
</script>
<style scoped>
.cart-empty {
  text-align: center;
  padding: 56px 20px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: linear-gradient(180deg, var(--tint), #fff 70%);
}
.cart-empty svg {
  color: var(--navy);
  opacity: 0.75;
}
.cart-empty h2 {
  margin: 12px 0 6px;
  font-size: 20px;
}
.cart-empty p {
  margin: 0 0 20px;
  color: var(--muted);
}
.cart-empty .btns {
  justify-content: center;
}
.nw {
  white-space: nowrap;
}
.optx {
  display: inline-block;
  max-width: 170px;
  white-space: normal;
  color: var(--muted);
}
</style>
