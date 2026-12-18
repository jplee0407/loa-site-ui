<template>
  <section class="hero"><div class="wrap">
    <h1>LOA 참조권, 물질명이나 CAS 번호로 찾아보세요</h1>
    <form class="sbox" @submit.prevent="go"><input class="field" v-model="q" placeholder="CAS 번호 또는 물질명 (여러 CAS는 ; 로 구분, 최대 5개)" aria-label="검색어"><button class="btn primary">검색</button></form>
    <p class="hint">예: 7440-02-0; 108-88-3</p>
  </div></section>
  <section v-if="searched" class="wrap" style="padding:20px">
    <h2>검색 결과 <span class="muted small">{{ list.length }}건</span></h2>
    <div v-if="!list.length" class="empty">검색 결과가 없습니다.</div>
    <table v-else class="tbl"><thead><tr><th>화학물질명</th><th>CAS 번호</th><th>KE 번호</th><th>최대 등록톤수</th><th></th></tr></thead>
      <tbody><tr v-for="p in list" :key="p.product_id"><td><b>{{ p.name_ko }}</b> <span class="muted small">{{ p.name_en }}</span></td><td>{{ p.cas_no }}</td><td>{{ p.ke_no }}</td><td>{{ BANDS[p.max_band] }}</td><td class="right"><button class="btn sm" @click="open(p)">세부정보</button></td></tr></tbody></table>
  </section>
  <Modal v-if="detail" :title="detail.name_ko + ' 세부정보'" @close="detail = null">
    <template v-if="detail.locked"><p>로그인 후 볼 수 있습니다.</p></template>
    <template v-else>
      <table class="kv"><tr><th>물질명</th><td>{{ detail.name_ko }} ({{ detail.name_en }})</td></tr><tr><th>CAS / KE</th><td>{{ detail.cas_no }} / {{ detail.ke_no }}</td></tr><tr><th>최대 등록톤수</th><td>{{ BANDS[detail.max_band] }}</td></tr></table>
      <template v-if="detail.sale_yn === 'Y'">
        <p class="b" style="margin:14px 0 6px;font-weight:700">등록 톤수</p>
        <div class="bands"><label v-for="b in detail.bands" :key="b.band" :class="{ off: !b.ok }"><input type="radio" v-model="band" :value="b.band" :disabled="!b.ok"> {{ BANDS[b.band] }} <span v-if="b.ok" class="muted small">{{ money(b.price.price_amt, b.price.currency_cd) }}</span><span v-else class="muted small">판매 안 함</span></label></div>
        <p style="font-weight:700;margin:14px 0 6px">선택 항목</p>
        <label class="ck"><input type="checkbox" v-model="opt.doc"> 개별등록서류 작성 대행</label>
        <label class="ck"><input type="checkbox" v-model="opt.exp" :disabled="band < 1"> 노출 시나리오 작성 (10톤 이상, α)</label>
        <table v-if="amount" class="tbl" style="margin-top:12px"><tbody><tr v-for="l in amount.lines" :key="l.item_cd"><td>{{ l.name }}</td><td class="right">{{ l.alpha ? '별도 협의(α)' : money(l.amt, l.cur) }}</td></tr></tbody>
          <tfoot><tr><th>합계 <span class="muted small">(부가세 별도{{ amount.foreign ? ', 외화는 원화 환산' : '' }})</span></th><th class="right">{{ amount.foreign ? '약 ' : '' }}{{ num(amount.krw) }}원{{ amount.alpha ? ' + α' : '' }}</th></tr></tfoot></table>
      </template>
      <p v-else class="note">비판매물질입니다. 등록 톤수를 고르고 문의하면 담당자가 연락드립니다. (다음 단계에서 문의 기능 연결)</p>
    </template>
    <template #foot><button class="btn ghost" @click="detail = null">닫기</button><router-link v-if="detail.locked" class="btn primary" to="/login?next=/search">로그인</router-link><router-link v-else-if="detail.sale_yn === 'Y'" class="btn primary" to="/todo/SCR-M-05">견적 카트에 담기</router-link></template>
  </Modal>
</template>
<script setup>
import { ref, reactive, watch } from 'vue'; import { useRoute, useRouter } from 'vue-router';
import Modal from '@/components/Modal.vue'; import { api } from '@/api'; import { run } from '@/composables/ui'; import { BANDS, money, num } from '@/domain/format';
const route = useRoute(), router = useRouter();
const q = ref(route.query.q || ''), list = ref([]), searched = ref(false), detail = ref(null), band = ref(0), opt = reactive({ doc: false, exp: false }), amount = ref(null);
async function load() { if (!q.value.trim()) { searched.value = false; return; } list.value = await run(() => api.searchProducts({ q: q.value })); searched.value = true; }
function go() { if (route.query.q === q.value) load(); else router.replace({ name: 'search', query: { q: q.value } }); }
async function open(p) { const d = await run(() => api.getProductDetail({ product_id: p.product_id })); detail.value = d; if (d.bands) { const f = d.bands.find(b => b.ok); band.value = f ? f.band : 0; } opt.doc = false; opt.exp = false; calc(); }
async function calc() { if (!detail.value || !detail.value.bands) { amount.value = null; return; } if (band.value < 1) opt.exp = false; amount.value = await api.previewAmount({ product_id: detail.value.product_id, band: band.value, opt: { ...opt } }); }
watch([band, () => opt.doc, () => opt.exp], calc);
watch(() => route.query.q, v => { q.value = v || ''; load(); });
load();
</script>
<style scoped>
.hero { background: linear-gradient(180deg, var(--tint), #fff); padding: 70px 0 40px; text-align: center; }
.sbox { display: flex; gap: 8px; max-width: 680px; margin: 0 auto; } .sbox .field { padding: 13px 16px; font-size: 16px; } .hint { color: var(--muted); font-size: 13px; }
.tbl { width: 100%; border-collapse: collapse; font-size: 14px; } .tbl th, .tbl td { padding: 9px 10px; border-bottom: 1px solid var(--line); text-align: left; } .tbl thead th { background: var(--bg); } .tbl .right { text-align: right; }
.bands { display: grid; gap: 4px; } .bands label.off { color: var(--muted); } .ck { display: block; }
</style>
