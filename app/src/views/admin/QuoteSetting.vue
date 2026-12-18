<template>
  <h1>견적서 양식 관리</h1>
  <p class="muted small">물질별·통합 견적서에 공통으로 들어가는 정보입니다 (CFG-02, CFG-03). 공급자 정보는 <router-link to="/admin/seller">판매자 정보 관리</router-link>에서 가져옵니다.</p>
  <form v-if="s" @submit.prevent="save"><div class="two">
    <div class="panel"><h2>견적 조건</h2><div class="form">
      <label class="req">용역기간</label><input class="field" v-model="s.service_term"><label class="req">대금지불조건</label><input class="field" v-model="s.payment_terms"><label class="req">견적유효기간</label><input class="field" v-model="s.valid_period">
      <label>공통 비고</label><textarea class="field" rows="4" v-model="s.common_note"></textarea></div></div>
    <div class="panel"><h2>전자수입인지(행정수수료)</h2><p class="muted small">회원가입 때 고른 기업 구분에 따라 견적서에 물질 1개마다 들어갑니다.</p><div class="form">
      <template v-for="fe in fees" :key="fe.company_size_cd"><label>{{ SIZE_NM[fe.company_size_cd] }}</label><div><input class="field" type="number" min="0" step="1000" v-model.number="fe.fee_amt" style="max-width:180px"> 원</div></template></div></div>
  </div><div class="actions"><button class="btn primary" :disabled="busy">저장</button></div></form>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import { api } from '@/api'; import { run } from '@/composables/ui'; import { SIZE_NM } from '@/domain/format';
const s = ref(null), fees = ref([]), busy = ref(false);
async function load() { s.value = { ...(await api.getQuoteSetting()) }; const order = ['SMALL', 'MEDIUM', 'LARGE']; fees.value = (await api.getStampFees()).map(x => ({ ...x })).sort((a, b) => order.indexOf(a.company_size_cd) - order.indexOf(b.company_size_cd)); }
async function save() { busy.value = true; try { await run(() => api.saveQuoteSetting({ setting: s.value, fees: fees.value }), '저장했습니다. 다음에 발급하는 견적서부터 적용됩니다.'); } finally { busy.value = false; } }
onMounted(load);
</script>
