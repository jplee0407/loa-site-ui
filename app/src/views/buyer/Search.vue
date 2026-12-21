<template>
  <section class="page">
    <div class="wrap">
      <h1>검색 결과</h1>
      <SearchForm in-page />
      <p id="rcount" class="muted" style="margin: 4px 0 10px">
        {{ q ? "'" + q + "' 검색 결과 " + found + '건' + (missing ? ' · 결과 없음 ' + missing + '건' : '') : '' }}
      </p>
      <div id="results">
        <MockGrid
          :cols="cols"
          :rows="list"
          no-find
          row-key="_k"
          empty-text="검색 결과가 없습니다. CAS 번호나 물질명을 다시 확인해 주세요."
        >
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
  sel = ref(null);
const found = computed(() => list.value.filter(r => !r.not_found).length),
  missing = computed(() => list.value.length - found.value);
const cols = [
  { key: 'cas_no', label: 'CAS 번호' },
  { key: 'name_ko', label: '화학물질명' },
  { key: 'ke_no', label: 'KE 번호' },
  { key: 'max_band', label: '최대 등록톤수' },
  { label: '', nosort: true, cls: 'right' }
];
async function load() {
  sel.value = null;
  q.value = String(route.query.q || '').trim();
  list.value = q.value
    ? ((await run(() => api.searchProducts({ q: q.value }))) || []).map(r => ({
        ...r,
        _k: r.not_found ? 'nf:' + r.term : r.product_id
      }))
    : [];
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
