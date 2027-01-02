<template>
  <section class="page">
    <div class="wrap">
      <h1>검색 결과</h1>
      <SearchForm in-page />
      <p id="rcount" class="muted" style="margin: 4px 0 10px">
        {{ countText }}
      </p>
      <div id="results">
        <MockGrid
          :key="q"
          :cols="cols"
          :rows="list"
          :pager="total > PAGE_SIZE"
          :page-size="PAGE_SIZE"
          no-find
          row-key="_k"
          :empty-text="EMPTY_TEXT[state]"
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
              style="--nmw: 340px"
              :title="row.name_ko + (row.name_en ? ' · ' + row.name_en : '')"
              ><b>{{ row.name_ko }}</b> <small class="muted">{{ row.name_en }}</small></span
            ></template
          >
          <template #c2="{ row }">{{ row.not_found ? '' : row.ke_no }}</template>
          <template #c3="{ row }">{{ row.not_found ? '' : BANDS[row.max_band] }}</template>
          <template #c4="{ row }">{{ row.not_found ? '' : row.sale_yn === 'Y' ? simpleText(row) : '-' }}</template>
          <template #c5="{ row }">{{ row.not_found ? '' : row.sale_yn === 'Y' ? hazardText(row) : '-' }}</template>
          <template #c6="{ row }"
            ><span v-if="row.not_found" class="nf-txt" :class="{ bad: row.cas_invalid }">{{
              row.cas_invalid ? 'CAS 번호를 확인해 주세요' : '검색 결과 없음'
            }}</span
            ><template v-else
              ><button class="btn sm primary open-btn" @click="open(row)">
                {{ row.sale_yn === 'Y' ? '견적 조건 선택' : '구매 문의' }}</button
              ><button
                v-if="isMember && row.cas_no"
                type="button"
                class="fav-star"
                :class="{ on: has(row.cas_no) }"
                :aria-pressed="has(row.cas_no)"
                :aria-label="row.cas_no + ' 관심물질'"
                :title="has(row.cas_no) ? '관심물질에서 삭제' : '관심물질로 등록'"
                @click="toggle(row.cas_no)"
              >
                {{ has(row.cas_no) ? '★' : '☆' }}
              </button></template
            ></template
          >
        </MockGrid>
      </div>
    </div>
  </section>
  <ProductDetail v-if="sel" :product-id="sel" @close="sel = null" />
</template>
<script setup>
import { ref, shallowRef, watch, computed, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import SearchForm from '@/components/SearchForm.vue';
import MockGrid from '@/components/MockGrid.vue';
import ProductDetail from '@/components/ProductDetail.vue';
import { api } from '@/api';
import { useFavorites } from '@/composables/favorites';
import { pagedRows } from '@/api/server/pagedRows';
import { BANDS } from '@/domain/format';
import { hazardText, simpleText } from '@/domain/order';
import { isCas } from '@/domain/search';
const route = useRoute();
const { isMember, has, toggle } = useFavorites();
const PAGE_SIZE = 100; // 이보다 많을 때만 페이지를 나눈다 (FR-02)
const SORT_COLUMNS = { sort: ['cas_no', 'name_ko', 'ke_no', 'max_band'], find: [] };
const q = ref(''),
  list = shallowRef([]),
  total = ref(0), // 결과 없는 검색어 줄까지 센 전체 줄 수
  missing = ref(0),
  sel = ref(null),
  state = ref('done');
// 아직 찾는 중이거나 찾지 못한 것을 '결과 없음'으로 안내하지 않는다
const EMPTY_TEXT = {
  loading: '검색하고 있습니다…',
  failed: '검색하지 못했습니다. 잠시 뒤 다시 검색해 주세요.',
  done: '검색 결과가 없습니다. CAS 번호나 물질명을 다시 확인해 주세요.'
};
const found = computed(() => total.value - missing.value);
const countText = computed(() => {
  if (!q.value || state.value !== 'done') return '';
  return `'${q.value}' 검색 결과 ${found.value}건` + (missing.value ? ` · 결과 없음 ${missing.value}건` : '');
});
const cols = [
  { key: 'cas_no', label: 'CAS 번호' },
  { key: 'name_ko', label: '화학물질명' },
  { key: 'ke_no', label: 'KE 번호' },
  { key: 'max_band', label: '최대 등록톤수' },
  { label: '간소화 대상', nosort: true },
  { label: '발암 여부', nosort: true },
  { label: '', nosort: true, cls: 'right' }
];
const toRow = r => ({ ...r, _k: r.not_found ? 'nf:' + r.term : r.product_id });
/** 서버에서 한 페이지씩 받는 목록. 정렬과 페이지는 표(MockGrid)가 정해서 물어본다 */
function searchRows(term) {
  let shownPage = 0;
  const isCurrent = () => q.value === term;
  return pagedRows(async ({ page, size, sort, dir }) => {
    try {
      const answer = await api.searchProducts({ q: term, page, size, sort, dir });
      if (isCurrent()) {
        total.value = answer.total;
        missing.value = answer.missing;
        state.value = 'done';
        if (shownPage && shownPage !== page) nextTick(showTop);
        shownPage = page;
      }
      return { rows: answer.rows.map(toRow), total: answer.total };
    } catch (e) {
      if (isCurrent() && !shownPage) state.value = 'failed';
      throw e; // 안내는 표가 띄운다
    }
  }, SORT_COLUMNS);
}
/** 페이지를 넘기면 표의 맨 위부터 보이게 */
const showTop = () => document.getElementById('results')?.scrollIntoView({ block: 'start' });
function load() {
  sel.value = null;
  total.value = 0;
  missing.value = 0;
  q.value = String(route.query.q || '').trim();
  state.value = q.value ? 'loading' : 'done';
  list.value = q.value ? searchRows(q.value) : [];
}
function open(p) {
  sel.value = p.product_id;
}
watch(() => route.query.q, load, { immediate: true });
</script>
<style scoped>
.open-btn {
  min-width: 94px; /* 문구가 달라도 별표의 자리를 맞춘다 */
}
.fav-star {
  margin-left: 6px;
  padding: 0 6px;
  border: 0;
  background: none;
  color: #94a3b8;
  font-size: 22px;
  line-height: 1.2;
  vertical-align: middle;
  cursor: pointer;
}
.fav-star.on,
.fav-star:hover {
  color: #f59e0b;
}
#results {
  scroll-margin-top: 90px; /* 위에 고정된 머리글에 가리지 않게 */
}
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
