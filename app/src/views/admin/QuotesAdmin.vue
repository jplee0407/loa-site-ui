<template>
  <h1>견적서 발급이력</h1>
  <div id="g">
    <AgList
      :cols="cols"
      :rows="list"
      pager
      :filter="flt"
      :query="query"
      row-key="quote_no"
      date-key="issue_dt"
      :shrink-min="110"
    >
      <template #tools
        ><input class="field" id="f-cas" v-model="cas" placeholder="CAS 번호" /><label
          class="check"
          style="align-items: center"
          ><input type="checkbox" class="mine" v-model="mine" /> 내 담당만</label
        ></template
      >
      <template #c0="{ row }">{{ ymdhm(row.issue_dt) }}</template><template #c3="{ row }"
        ><span class="nm1" :title="row.cas">{{ row.cas.split(' ').join(', ') }}</span></template
      >
      <template #c6="{ row }">{{ num(row.total_krw) }}원{{ row.alpha_yn === 'Y' ? ' + α' : '' }}</template>
      <template #c7="{ row }"
        ><a href="#" class="qno" :data-qno="row.quote_no" @click.prevent="re(row)">{{ row.quote_no }}</a></template
      ></AgList
    >
  </div>
  <QuoteModal v-if="snap" :snapshot="snap" title="견적서 보기" @close="snap = null" />
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { num, ymdhm } from '@/domain/format';
const { me } = useAdmin();
// 칸 순서 (12-21): 발행일, 업체명, 담당자, CAS, 물질명, 등록 구분·톤수·용도, 금액 + 견적번호(누르면 견적서 다시 보기). 수기 발급은 수기 발급 메뉴에서만 본다 (12-31)
const cols = [
  { key: 'issue_dt', label: '발행일', keep: true },
  { key: 'company', label: '업체명' },
  { key: 'buyer', label: '담당자' },
  { key: 'cas', label: 'CAS' },
  { key: 'products', label: '물질명', nm: true },
  { key: 'orders', label: '등록 구분·톤수·용도' },
  { key: 'total_krw', label: '금액', cls: 'right' },
  { key: 'quote_no', label: '견적번호', keep: true }
];
const list = ref([]),
  cas = ref(''),
  mine = ref(false),
  snap = ref(null);
const flt = r => (!cas.value || r.cas.includes(cas.value.trim())) && (!mine.value || r.owner_ids.includes(me.value.id));
const query = computed(() => ({ mine: mine.value, has: { cas: cas.value } })); // 서버 목록일 때 같은 조건
async function re(r) {
  snap.value = (await run(() => api.getQuote({ quote_no: r.quote_no }))).snapshot;
}
onMounted(async () => {
  list.value = await api.listQuotesAdmin();
});
</script>
<style scoped>
.qno {
  color: var(--navy);
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}
</style>
