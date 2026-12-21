<!-- 목업 grid()와 같은 표: 머리글 정렬, 표 안에서 찾기, 페이지 크기 (FR-32, FR-72). 관리자 대형 목록은 AG Grid -->
<template>
  <div>
    <div v-if="!noFind || dks.length || $slots.tools || $slots['tools-end']" class="grid-tools"><!-- tools-end: '표 안에서 찾기' 오른쪽 버튼 (12-21) -->
      <!-- 기간 조회 (공통, 2026-12-20): 날짜 칸이 있는 목록마다 같은 모양. 기준 날짜가 여럿이면 고름 -->
      <span v-if="dks.length" class="drange" role="group" aria-label="기간 조회"><select v-if="dks.length > 1" class="field dk" v-model="dk" aria-label="기간 기준"><option v-for="x in dks" :key="x.key" :value="x.key">{{ x.label }}</option></select><span v-else class="dlbl">{{ dks[0].label }}</span>
        <input class="field d1" type="date" v-model="d1" aria-label="시작일" :max="d2 || null"><span>~</span><input class="field d2" type="date" v-model="d2" aria-label="종료일" :min="d1 || null">
        <span class="dq"><button v-for="b in QUICK" :key="b[0]" type="button" :class="{ on: quick === b[0] }" @click="setQuick(b)">{{ b[0] }}</button></span></span>
      <slot name="tools" /><span class="spacer"></span><input v-if="!noFind" class="field gq" type="search" v-model="q" :placeholder="findPh || '표 안에서 찾기'" :aria-label="findPh || '표 안에서 찾기'"><slot name="tools-end" /></div>
    <div class="grid-wrap" :class="{ fz: freeze }" ref="wrap"><table class="grid" ref="tbl" :style="fzVars"><thead><tr>
      <th v-for="(c, i) in cols" :key="i" :data-sort="c.nosort ? null : i" :class="[sortCls(i), fzCls(i)]" :style="i < freeze ? { left: 'var(--fz' + i + ', 0px)' } : null" @click="!c.nosort && sort(i)"><slot :name="'h' + i">{{ c.label }}</slot></th>
    </tr></thead><tbody>
      <tr v-for="(r, ri) in paged" :key="rowKey ? r[rowKey] : ri"><td v-for="(c, i) in cols" :key="i" :class="[c.cls, fzCls(i)]" :style="i < freeze ? { left: 'var(--fz' + i + ', 0px)' } : null"><slot :name="'c' + i" :row="r"><span v-if="c.nm" class="nm1" :title="val(r, c)">{{ val(r, c) }}</span><template v-else>{{ val(r, c) }}</template></slot></td></tr>
      <tr v-if="!paged.length"><td :colspan="cols.length" class="empty">{{ emptyText || '조건에 맞는 자료가 없습니다.' }}</td></tr>
    </tbody></table></div>
    <div v-if="pager" class="pager-bar"><label>페이지 크기 <select class="psize" v-model.number="size" @change="page = 1"><option>10</option><option>20</option><option>50</option><option>100</option><option>1000</option></select></label>
      <span class="prange">{{ total ? (from + 1) + ' ~ ' + (from + paged.length) + ' / ' + total : '0 / 0' }}</span>
      <span class="pnav"><button type="button" :disabled="page <= 1" @click="page = 1" aria-label="처음">|&lsaquo;</button><button type="button" :disabled="page <= 1" @click="page--" aria-label="이전">&lsaquo;</button><span>페이지 <input class="pno" type="number" min="1" v-model.number="page" aria-label="페이지 번호"> / <b class="ptotal">{{ pages }}</b></span><button type="button" :disabled="page >= pages" @click="page++" aria-label="다음">&rsaquo;</button><button type="button" :disabled="page >= pages" @click="page = pages" aria-label="마지막">&rsaquo;|</button></span></div>
  </div>
</template>
<script setup>
import { ref, computed, watch, nextTick, onMounted, onUpdated, onUnmounted } from 'vue';
const props = defineProps({ cols: Array, rows: Array, pager: Boolean, noFind: Boolean, findPh: String, rowKey: String, emptyText: String, filter: Function, dateKey: [String, Array], dateKeepEmpty: Boolean, freeze: { type: Number, default: 0 } });
// 틀 고정 (엑셀처럼, 2026-12-20): 왼쪽 freeze개 칸과 머리글 줄을 고정. 칸 너비를 재서 고정 위치(left)를 정함
const wrap = ref(null), tbl = ref(null), fzLeft = ref([]);
const fzCls = i => (i < props.freeze ? 'fzc' + (i === props.freeze - 1 ? ' fz-last' : '') : '');
const fzVars = computed(() => Object.fromEntries(fzLeft.value.map((x, i) => ['--fz' + i, x + 'px'])));
function measure() { if (!props.freeze || !tbl.value) return; const th = [...tbl.value.querySelectorAll('thead th')].slice(0, props.freeze); let x = 0; const out = th.map(t => { const v = x; x += t.getBoundingClientRect().width; return v; }); if (out.join() !== fzLeft.value.join()) fzLeft.value = out; }
let ro = null; onMounted(() => { if (props.freeze && window.ResizeObserver && tbl.value) { ro = new ResizeObserver(measure); ro.observe(tbl.value); } nextTick(measure); }); onUpdated(() => nextTick(measure)); onUnmounted(() => ro && ro.disconnect());
// 기간 조회: dateKey = 'reg_dt' 또는 [{ key, label }] (첫 번째가 기본). 라벨이 없으면 같은 이름의 칸 제목을 씀
const dks = computed(() => { const d = props.dateKey; if (!d) return []; return (Array.isArray(d) ? d : [{ key: d }]).map(x => ({ key: x.key, label: x.label || ((props.cols.find(c => c.key === x.key) || {}).label) || '기간' })); });
const dk = ref(''), d1 = ref(''), d2 = ref(''), quick = ref('전체');
watch(dks, v => { if (v.length && !v.some(x => x.key === dk.value)) dk.value = v[0].key; }, { immediate: true });
const z = x => ('0' + x).slice(-2), day = t => t.getFullYear() + '-' + z(t.getMonth() + 1) + '-' + z(t.getDate());
const QUICK = [['1개월', 'm1'], ['3개월', 'm3'], ['전체', null]]; // 12-20: 오늘·1주 뺌
let qv = { d1: '', d2: '' }; // 빠른 선택 버튼이 넣은 값 (손으로 날짜를 바꾸면 버튼 표시를 끔)
function setQuick(b) { quick.value = b[0]; if (b[1] === null) { d1.value = ''; d2.value = ''; } else { const t = new Date(), f = new Date(t); if (typeof b[1] === 'number') f.setDate(t.getDate() - b[1]); else f.setMonth(t.getMonth() - +b[1].slice(1)); d1.value = day(f); d2.value = day(t); } qv = { d1: d1.value, d2: d2.value }; }
watch([d1, d2], ([a, b]) => { if (a !== qv.d1 || b !== qv.d2) quick.value = !a && !b ? '전체' : ''; });
const inDate = r => { if (!dks.value.length || (!d1.value && !d2.value)) return true; const v = String(r[dk.value] || '').slice(0, 10); if (!v) return props.dateKeepEmpty; return (!d1.value || v >= d1.value) && (!d2.value || v <= d2.value); };
const q = ref(''), key = ref(null), dir = ref(1), page = ref(1), size = ref(20);
const val = (r, c) => (typeof c.v === 'function' ? c.v(r) : r[c.key]);
function sort(i) { dir.value = key.value === i ? -dir.value : 1; key.value = i; }
const sortCls = i => (key.value === i ? (dir.value === 1 ? 'asc' : 'desc') : '');
const list = computed(() => { let l = props.rows.filter(r => (!props.filter || props.filter(r)) && inDate(r)); const s = q.value.trim().toLowerCase(); if (s) l = l.filter(r => props.cols.some(c => String(val(r, c) ?? '').toLowerCase().includes(s))); if (key.value !== null) { const c = props.cols[key.value]; l.sort((a, b) => { const x = val(a, c), y = val(b, c); return (x > y ? 1 : x < y ? -1 : 0) * dir.value; }); } return l; });
const total = computed(() => list.value.length), pages = computed(() => (props.pager ? Math.max(1, Math.ceil(total.value / size.value)) : 1));
watch(pages, p => { if (page.value > p) page.value = p; }); watch([q, d1, d2, dk], () => { page.value = 1; });
const from = computed(() => (props.pager ? (Math.min(Math.max(page.value, 1), pages.value) - 1) * size.value : 0));
defineExpose({ visible: list, range: computed(() => ({ key: dk.value, from: d1.value, to: d2.value })) }); // range: 지금 화면의 기간 조회 값 (엑셀 창이 '화면 조회 기간'으로 씀, 12-21) // 화면에 걸러진 줄 전체(엑셀 내려받기 등이 같은 조건을 쓰도록)
const paged = computed(() => (props.pager ? list.value.slice(from.value, from.value + size.value) : list.value));
</script>
