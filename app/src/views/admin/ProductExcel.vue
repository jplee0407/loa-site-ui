<template>
  <h1>엑셀 일괄 등록</h1><ol class="stepper"><li v-for="(t, i) in ['양식 내려받기', '파일 올리기', '확인', '완료']" :key="i" :class="i < step ? 'done' : i === step ? 'on' : ''">{{ t }}</li></ol>
  <section v-show="step === 0" class="step panel"><h2>1. 양식 내려받기</h2><p class="muted">상품 등록 엑셀 양식을 내려받아 작성해 주세요.</p><TestNote>엑셀 양식은 초안이며 현업 확인 후 확정합니다(확인 필요 사항 2번).</TestNote><div class="btns"><button class="btn" type="button" id="xtpl" @click="tpl">양식 다운로드</button><button class="btn primary" type="button" @click="step = 1">다음</button></div></section>
  <section v-show="step === 1" class="step panel"><h2>2. 파일 올리기</h2><input class="field" type="file" id="xfile" accept=".xlsx,.xls,.csv" style="max-width:420px" @change="file = $event.target.files[0]"><p class="err" id="xmsg">{{ msg }}</p><div class="btns"><button class="btn ghost" type="button" @click="step = 0">이전</button><button class="btn primary" type="button" id="xcheck" @click="check">확인하기</button></div></section>
  <section v-show="step === 2" class="step panel"><h2>3. 확인 <small class="muted">갱신 {{ pv.filter(x => x.kind === '갱신').length }}건 · 신규 {{ pv.filter(x => x.kind === '신규').length }}건<template v-if="nBad"> · <b class="err">오류 {{ nBad }}건</b></template></small></h2><div class="note">이미 있는 CAS는 새 내용으로 갱신하고 기존 가격은 이력으로 남깁니다. 없는 CAS는 신규로 등록합니다. 엑셀에 없는 기존 물질은 그대로 둡니다.</div>
    <div id="xres"><MockGrid :cols="cols" :rows="pv" no-find><template #c0="{ row }"><span class="tag" :class="row.kind === '신규' ? 'ok' : row.kind === '오류' ? 'no' : 'blue'">{{ row.kind }}</span></template><template #c3="{ row }"><b v-if="row.err" class="err">{{ row.err }}</b><template v-else>{{ BANDS[row.max_band] }} · {{ row.sale_yn === 'Y' ? '판매' : '비판매' }} · {{ row.kcia_yn === 'Y' ? '화산협' : '비화산협' }} · 담당 {{ row.owner_login }}</template></template></MockGrid></div>
    <div class="btns" style="margin-top:12px"><button class="btn ghost" type="button" @click="step = 1">다시 올리기</button><button class="btn primary" type="button" id="xcommit" :disabled="busy || nBad > 0" @click="commit">계속 등록</button></div></section>
  <section v-show="step === 3" class="step panel"><div class="center-msg"><div class="big">✅</div><p>{{ res.count }}건을 반영했습니다(갱신 {{ res.updated }}, 신규 {{ res.created }}). 등록자와 일시가 기록되었습니다.</p><router-link class="btn primary" to="/admin/products">상품 목록</router-link></div></section>
</template>
<script setup>
import { ref, computed } from 'vue'; import TestNote from '@/components/TestNote.vue';  import MockGrid from '@/components/MockGrid.vue'; import { api } from '@/api'; import { run } from '@/composables/ui'; import { downloadXlsx, readXlsx } from '@/composables/xlsx'; import { BANDS } from '@/domain/format';
const ITEMS = ['OP', 'T0', 'T1', 'T2', 'T3', 'RISK', 'ADM', 'DOC', 'EXP'];
const HEAD = ['CAS No.', '물질명', '영문명', 'KE 번호', '최대 톤수(0~3)', '판매(Y/N)', '화산협(Y/N)', '실무 담당자 아이디', ...ITEMS.flatMap(i => [i + ' 금액', i + ' 통화'])];
const cols = [{ key: 'kind', label: '처리' }, { key: 'name_ko', label: '물질명', nm: true }, { key: 'cas_no', label: 'CAS No.' }, { label: '내용', cls: 'wrap', nosort: true }];
const nBad = computed(() => pv.value.filter(x => x.kind === '오류').length);
const step = ref(0), file = ref(null), msg = ref(''), pv = ref([]), busy = ref(false), res = ref({});
async function tpl() { const P = await api.listProductsAdmin(); downloadXlsx('상품등록_양식.xlsx', HEAD, [['7440-02-0', '니켈', 'Nickel', 'KE-예시0001', 3, 'Y', 'Y', 'kim', 9800000, 'KRW', 1200000, 'KRW', 2600000, 'KRW', 2600000, 'KRW', '', 'KRW', 5400000, 'KRW', 2000000, 'KRW', 2000000, 'KRW', '', 'KRW']], '상품'); }
async function check() {
  if (!file.value) { msg.value = '엑셀 파일을 선택해 주세요.'; return; }
  try { const rows = (await readXlsx(file.value)).slice(1).filter(r => String(r[0]).trim()); if (!rows.length) { msg.value = '등록할 상품이 없습니다. 양식에 상품 정보를 입력했는지 확인해 주세요.'; return; }
    const items = rows.map(r => { const pr = {}; ITEMS.forEach((k, i) => { const a = r[8 + i * 2]; pr[k] = [a === '' ? null : Number(a), r[9 + i * 2] || 'KRW']; }); return { cas_no: String(r[0]).trim(), name_ko: String(r[1]).trim(), name_en: String(r[2]).trim(), ke_no: String(r[3]).trim(), max_band: Math.max(0, Math.min(3, +r[4] || 0)), sale_yn: String(r[5]).toUpperCase() === 'N' ? 'N' : 'Y', kcia_yn: String(r[6]).toUpperCase() === 'N' ? 'N' : 'Y', owner_login: String(r[7]).trim(), prices: pr }; });
    pv.value = await api.previewImport({ items }); msg.value = ''; step.value = 2; } catch (e) { msg.value = e && e.code ? e.message : '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.'; if (!(e && e.code)) console.error(e); }
}
async function commit() { busy.value = true; try { res.value = await run(() => api.commitImport({ items: pv.value })); step.value = 3; } finally { busy.value = false; } }
</script>
