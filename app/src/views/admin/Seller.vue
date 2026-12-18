<template>
  <h1>판매자 정보 관리</h1>
  <p class="muted small">견적서 공급자 정보·하단 회사 정보와 사이트 하단 회사 정보에 함께 쓰입니다 (CFG-01). 수정은 본부장/팀장만 할 수 있고, 이미 발급한 견적서는 발급 당시 정보를 그대로 둡니다.</p>
  <form v-if="f" @submit.prevent="save"><div class="two">
    <div class="panel"><h2>회사 정보</h2><div class="form">
      <template v-for="[k, l, req] in fields" :key="k"><label :class="{ req }">{{ l }}</label><input class="field" v-model="f[k]" :disabled="!lead"></template>
    </div></div>
    <div class="panel"><h2>로고·직인</h2><div class="imgs">
      <div><div class="ibox"><img v-if="f.logo_file" :src="fileUrl(f.logo_file)" alt="로고"></div><small class="muted">견적서 하단·사이트 하단</small></div>
      <div><div class="ibox"><img v-if="f.seal_file" :src="fileUrl(f.seal_file)" alt="직인"></div><small class="muted">견적서 대표자 옆</small></div>
    </div><p class="muted small">이미지 바꾸기는 다음 단계(파일 업로드)에서 연결합니다.</p></div>
  </div>
  <div class="actions"><span v-if="!lead" class="muted small">본부장/팀장만 수정할 수 있습니다.</span><button class="btn primary" :disabled="!lead || busy">저장</button></div></form>
  <div class="panel" style="margin-top:14px"><h2>변경 이력</h2>
    <table class="kvh"><thead><tr><th>일시</th><th>수정자</th><th>바뀐 항목</th></tr></thead><tbody><tr v-for="h in hist" :key="h.hist_id"><td>{{ ymdhm(h.reg_dt) }}</td><td>{{ h.reg_admin_nm }}</td><td>{{ h.chg_items }}</td></tr></tbody></table>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { api, fileUrl } from '@/api'; import { run, toast } from '@/composables/ui'; import { ymdhm } from '@/domain/format';
const fields = [['corp_nm', '법인명', 1], ['biz_no', '사업자등록번호', 1], ['ceo_nm', '대표자', 1], ['zip_cd', '우편번호'], ['addr', '주소', 1], ['tel_no', '대표 전화', 1], ['fax_no', '팩스'], ['email', '대표 이메일'], ['homepage_url', '홈페이지']];
const f = ref(null), hist = ref([]), lead = ref(false), busy = ref(false);
async function load() { const me = await api.me(); lead.value = me && me.role === 'LEAD'; f.value = await api.getSeller(); hist.value = await api.getSellerHist(); }
async function save() { busy.value = true; try { const r = await run(() => api.saveSeller({ ...f.value })); toast(r.changed.length ? '저장했습니다: ' + r.changed.join(', ') : '바뀐 내용이 없습니다.'); await load(); } finally { busy.value = false; } }
onMounted(load);
</script>
<style scoped>
.imgs { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .ibox { height: 96px; border: 1px dashed #cbd5e1; border-radius: 8px; display: grid; place-items: center; background: var(--bg); } .ibox img { max-height: 70px; max-width: 90%; }
.kvh { width: 100%; border-collapse: collapse; font-size: 14px; } .kvh th, .kvh td { padding: 7px 8px; border-bottom: 1px solid var(--line); text-align: left; } .kvh th { background: var(--bg); }
</style>
