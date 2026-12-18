<template>
  <section class="page"><div class="wrap"><h1>견적 카트</h1>
    <div class="note">물질을 골라 <b>통합 견적서</b>(여러 물질 한 장) 또는 <b>물질별 견적서</b>를 받을 수 있습니다. 참조권 구매신청서는 물질마다 한 장씩 작성합니다. 같은 물질을 여러 번 신청할 수 있습니다. 날인본을 올린 품목은 <b>신청 완료</b>로 표시되며, 필요 없으면 직접 삭제하세요.</div>
    <div id="cart"><div v-if="loaded && !items.length" class="empty">견적 카트가 비어 있습니다. <router-link to="/search">물질 검색</router-link></div>
      <MockGrid v-else-if="loaded" :cols="cols" :rows="items" pager find-ph="물질명·CAS 번호로 찾기" row-key="cart_item_id" :filter="inRange">
        <template #tools><span class="muted" style="font-size:13px">담은 기간</span><input class="field" type="date" v-model="d1" aria-label="시작일"><span>~</span><input class="field" type="date" v-model="d2" aria-label="종료일"></template>
        <template #c0="{ row }"><input type="checkbox" class="chk" :value="row.cart_item_id" v-model="sel" aria-label="선택"></template>
        <template #c1="{ row }">{{ ymdhm(row.reg_dt) }}</template>
        <template #c2="{ row }"><b>{{ row.product.name_ko }}</b> <span v-if="row.done_yn === 'Y'" class="tag ok" title="날인본을 올려 접수된 품목입니다. 필요 없으면 삭제하세요.">신청 완료</span></template>
        <template #c4="{ row }">{{ BANDS[row.band_no] }}</template><template #c5="{ row }">{{ optTxt(row) }}</template>
        <template #c6="{ row }"><span class="tag">{{ row.product.kcia_yn === 'Y' ? '화산협 양식' : '티오이십일 양식' }}</span></template>
        <template #c7="{ row }">{{ amtTxt(row) }}</template>
        <template #c8="{ row }"><router-link class="btn sm" :to="'/application?cart=' + row.cart_item_id">참조권 구매신청서 작성</router-link></template>
        <template #c9="{ row }"><button class="btn sm ghost" @click="del(row)">삭제</button></template>
      </MockGrid></div>
    <div class="btns end" style="margin-top:14px"><router-link class="btn ghost" to="/search">물질 더 찾기</router-link><button class="btn" data-quote="each" @click="each">물질별 견적서</button><button class="btn primary" data-quote="all" @click="issue(selected(), 'COMBINED')">통합 견적서</button></div>
  </div></section>
  <Modal v-if="pick" title="물질별 견적서" @close="pick = null">
    <p class="muted" style="margin:0 0 10px;font-size:13px">고른 물질마다 견적서를 따로 발급합니다. 보려는 물질의 [견적서 보기]를 누르세요.</p>
    <ul class="qpick"><li v-for="(it, i) in pick" :key="it.cart_item_id"><span class="no">{{ i + 1 }}</span><div><div class="nm">{{ it.product.name_ko }}</div><div class="sub">CAS No. {{ it.product.cas_no }} · {{ BANDS[it.band_no] }} · {{ it.product.kcia_yn === 'Y' ? '화산협 양식' : '티오이십일 양식' }}</div></div><span class="am">{{ amtTxt(it) }}</span><button class="btn sm primary" type="button" :data-one="i" @click="issue([it], 'SINGLE')">견적서 보기</button></li></ul>
    <div class="qpick-sum"><span class="muted">{{ pick.length }}개 물질 · 부가세 별도</span><b>합계 {{ num(pick.reduce((s, it) => s + amt(it).krw, 0)) }}원</b></div>
    <template #foot><button class="btn ghost" @click="pick = null">닫기</button></template>
  </Modal>
  <QuoteModal v-if="quote" :snapshot="quote" @close="quote = null" />
</template>
<script setup>
import { ref, onMounted } from 'vue';
import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue'; import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api'; import { run, toast } from '@/composables/ui'; import { docs } from '@/domain/docs'; import { BANDS, num, ymdhm } from '@/domain/format';
const cols = [{ label: '', nosort: true }, { key: 'reg_dt', label: '담은 일시' }, { label: '물질', v: r => r.product.name_ko }, { label: 'CAS', v: r => r.product.cas_no }, { key: 'band_no', label: '등록 톤수' }, { label: '선택 항목', v: r => optTxt(r) }, { label: '양식', v: r => r.product.kcia_yn }, { label: '금액(원화, 부가세 별도)', cls: 'right', v: r => amt(r).krw }, { label: '', nosort: true }, { label: '', nosort: true }];
const items = ref([]), sel = ref([]), loaded = ref(false), d1 = ref(''), d2 = ref(''), pick = ref(null), quote = ref(null); let D = null;
const inRange = r => { const d = r.reg_dt.slice(0, 10); return (!d1.value || d >= d1.value) && (!d2.value || d <= d2.value); };
const optTxt = r => [r.opt_doc_yn === 'Y' && '개별서류 대행', r.opt_exp_yn === 'Y' && '노출 시나리오'].filter(Boolean).join(', ') || '-';
const amt = r => D.calc(D_m(r.product_id), r.band_no, { doc: r.opt_doc_yn === 'Y', exp: r.opt_exp_yn === 'Y' }); // 관리자 가격·수입인지 기준
function D_m(id) { return data.products.find(p => p.id === id); }
const amtTxt = r => { const c = amt(r); return (c.eur ? '약 ' : '') + num(c.krw) + '원' + (c.alpha ? ' + α' : ''); };
let data = null;
async function load() { data = await api.loadDocData({}); D = docs(data); items.value = await api.listCart(); sel.value = items.value.map(i => i.cart_item_id); loaded.value = true; }
const selected = () => items.value.filter(i => sel.value.includes(i.cart_item_id));
function each() { const l = selected(); if (!l.length) { toast('견적서를 받을 물질을 골라 주세요.'); return; } pick.value = l; }
async function issue(l, kind) { if (!l.length) { toast('견적서를 받을 물질을 골라 주세요.'); return; } const r = await run(() => api.issueQuote({ kind, items: l.map(i => ({ product_id: i.product_id, band: i.band_no, opt: { doc: i.opt_doc_yn === 'Y', exp: i.opt_exp_yn === 'Y' } })) })); quote.value = r.snapshot; }
async function del(r) { await run(() => api.removeCart({ cart_item_ids: [r.cart_item_id] })); window.dispatchEvent(new Event('cart-changed')); await load(); }
onMounted(load);
</script>
