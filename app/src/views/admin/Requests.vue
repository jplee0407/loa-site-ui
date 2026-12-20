<template>
  <h1>구매요청 관리</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">구매자가 날인본을 올리면 접수완료, 구매자가 취소하면 취소입니다. 실무 담당자는 목록에서 바로 바꿀 수 있고, 바꾸면 새 담당자에게 메일이 갑니다.</p>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="flt" row-key="app_id">
    <template #tools><input class="field" id="f-cas" v-model="cas" placeholder="CAS 번호"><input class="field" type="date" v-model="d1" aria-label="시작일"><span>~</span><input class="field" type="date" v-model="d2" aria-label="종료일"><select class="field" id="f-st" v-model="st"><option value="">상태 전체</option><option value="RECEIVED">접수완료</option><option value="CANCELED">취소</option></select><label class="check" style="align-items:center"><input type="checkbox" class="mine" v-model="mine"> 내 담당만</label><button class="btn sm primary" id="xls" @click="xls = true">엑셀 다운로드(정산용)</button></template>
    <template #c0="{ row }"><router-link :to="'/admin/requests/' + row.app_id">{{ row.doc_no }}</router-link></template>
    <template #c4="{ row }">{{ BANDS[row.band_no] }}</template><template #c5="{ row }">{{ num(row.amount_krw) }}원</template><template #c6="{ row }">{{ ymd(row.upload_dt) }}</template>
    <template #c7="{ row }"><span class="tag" :class="row.status_cd === 'CANCELED' ? 'no' : 'ok'">{{ row.status_cd === 'CANCELED' ? '취소' : '접수완료' }}</span></template>
    <template #c8="{ row }"><select class="field owner-sel" :value="row.owner_admin_id" :disabled="!lead" :title="lead ? '' : '본부장/팀장만 바꿀 수 있습니다'" aria-label="실무 담당자" style="min-width:110px;padding:6px 8px" @change="change(row, $event.target.value)"><option v-for="a in admins" :key="a.admin_id" :value="a.admin_id">{{ a.admin_nm }}</option></select></template>
  </MockGrid><p v-if="!lead" class="muted" style="font-size:13px;margin:6px 0 0">실무 담당자 변경은 본부장·팀장 권한이 필요한 기능입니다.</p></div>
  <Modal v-if="xls" title="정산용 엑셀 다운로드" @close="xls = false"><p>지정한 기간의 구매요청을 엑셀로 내려받습니다. 합계와 세부 금액(자료비 등)을 나눠, 원래 통화와 원화 환산 금액을 함께 적습니다.</p>
    <div class="inline"><input class="field" type="date" v-model="x1"><span>~</span><input class="field" type="date" v-model="x2"><label class="check"><input type="checkbox" v-model="xc"> 취소 건 포함</label></div><p class="muted" style="font-size:12px">외화 금액은 내려받는 시점의 한국수출입은행 고시 환율로 환산합니다.</p><TestNote>환율은 고정값(EUR 1,450원, USD 1,350원)입니다.</TestNote>
    <template #foot><button class="btn ghost" @click="xls = false">닫기</button><button class="btn primary" id="xls-go" @click="download">내려받기</button></template></Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import TestNote from '@/components/TestNote.vue';  import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue';
import { api } from '@/api'; import { run, toast } from '@/composables/ui'; import { useAdmin, inRange } from '@/composables/admin'; import { downloadXlsx } from '@/composables/xlsx'; import { BANDS, num, ymd } from '@/domain/format';
const { me, lead } = useAdmin();
const cols = [{ key: 'doc_no', label: '문서번호' }, { key: 'company', label: '구매업체' }, { key: 'product_nm', label: '물질', nm: true }, { key: 'cas_no', label: 'CAS' }, { key: 'band_no', label: '톤수' }, { key: 'amount_krw', label: '금액', cls: 'right' }, { key: 'upload_dt', label: '업로드일' }, { key: 'status_cd', label: '상태' }, { key: 'owner_nm', label: '실무 담당자' }];
const list = ref([]), admins = ref([]), cas = ref(''), d1 = ref(''), d2 = ref(''), st = ref(''), mine = ref(false), xls = ref(false), x1 = ref(''), x2 = ref(''), xc = ref(false);
const flt = r => (!cas.value || r.cas_no.includes(cas.value.trim())) && (!st.value || r.status_cd === st.value) && (!mine.value || r.owner_admin_id === me.value.id) && inRange(r.upload_dt, d1.value, d2.value);
async function load() { list.value = await api.listRequests(); admins.value = await api.listAdmins(); }
async function change(r, id) { const res = await run(() => api.changeOwner({ app_id: r.app_id, admin_id: +id })); toast(r.doc_no + ': ' + res.old_nm + ' → ' + res.new_nm + ' · ' + res.new_nm + ' 님에게 메일을 보냈습니다.'); await load(); }
async function download() { const rows = await run(() => api.settlementRows({ from: x1.value, to: x2.value, include_cancel: xc.value })); downloadXlsx('정산_구매요청.xlsx', ['문서번호', '구매업체', '물질', 'CAS', '톤수', '항목', '원래 금액', '통화', '원화 환산', '업로드일', '상태', '실무 담당자'], rows); xls.value = false; }
onMounted(load);
</script>
