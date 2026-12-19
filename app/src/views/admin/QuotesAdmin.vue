<template>
  <h1>견적발급 이력</h1>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="flt" row-key="quote_no">
    <template #tools><input class="field" id="f-cas" v-model="cas" placeholder="CAS 번호"><input class="field" type="date" v-model="d1" aria-label="시작일"><span>~</span><input class="field" type="date" v-model="d2" aria-label="종료일"><label class="check" style="align-items:center"><input type="checkbox" class="mine" v-model="mine"> 내 담당만</label></template>
    <template #c0="{ row }"><a href="#" class="qno" :data-qno="row.quote_no" @click.prevent="re(row)">{{ row.quote_no }}</a></template>
    <template #c5="{ row }">{{ num(row.total_krw) }}원{{ row.alpha_yn === 'Y' ? ' + α' : '' }}</template><template #c6="{ row }">{{ ymd(row.issue_dt) }}</template>
    <template #c7="{ row }"><button class="btn sm" :data-re="row.quote_no" @click="re(row)">재출력</button></template></MockGrid></div>
  <QuoteModal v-if="snap" :snapshot="snap" title="견적서 재출력" @close="snap = null" />
</template>
<script setup>
import { ref, onMounted } from 'vue'; import MockGrid from '@/components/MockGrid.vue'; import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api'; import { run } from '@/composables/ui'; import { useAdmin, inRange } from '@/composables/admin'; import { num, ymd } from '@/domain/format';
const { me } = useAdmin();
const cols = [{ key: 'quote_no', label: '견적번호' }, { key: 'company', label: '업체' }, { key: 'buyer', label: '담당자' }, { key: 'products', label: '물질' }, { key: 'bands', label: '톤수' }, { key: 'total_krw', label: '금액', cls: 'right' }, { key: 'issue_dt', label: '발행일' }, { label: '', nosort: true }];
const list = ref([]), cas = ref(''), d1 = ref(''), d2 = ref(''), mine = ref(false), snap = ref(null);
const flt = r => (!cas.value || r.cas.includes(cas.value.trim())) && (!mine.value || r.owner_ids.includes(me.value.id)) && inRange(r.issue_dt, d1.value, d2.value);
async function re(r) { const q = await run(() => api.getQuote({ quote_no: r.quote_no })); snap.value = q.snapshot; }
onMounted(async () => { list.value = await api.listQuotesAdmin(); });
</script>
<style scoped>.qno{color:var(--navy);font-weight:600;text-decoration:underline;cursor:pointer}</style>
