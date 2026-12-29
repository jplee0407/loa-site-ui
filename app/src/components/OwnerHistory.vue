<!-- 담당자 이력 창 (FR-36): 상품 수정 화면의 실무 담당자 옆. 숫자를 누르면 아래에 그 기간의 목록이 열린다 -->
<template>
  <Modal title="담당자 이력" wide @close="$emit('close')">
    <p class="muted lead">이 상품을 맡았던 담당자와, 맡은 기간에 들어온 업무입니다. 숫자를 누르면 목록이 열립니다.</p>
    <table class="grid mini" id="owner-hist">
      <thead>
        <tr>
          <th>담당자</th>
          <th>팀</th>
          <th>맡은 기간</th>
          <th v-for="k in KINDS" :key="k.kind" class="right">{{ k.name }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in terms" :key="t.hist_id" :class="{ now: opened && opened.term === t }">
          <td>
            <b>{{ t.admin_nm }}</b>
          </td>
          <td>{{ t.dept_nm || '-' }}</td>
          <td>{{ ymd(t.start_dt) }} ~ {{ t.end_dt ? ymd(t.end_dt) : '현재' }}</td>
          <td v-for="k in KINDS" :key="k.kind" class="right">
            <button
              v-if="t[k.count]"
              type="button"
              class="link sm-link"
              :data-works="k.kind"
              :aria-expanded="isOpened(t, k)"
              @click="open(t, k)"
            >
              {{ num(t[k.count]) }}건</button
            ><span v-else class="muted">0건</span>
          </td>
        </tr>
        <tr v-if="terms && !terms.length">
          <td colspan="6" class="muted">지정된 담당자가 없습니다.</td>
        </tr>
      </tbody>
    </table>
    <p class="muted note-since">
      맡은 기간은 이 기능을 적용한 날부터 저장됩니다. 구매는 날인본을 처음 올린 날 기준이고 나중에 취소한 건도 셉니다.
    </p>
    <section v-if="opened" id="owner-works">
      <h3>{{ opened.term.admin_nm }} · {{ opened.kind.name }} 목록</h3>
      <MockGrid :key="gridKey" :cols="opened.kind.cols" :rows="works" pager :page-size="10" no-find>
        <template #c1="{ row }"
          ><template v-if="opened.kind.kind === 'QUOTE'"
            ><span class="tag" :class="row.how_cd === 'MANUAL' ? 'wait' : 'blue'">{{
              row.how_cd === 'MANUAL' ? '수기' : '시스템'
            }}</span></template
          ><router-link v-else-if="row.app_id" :to="'/admin/requests/' + row.app_id">{{ row.doc_no }}</router-link
          ><template v-else>{{ row.company_nm }}</template></template
        >
      </MockGrid>
    </section>
    <template #foot><button class="btn ghost" @click="$emit('close')">닫기</button></template>
  </Modal>
</template>
<script setup>
import { computed, onMounted, ref, shallowRef } from 'vue';
import Modal from './Modal.vue';
import MockGrid from './MockGrid.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { num, REQ_ST_NM, ymdhm } from '@/domain/format';
import { bandText, regListNm } from '@/domain/order';

const props = defineProps({ productId: { type: Number, required: true } });
defineEmits(['close']);

const ymd = dt => dt.slice(0, 10);
const band = r => bandText({ reg: r.from_band_no == null ? null : 'UP', from: r.from_band_no, band: r.band_no });
const order = r => regListNm(r.reg_cd) + ' ' + band(r) + (r.line_cnt > 1 ? ` 외 ${r.line_cnt - 1}줄` : '');
const columns = list => list.map(([label, v]) => ({ label, v, nosort: true }));
const DATE = ['일시', r => ymdhm(r.work_dt)],
  COMPANY = ['업체명', r => r.company_nm];
const KINDS = [
  {
    kind: 'QUOTE',
    name: '견적',
    count: 'quote_cnt',
    cols: columns([DATE, ['발급 방법', r => r.how_cd], COMPANY, ['등록 구분·톤수', order], ['견적번호', r => r.doc_no]])
  },
  { kind: 'INQUIRY', name: '문의', count: 'inquiry_cnt', cols: columns([DATE, COMPANY, ['톤수', band]]) },
  {
    kind: 'ORDER',
    name: '구매',
    count: 'order_cnt',
    cols: columns([
      DATE,
      ['문서번호', r => r.doc_no],
      COMPANY,
      ['등록 구분·톤수', order],
      ['상태', r => REQ_ST_NM[r.status_cd]]
    ])
  }
];

const terms = ref(null),
  opened = shallowRef(null), // { term, kind }
  works = shallowRef([]);
const isOpened = (term, kind) => !!opened.value && opened.value.term === term && opened.value.kind === kind;
const gridKey = computed(() => opened.value.term.hist_id + opened.value.kind.kind);

async function open(term, kind) {
  works.value = await run(() => api.listOwnerWorks({ hist_id: term.hist_id, kind: kind.kind }));
  opened.value = { term, kind };
}
onMounted(async () => {
  terms.value = await run(() => api.listOwnerHistory({ product_id: props.productId }));
});
</script>
<style scoped>
.lead {
  margin: 0 0 10px;
  font-size: 13px;
}
.note-since {
  margin: 8px 0 0;
  font-size: 12.5px;
}
.right {
  text-align: right;
}
.now td {
  background: #eff6ff;
}
#owner-works h3 {
  margin: 18px 0 8px;
  font-size: 15px;
}
</style>
