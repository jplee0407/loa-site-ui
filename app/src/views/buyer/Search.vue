<template>
  <section class="page"><div class="wrap">
    <h1>검색 결과</h1>
    <SearchForm in-page />
    <p id="rcount" class="muted" style="margin:4px 0 10px">{{ q ? "'" + q + "' 검색 결과 " + list.length + '건' : '' }}</p>
    <div id="results"><MockGrid :cols="cols" :rows="list" no-find row-key="product_id" empty-text="검색 결과가 없습니다. CAS 번호나 물질명을 다시 확인해 주세요.">
      <template #c0="{ row }"><b>{{ row.name_ko }}</b> <small class="muted">{{ row.name_en }}</small></template>
      <template #c3="{ row }">{{ BANDS[row.max_band] }}</template>
      <template #c4="{ row }"><button class="btn sm primary" @click="open(row)">상세 보기</button></template>
    </MockGrid></div>
  </div></section>
  <ProductDetail v-if="sel" :product-id="sel" @close="sel = null" />
</template>
<script setup>
import { ref, watch } from 'vue'; import { useRoute } from 'vue-router';
import SearchForm from '@/components/SearchForm.vue'; import MockGrid from '@/components/MockGrid.vue'; import ProductDetail from '@/components/ProductDetail.vue';
import { api } from '@/api'; import { run } from '@/composables/ui'; import { BANDS } from '@/domain/format';
const route = useRoute(); const q = ref(''), list = ref([]), sel = ref(null);
const cols = [{ key: 'name_ko', label: '화학물질명' }, { key: 'cas_no', label: 'CAS 번호' }, { key: 'ke_no', label: 'KE 번호' }, { key: 'max_band', label: '최대 등록톤수' }, { label: '', nosort: true, cls: 'right' }];
async function load() { sel.value = null; q.value = String(route.query.q || '').trim(); list.value = q.value ? await run(() => api.searchProducts({ q: q.value })) : []; }
function open(p) { sel.value = p.product_id; }
watch(() => route.query.q, load, { immediate: true });
</script>
