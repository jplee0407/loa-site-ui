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
            <template #c0="{ row }">{{ ymd(row.reg_dt) }}</template><template #c1="{ row }"
              ><span style="white-space: nowrap">{{ row.product.cas_no }}</span></template
            >
            <template #c2="{ row }"
              ><span class="nm1" :title="row.product.name_ko">{{ row.product.name_ko }}</span></template
            ><template #c3="{ row }"
              >{{ row.reg_full }}<br /><span style="white-space: nowrap">{{ row.band }}</span></template
            ><template #c4="{ row }">용도 {{ row.uses }}개 · 소비자 {{ row.cu }}</template
            ><template #c5="{ row }">{{ num(row.amount_krw) }}원</template>
            <template #c6="{ row }"
              ><span class="tag" :class="stCls(row.status_cd)">{{ ST[row.status_cd] }}</span></template
            >
            <template #c7="{ row }"
              ><span v-if="row.status_cd === 'CANCELED'" class="muted">-</span
              ><span v-else-if="row.uploaded" class="tag ok">업로드 완료</span
              ><button v-else class="btn sm primary" :data-upl="row.app_id" @click="up = row">
                날인본 업로드
              </button></template
            >
            <template #c8="{ row }"
              ><span v-if="row.doc_no">{{ row.doc_no }}</span
              ><span v-else class="muted">PDF 발급 전</span></template
            >
            <template #c9="{ row }"
              ><router-link class="btn sm ghost" :to="'/mypage/' + row.app_id">자세히</router-link></template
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
            <template #c0="{ row }">{{ ymd(row.issue_dt) }}</template>
            <template #c1="{ row }"
              ><span style="white-space: nowrap" :title="row.count > 1 ? row.items : ''"
                >{{ row.cas_no
                }}<b v-if="row.count > 1" class="more" :aria-label="'외 ' + (row.count - 1) + '개 물질'">…</b></span
              ></template
            >
            <template #c2="{ row }"
              ><span class="nm1" :title="row.count > 1 ? row.items : row.name">{{ row.name }}</span></template
            ><template #c5="{ row }">{{ num(row.total_krw) }}원{{ row.alpha_yn === 'Y' ? ' + α' : '' }}</template
            ><template #c3="{ row }"
              >{{ row.reg_full }}<br /><span style="white-space: nowrap">{{ row.band }}</span></template
            ><template #c4="{ row }">용도 {{ row.uses }}개 · 소비자 {{ row.cu }}</template
            ><template #c8="{ row }"
              ><span v-if="row.expired" class="tag no" :title="row.valid_until + '까지였습니다'">만료</span
              ><span v-else>{{ row.valid_until }}까지</span></template
            >
            <template #c6="{ row }"
              ><a href="#" class="qno" title="견적서 보기" @click.prevent="view(row)">{{ row.quote_no }}</a></template
            ><template #c7="{ row }">{{ row.kind_cd === 'COMBINED' ? '통합' : '개별' }}</template></MockGrid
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
  <QuoteModal v-if="quote" :snapshot="quote" :expired="qExpired" @close="quote = null" />
</template>
<script setup>
import { ref, onMounted } from 'vue';
const doneAmt = ref(null); // 업로드 완료 창의 비용(참고, FR-82)
import MockGrid from '@/components/MockGrid.vue';
import UploadModal from '@/components/UploadModal.vue';
import UploadDone from '@/components/UploadDone.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { num, ymd, BUY_ST_NM as ST, buyStCls as stCls } from '@/domain/format';
// 칸 순서(12-21): 신청일·CAS·물질명·등록 구분·톤수, 용도·견적금액·상태·날인본·문서번호·자세히 / 견적 이력: 발행일·CAS·물질명·등록 구분·톤수, 용도·견적금액·견적번호·구분
const bcols = [
  { key: 'reg_dt', label: '신청일' },
  { label: 'CAS', srv: 'cas_no', v: r => r.product.cas_no },
  { label: '물질명', srv: 'name_ko', v: r => r.product.name_ko },
  { label: '등록 구분·톤수', srv: 'order', v: r => r.reg_full + ' ' + r.band },
  { key: 'uses', label: '용도' },
  { key: 'amount_krw', label: '견적금액', cls: 'right' },
  { key: 'status_cd', label: '상태' },
  { label: '날인본', v: r => (r.uploaded ? 1 : 0) },
  { key: 'doc_no', label: '문서번호' },
  { label: '', nosort: true }
];
const qcols = [
  { key: 'issue_dt', label: '발행일' },
  { key: 'cas_no', srv: 'cas', label: 'CAS' },
  { key: 'name', srv: 'products', label: '물질명' },
  { label: '등록 구분·톤수', v: r => r.reg_full + ' ' + r.band },
  { key: 'uses', label: '용도' },
  { key: 'total_krw', label: '견적금액', cls: 'right' },
  { key: 'quote_no', label: '견적번호' },
  { key: 'kind_cd', label: '구분' },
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
.more {
  margin-left: 3px;
  color: var(--navy);
  cursor: help;
}
</style>
