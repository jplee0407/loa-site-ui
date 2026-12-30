<template>
  <section class="page">
    <div class="wrap">
      <h1>마이페이지</h1>
      <div class="tabs" style="margin-top: -6px">
        <router-link class="on" to="/mypage">구매목록</router-link><router-link to="/myinquiries">문의 목록</router-link
        ><router-link to="/myinfo">내 정보</router-link>
      </div>
      <div v-if="waitCount" class="note" id="wait-note">
        📤 날인본을 올려야 할 구매신청이 <b>{{ waitCount }}건</b> 있습니다. 목록의 <b>[날인본 업로드]</b>를 누르면 바로
        올릴 수 있습니다.
      </div>
      <div class="panel subpanel">
        <div class="seg tabs" role="tablist" aria-label="구매목록 보기">
          <button :class="{ on: tab === 'buy' }" type="button" role="tab" @click="tab = 'buy'">구매 이력</button
          ><button :class="{ on: tab === 'quo' }" type="button" role="tab" @click="tab = 'quo'">견적 이력</button>
        </div>
        <div v-show="tab === 'buy'" class="tabpane" id="buy">
          <MockGrid
            :cols="bcols"
            :rows="apps"
            pager
            row-key="app_id"
            date-key="reg_dt"
            empty-text="구매 이력이 없습니다."
          >
            <template #c0="{ row }"
              ><span class="nw">{{ ymdhm(row.reg_dt) }}</span></template
            ><template #c1="{ row }"
              ><b class="nm1" style="--nmw: 200px" :title="row.product.name_ko">{{ row.product.name_ko }}</b
              ><small class="muted cas">{{ row.product.cas_no }}</small></template
            ><template #c2="{ row }"
              ><span class="nw">{{ regNm(row) }}</span></template
            ><template #c3="{ row }"
              ><span class="nw">{{ row.band }}</span></template
            ><template #c4="{ row }">{{ num(row.amount_krw) }}원</template>
            <template #c5="{ row }"
              ><button
                v-if="row.status_cd !== 'CANCELED' && !row.uploaded"
                class="btn sm primary"
                :data-upl="row.app_id"
                @click="up = row"
              >
                날인본 업로드</button
              ><span v-else class="tag" :class="stCls(row.status_cd)">{{ ST[row.status_cd] }}</span></template
            >
            <template #c6="{ row }"
              ><router-link class="btn sm ghost" :to="'/mypage/' + row.app_id">자세히</router-link
              ><button
                v-if="row.uploaded || row.status_cd === 'CANCELED'"
                class="btn sm ghost again"
                type="button"
                :data-again="row.app_id"
                :disabled="busy"
                @click="addAgain(row)"
              >
                다시 담기
              </button></template
            ></MockGrid
          >
        </div>
        <div v-show="tab === 'quo'" class="tabpane" id="quo">
          <MockGrid
            :cols="qcols"
            :rows="quotes"
            pager
            row-key="quote_id"
            date-key="issue_dt"
            empty-text="견적 이력이 없습니다."
          >
            <template #c0="{ row }"
              ><span class="nw">{{ ymdhm(row.issue_dt) }}</span></template
            >
            <template #c1="{ row }"
              ><b class="nm1" style="--nmw: 200px" :title="row.count > 1 ? row.items : row.name">{{ row.name }}</b
              ><span v-if="row.count > 1" class="more" :title="row.items"> 외 {{ row.count - 1 }}건</span
              ><small class="muted cas">{{ row.cas_no }}</small></template
            ><template #c2="{ row }"
              ><span class="nw">{{ regNm(row) }}</span></template
            ><template #c3="{ row }"
              ><span class="nw">{{ row.band }}</span></template
            ><template #c4="{ row }">{{ num(row.total_krw) }}원{{ row.alpha_yn === 'Y' ? ' + α' : '' }}</template
            ><template #c5="{ row }"
              ><a href="#" class="qno" title="견적서 보기" @click.prevent="view(row)">{{ row.quote_no }}</a></template
            ><template #c6="{ row }"
              ><span v-if="row.expired" class="tag no" :title="row.valid_until + '까지였습니다'">만료</span
              ><span v-else class="nw">{{ row.valid_until }}까지</span></template
            ></MockGrid
          >
        </div>
      </div>
    </div>
  </section>
  <UploadModal
    v-if="up"
    :app-id="up.app_id"
    :doc-no="up.doc_no"
    :name="up.product.name_ko"
    :band="up.band"
    @close="up = null"
    @done="
      doneAmt = up.bill_krw;
      up = null;
      done = true;
      load();
    "
  />
  <UploadDone v-if="done" :amount="doneAmt" @close="done = false" />
  <CartDup
    v-if="dup"
    :product="again.product"
    :items="dup"
    :busy="busy"
    @close="dup = null"
    @add="addAgain(again, true)"
  />
  <QuoteModal v-if="quote" :snapshot="quote" :expired="qExpired" @close="quote = null" />
</template>
<script setup>
import { ref, onMounted } from 'vue';
const doneAmt = ref(null); // 업로드 완료 창의 비용(참고, FR-82)
import MockGrid from '@/components/MockGrid.vue';
import UploadModal from '@/components/UploadModal.vue';
import UploadDone from '@/components/UploadDone.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import CartDup from '@/components/CartDup.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { useCartAdd } from '@/composables/cartAdd';
import { num, ymdhm, BUY_ST_NM as ST, buyStCls as stCls } from '@/domain/format';
const regNm = r => r.reg_full.replace(/\(톤수 상향[^)]*\)/, ''); // 옆의 톤수 칸에 '10~100톤 → 100~1,000톤'으로 보인다
// 핵심 칸만 보여 준다(12-25). 용도·문서번호는 [자세히], 견적 조건은 견적서에서 본다
const bcols = [
  { key: 'reg_dt', label: '신청일' },
  { label: '물질명', srv: 'name_ko', v: r => r.product.name_ko + ' ' + r.product.cas_no },
  { label: '등록 구분', srv: 'order', v: regNm },
  { label: '톤수', nosort: true, v: r => r.band },
  { key: 'amount_krw', label: '견적금액', cls: 'right' },
  { key: 'status_cd', label: '상태' },
  { label: '', nosort: true }
];
const qcols = [
  { key: 'issue_dt', label: '발행일' },
  { key: 'name', srv: 'products', label: '물질명', v: r => r.name + ' ' + r.cas_no },
  { label: '등록 구분', v: regNm },
  { label: '톤수', nosort: true, v: r => r.band },
  { key: 'total_krw', label: '견적금액', cls: 'right' },
  { key: 'quote_no', label: '견적번호' },
  { key: 'valid_until', label: '유효기간', v: r => (r.expired ? '만료 ' : '') + r.valid_until }
];
const tab = ref('buy'),
  apps = ref([]),
  quotes = ref([]),
  up = ref(null),
  done = ref(false),
  quote = ref(null),
  waitCount = ref(0); // 날인본을 올려야 할 건수
async function load() {
  apps.value = await api.listMyApplications();
  quotes.value = await api.listMyQuotes();
  waitCount.value = await api.countUploadWait();
}
// [다시 담기] (FR-29): 그 신청과 같은 조건으로 카트에 담는다. 금액은 지금 가격으로 새로 계산된다
const { busy, dup, addToCart } = useCartAdd();
const again = ref(null);
async function addAgain(row, confirm = false) {
  again.value = row;
  const order = orderOfApplication(await run(() => api.getApplication({ app_id: row.app_id })));
  if (await addToCart(order, confirm)) toast('견적 카트에 담았습니다.');
}
const orderOfApplication = a => ({
  product_id: a.product_id,
  reg: a.reg_cd,
  use_kind: a.use_kind_cd,
  from: a.from_band_no,
  band: a.band_no,
  uses: a.use_cnt,
  cu: a.cu_cd === 'O',
  con: a.cu_cnt ?? null,
  opt: { ...a.opt, stamp: a.opt.stamp ?? true } // 정부수입인지를 저장하지 않던 신청서(v0.80 전)는 기본값
});
const qExpired = ref(''); // 연 견적서가 만료면 그 마지막 날 (안내 띠)
async function view(r) {
  const q = await run(() => api.getQuote({ quote_no: r.quote_no }));
  qExpired.value = r.expired ? r.valid_until : '';
  quote.value = q.snapshot;
}
onMounted(load);
</script>
<style scoped>
.qno {
  color: var(--navy);
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}
.again {
  margin-left: 6px;
}
.more {
  margin-left: 3px;
  color: var(--navy);
  cursor: help;
}
.cas {
  display: block;
}
.nw {
  white-space: nowrap;
}
/* 휴대폰: 옆으로 밀지 않도록 구매건마다 한 칸(카드)으로 쌓는다. 상태는 오른쪽 위, 버튼은 맨 아래 */
@media (max-width: 600px) {
  #buy :deep(.grid),
  #buy :deep(.grid tbody) {
    display: block;
    min-width: 0;
  }
  #buy :deep(.grid thead) {
    display: none;
  }
  #buy :deep(.grid tbody tr) {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    padding: 14px;
  }
  #buy :deep(.grid tbody tr + tr) {
    border-top: 1px solid var(--line);
  }
  #buy :deep(.grid tbody td) {
    padding: 0;
    border: 0;
    text-align: left;
  }
  #buy :deep(.grid td.empty),
  #buy :deep(.grid td:nth-child(1)),
  #buy :deep(.grid td:nth-child(2)),
  #buy :deep(.grid td:nth-child(5)) {
    flex: 0 0 100%;
    min-width: 0;
  }
  #buy :deep(.grid td:nth-child(1):not(.empty)) {
    color: var(--muted);
    font-size: 13px;
  }
  #buy :deep(.grid td .nm1) {
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  #buy :deep(.grid td:nth-child(5)) {
    margin-bottom: 6px;
    font-size: 17px;
    font-weight: 700;
  }
  #buy :deep(.grid td:nth-child(6):has(.tag)) {
    position: absolute;
    top: 12px;
    right: 14px;
  }
  #buy .btn {
    padding: 9px 14px;
    font-size: 14px;
  }
}
</style>
