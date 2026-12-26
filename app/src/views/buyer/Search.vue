<template>
  <section class="page">
    <div class="wrap">
      <h1>검색 결과</h1>
      <SearchForm in-page />
      <p id="rcount" class="muted" style="margin: 4px 0 10px">
        {{ countText }}
      </p>
      <div id="results">
        <MockGrid :cols="cols" :rows="list" no-find row-key="_k" :empty-text="EMPTY_TEXT[state]">
          <template #c0="{ row }"
            ><span v-if="row.not_found" class="nf">{{ isCas(row.term) ? row.term : '' }}</span
            ><template v-else>{{ row.cas_no }}</template></template
          >
          <template #c1="{ row }"
            ><span v-if="row.not_found" class="nf">{{ isCas(row.term) ? '' : row.term }}</span
            ><span
              v-else
              class="nm1"
              style="--nmw: 420px"
              :title="row.name_ko + (row.name_en ? ' · ' + row.name_en : '')"
              ><b>{{ row.name_ko }}</b> <small class="muted">{{ row.name_en }}</small></span
            ></template
          >
          <template #c2="{ row }">{{ row.not_found ? '' : row.ke_no }}</template>
          <template #c3="{ row }">{{ row.not_found ? '' : BANDS[row.max_band] }}</template>
          <template #c4="{ row }"
            ><span v-if="row.not_found" class="nf-txt" :class="{ bad: row.cas_invalid }">{{
              row.cas_invalid ? 'CAS 번호를 확인해 주세요' : '검색 결과 없음'
            }}</span
            ><button v-else class="btn sm primary" @click="open(row)">상세 보기</button></template
          >
        </MockGrid>
      </div>
    </div>
  </section>
  <ProductDetail v-if="sel" :product-id="sel" @close="sel = null" />
</template>
<script setup>
import { ref, watch, computed } from 'vue';
import { useRoute } from 'vue-router';
import SearchForm from '@/components/SearchForm.vue';
import MockGrid from '@/components/MockGrid.vue';
import ProductDetail from '@/components/ProductDetail.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { BANDS } from '@/domain/format';
import { isCas } from '@/domain/search';
const route = useRoute();
const q = ref(''),
  list = ref([]),
  sel = ref(null),
  state = ref('done');
// 아직 찾는 중이거나 찾지 못한 것을 '결과 없음'으로 안내하지 않는다
const EMPTY_TEXT = {
  loading: '검색하고 있습니다…',
  failed: '검색하지 못했습니다. 잠시 뒤 다시 검색해 주세요.',
  done: '검색 결과가 없습니다. CAS 번호나 물질명을 다시 확인해 주세요.'
};
const found = computed(() => list.value.filter(r => !r.not_found).length),
  missing = computed(() => list.value.length - found.value);
const countText = computed(() => {
  if (!q.value || state.value !== 'done') return '';
  return `'${q.value}' 검색 결과 ${found.value}건` + (missing.value ? ` · 결과 없음 ${missing.value}건` : '');
});
const cols = [
  { key: 'cas_no', label: 'CAS 번호' },
  { key: 'name_ko', label: '화학물질명' },
  { key: 'ke_no', label: 'KE 번호' },
  { key: 'max_band', label: '최대 등록톤수' },
  { label: '', nosort: true, cls: 'right' }
];
let lastAsk = 0;
async function load() {
  const ask = ++lastAsk;
  sel.value = null;
  list.value = [];
  q.value = String(route.query.q || '').trim();
  state.value = q.value ? 'loading' : 'done';
  if (!q.value) return;
  const rows = await run(() => api.searchProducts({ q: q.value }));
  if (ask !== lastAsk) return; // 그사이 다시 검색했으면 늦게 온 답은 버린다
  state.value = rows ? 'done' : 'failed';
  list.value = (rows || []).map(r => ({ ...r, _k: r.not_found ? 'nf:' + r.term : r.product_id }));
}
function open(p) {
  sel.value = p.product_id;
}
watch(() => route.query.q, load, { immediate: true });
</script>
<style scoped>
.nf {
  color: #64748b;
}
.nf-txt {
  color: #94a3b8;
  font-size: 13px;
}
.nf-txt.bad {
  color: #c0392b;
}
</style>
