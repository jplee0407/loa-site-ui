<template>
  <section class="page">
    <div class="wrap">
      <h1>견적 카트</h1>
      <ul v-if="items.length" class="note note-list" id="cart-note">
        <li>여러 물질을 골라 <b>[통합 견적서]</b>로 한 장에, 또는 줄마다 <b>[견적서 받기]</b>로 받을 수 있습니다.</li>
        <li>견적서를 받으면 <b>[신청서 작성]</b>이 켜집니다. 참조권 구매신청서는 물질별로 작성합니다.</li>
        <li>견적금액은 원화·부가세 별도입니다. 신청을 마친 물질은 <b>마이페이지 구매 이력</b>으로 옮겨집니다.</li>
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
          ref="grid"
          :cols="cols"
          :rows="items"
          pager
          find-ph="물질명·CAS 번호로 찾기"
          row-key="cart_item_id"
          date-key="reg_dt"
        >
          <template #h0
            ><input
              type="checkbox"
              class="chk"
              id="chk-all"
              :checked="canCheck > 0 && checked.length === canCheck"
              :indeterminate.prop="checked.length > 0 && checked.length < canCheck"
              aria-label="전체 선택"
              title="전체 선택"
              @change="sel = toggleShown(shown, sel, $event.target.checked)"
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
            ><span class="nw">{{ ymdhm(row.reg_dt) }}</span></template
          >
          <template #c2="{ row }"
            ><b class="nm1" style="--nmw: 170px" :title="row.product.name_ko">{{ row.product.name_ko }}</b>
            <span class="cas"
              ><small class="muted">{{ row.product.cas_no }}</small></span
            ></template
          >
          <template #c3="{ row }"
            ><span class="nw">{{ regListNm(row.order.reg) }}</span></template
          >
          <template #c4="{ row }"
            ><span class="nw">{{ bandText(row.order) }}</span></template
          >
          <template #c5="{ row }">{{ row.order.uses }}개</template>
          <template #c6="{ row }"
            ><b>{{ amtTxt(row) }}</b></template
          >
          <template #c7="{ row }"
            ><div class="flow">
              <button v-if="bulk(row)" class="btn sm" type="button" :data-ask="row.cart_item_id" @click="asking = row">
                문의하기</button
              ><template v-else
                ><button
                  v-if="row.quote_no"
                  class="btn sm ghost"
                  type="button"
                  :data-quote-view="row.cart_item_id"
                  @click="viewQuote(row)"
                >
                  견적서 보기</button
                ><button
                  v-else
                  class="btn sm primary"
                  type="button"
                  :data-quote-one="row.cart_item_id"
                  title="이 줄 물질의 견적서만 발급합니다"
                  @click="issue([row], 'SINGLE')"
                >
                  견적서 받기</button
                ><span class="next" aria-hidden="true">→</span
                ><router-link v-if="row.quote_no" class="btn sm primary" :to="applyUrl(row)">신청서 작성</router-link
                ><button v-else class="btn sm" type="button" disabled title="견적서를 먼저 받아 주세요">
                  신청서 작성
                </button></template
              >
            </div></template
          >
          <template #c8="{ row }"
            ><button
              class="btn sm ghost del"
              type="button"
              aria-label="카트에서 삭제"
              title="카트에서 삭제"
              @click="delAsk = row"
            >
              ×
            </button></template
          >
        </MockGrid>
      </div>
      <div v-if="items.length" class="btns end" style="margin-top: 14px">
        <router-link class="btn ghost" to="/search">물질 더 찾기</router-link
        ><button class="btn primary" data-quote="all" @click="issue(checked, 'COMBINED')">통합 견적서</button>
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
  <Modal v-if="delAsk" title="견적 카트에서 삭제" @close="delAsk = null"
    ><div id="cart-del">
      <p>
        <b class="nm1" style="--nmw: 60%" :title="delAsk.product.name_ko">{{ delAsk.product.name_ko }}</b>
        <span class="muted"> CAS No. {{ delAsk.product.cas_no }} · {{ bandText(delAsk.order) }}</span>
      </p>
      <p>견적 카트에서 정말 삭제할까요?</p>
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
import { ref, computed, watch, onMounted } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import Modal from '@/components/Modal.vue';
import InquiryForm from '@/components/InquiryForm.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run, toast, errMsg } from '@/composables/ui';
import { rememberChecks, rememberedChecks } from '@/composables/cartChecks';
import { regListNm, bandText } from '@/domain/order';
import { checkedRows, firstSelection, quotableRows, toggleShown } from '@/domain/cartSelect';
import { num, ymdhm } from '@/domain/format';
const cols = [
  { label: '', nosort: true },
  { key: 'reg_dt', label: '담은 일시' },
  { label: '물질명', v: r => r.product.name_ko + ' ' + r.product.cas_no },
  { label: '등록 구분', v: r => regListNm(r.order.reg) },
  { label: '톤수', v: r => bandText(r.order) },
  { label: '용도 수', v: r => r.order.uses },
  { label: '견적금액', cls: 'right', v: r => (bulk(r) ? null : r.amount.krw) },
  { label: '', nosort: true },
  { label: '', nosort: true }
];
const items = ref([]),
  sel = ref([]),
  grid = ref(null),
  loaded = ref(false),
  quote = ref(null),
  asking = ref(null),
  delAsk = ref(null), // 삭제 확인
  changed = ref(null);
// 가격이 없는 구간은 금액·견적서·신청서 없이 별도 문의 (FR-16)
const bulk = r => !!r.error;
// 찾기·기간 조회로 걸러진 줄(다음 쪽 포함). 통합 견적서와 전체 선택은 이 줄에만 적용한다 (FR-71)
const shown = computed(() => grid.value?.visible || items.value),
  checked = computed(() => checkedRows(shown.value, sel.value)),
  canCheck = computed(() => quotableRows(shown.value).length);
const amtTxt = r => (bulk(r) ? '별도 문의' : num(r.amount.krw) + '원'); // 관리자 가격·저장된 환율 기준 (견적서 발급 금액과 같음)
async function load() {
  items.value = (await api.loadCart()).sort((a, b) => b.cart_item_id - a.cart_item_id); // 최근에 담은 것이 위 (12-23)
  sel.value = loaded.value
    ? checkedRows(items.value, sel.value).map(i => i.cart_item_id)
    : firstSelection(items.value, rememberedChecks());
  loaded.value = true;
}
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
      items: l.map(i => ({
        product_id: i.product_id,
        ...i.order,
        expect: i.expect,
        shown_krw: i.amount.krw
      }))
    });
    quote.value = r.snapshot;
    const issued = l.map(i => i.cart_item_id);
    sel.value = sel.value.filter(id => !issued.includes(id)); // 견적서를 낸 물질은 체크를 푼다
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
const applyUrl = r => '/application?' + (r.open_app_id ? 'app=' + r.open_app_id : 'cart=' + r.cart_item_id);
async function viewQuote(row) {
  quote.value = (await run(() => api.getQuote({ quote_no: row.quote_no }))).snapshot;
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
watch(sel, rememberChecks); // 다른 화면에 다녀와도 그대로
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
.cas {
  display: flex;
  align-items: center;
  gap: 6px;
}
.del {
  padding: 0 9px;
  font-size: 17px;
  line-height: 1;
}
.flow {
  display: flex;
  align-items: center;
  gap: 8px;
}
.next {
  color: var(--navy);
  font-weight: 700;
}
/* 휴대폰: 표를 옆으로 밀지 않도록 물질마다 한 칸(카드)으로 쌓는다. 버튼은 물질명 아래 */
@media (max-width: 600px) {
  #cart :deep(.grid),
  #cart :deep(.grid tbody) {
    display: block;
    min-width: 0;
  }
  #cart :deep(.grid thead),
  #cart :deep(.grid thead tr) {
    display: block;
  }
  #cart :deep(.grid th) {
    display: none;
  }
  #cart :deep(.grid th:first-child) {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
  }
  #cart :deep(.grid th:first-child)::after {
    content: '전체 선택';
  }
  #cart :deep(.grid tbody tr) {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    padding: 14px 52px;
    border-top: 1px solid var(--line);
  }
  #cart :deep(.grid tbody td) {
    padding: 0;
    border: 0;
    text-align: left;
  }
  /* 선택은 왼쪽 위, 삭제는 오른쪽 위 */
  #cart :deep(.grid tbody td:first-child:not(.empty)) {
    position: absolute;
    top: 16px;
    left: 14px;
  }
  #cart :deep(.grid tbody td:nth-child(9)) {
    position: absolute;
    top: 14px;
    right: 14px;
  }
  /* 물질명·금액·버튼은 한 줄씩, 등록 구분·톤수·용도 수는 한 줄에 이어서(길면 다음 줄로) */
  #cart :deep(.grid td.empty),
  #cart :deep(.grid td:nth-child(2)),
  #cart :deep(.grid td:nth-child(3)),
  #cart :deep(.grid td:nth-child(7)) {
    flex: 0 0 100%;
    min-width: 0;
  }
  #cart :deep(.grid td:nth-child(2)) {
    color: var(--muted);
    font-size: 13px;
  }
  #cart :deep(.grid td .nm1) {
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  #cart :deep(.grid td:nth-child(6))::before {
    content: '용도 ';
  }
  #cart :deep(.grid td:nth-child(7)) {
    font-size: 17px;
  }
  #cart :deep(.grid td:nth-child(8)) {
    flex: 0 0 calc(100% + 38px);
    margin: 6px -38px 0 0;
  }
  #cart .flow .btn {
    padding: 9px 14px;
    font-size: 14px;
  }
}
</style>
