<!-- 목업 grid()와 같은 표: 머리글 정렬, 표 안에서 찾기, 페이지 크기 (FR-32, FR-72). 관리자 대형 목록은 AG Grid -->
<template>
  <div>
    <div v-if="!noFind" class="grid-tools"><slot name="tools" /><span class="spacer"></span><input class="field gq" type="search" v-model="q" :placeholder="findPh || '표 안에서 찾기'" :aria-label="findPh || '표 안에서 찾기'"></div>
    <div class="grid-wrap"><table class="grid"><thead><tr>
      <th v-for="(c, i) in cols" :key="i" :data-sort="c.nosort ? null : i" :class="sortCls(i)" @click="!c.nosort && sort(i)"><slot :name="'h' + i">{{ c.label }}</slot></th>
    </tr></thead><tbody>
      <tr v-for="(r, ri) in paged" :key="rowKey ? r[rowKey] : ri"><td v-for="(c, i) in cols" :key="i" :class="c.cls"><slot :name="'c' + i" :row="r"><span v-if="c.nm" class="nm1" :title="val(r, c)">{{ val(r, c) }}</span><template v-else>{{ val(r, c) }}</template></slot></td></tr>
      <tr v-if="!paged.length"><td :colspan="cols.length" class="empty">{{ emptyText || '조건에 맞는 자료가 없습니다.' }}</td></tr>
    </tbody></table></div>
    <div v-if="pager" class="pager-bar"><label>페이지 크기 <select class="psize" v-model.number="size" @change="page = 1"><option>10</option><option>20</option><option>50</option><option>100</option><option>1000</option></select></label>
      <span class="prange">{{ total ? (from + 1) + ' ~ ' + (from + paged.length) + ' / ' + total : '0 / 0' }}</span>
      <span class="pnav"><button type="button" :disabled="page <= 1" @click="page = 1" aria-label="처음">|&lsaquo;</button><button type="button" :disabled="page <= 1" @click="page--" aria-label="이전">&lsaquo;</button><span>페이지 <input class="pno" type="number" min="1" v-model.number="page" aria-label="페이지 번호"> / <b class="ptotal">{{ pages }}</b></span><button type="button" :disabled="page >= pages" @click="page++" aria-label="다음">&rsaquo;</button><button type="button" :disabled="page >= pages" @click="page = pages" aria-label="마지막">&rsaquo;|</button></span></div>
  </div>
</template>
<script setup>
import { ref, computed, watch } from 'vue';
const props = defineProps({ cols: Array, rows: Array, pager: Boolean, noFind: Boolean, findPh: String, rowKey: String, emptyText: String, filter: Function });
const q = ref(''), key = ref(null), dir = ref(1), page = ref(1), size = ref(20);
const val = (r, c) => (typeof c.v === 'function' ? c.v(r) : r[c.key]);
function sort(i) { dir.value = key.value === i ? -dir.value : 1; key.value = i; }
const sortCls = i => (key.value === i ? (dir.value === 1 ? 'asc' : 'desc') : '');
const list = computed(() => { let l = (props.filter ? props.rows.filter(props.filter) : props.rows.slice()); const s = q.value.trim().toLowerCase(); if (s) l = l.filter(r => props.cols.some(c => String(val(r, c) ?? '').toLowerCase().includes(s))); if (key.value !== null) { const c = props.cols[key.value]; l.sort((a, b) => { const x = val(a, c), y = val(b, c); return (x > y ? 1 : x < y ? -1 : 0) * dir.value; }); } return l; });
const total = computed(() => list.value.length), pages = computed(() => (props.pager ? Math.max(1, Math.ceil(total.value / size.value)) : 1));
watch(pages, p => { if (page.value > p) page.value = p; }); watch(q, () => { page.value = 1; });
const from = computed(() => (props.pager ? (Math.min(Math.max(page.value, 1), pages.value) - 1) * size.value : 0));
const paged = computed(() => (props.pager ? list.value.slice(from.value, from.value + size.value) : list.value));
</script>
