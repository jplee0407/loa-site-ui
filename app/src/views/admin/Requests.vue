<template>
  <h1>구매요청 관리</h1>
  <p class="muted req-guide" id="req-guide">상태: PDF 받음 = 날인본 대기 → 날인본 올림 = 접수완료 → 올린 뒤 취소 = 취소 · 기간은 업로드일 기준(대기 건은 늘 보임) · 담당자를 바꾸면 새 담당자에게 메일</p>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="flt" row-key="app_id" date-key="upload_dt" date-keep-empty>
    <template #tools><input class="field" id="f-cas" v-model="cas" placeholder="CAS 번호" style="max-width:120px"><select class="field" id="f-st" v-model="st"><option value="">상태 전체</option><option value="RECEIVED">접수완료</option><option value="UPLOAD_WAIT">날인본 대기</option><option value="CANCELED">취소</option></select><label class="check" style="align-items:center"><input type="checkbox" class="mine" v-model="mine"> 내 담당만</label></template>
    <template #tools-end><button class="btn sm primary" id="xls" type="button" title="업로드일 기간을 정해 정산 보고서 엑셀을 내려받습니다" @click="xls = true">정산 보고서</button></template>
    <template #c0="{ row }">{{ row.upload_dt ? ymd(row.upload_dt) : '-' }}</template><template #c3="{ row }"><span class="nm1" :title="row.product_nm">{{ row.product_nm }}</span></template>
    <template #c4="{ row }">{{ BANDS[row.band_no] }}</template><template #c5="{ row }">{{ num(row.amount_krw) }}원</template>
    <template #c6="{ row }"><span class="tag" :class="REQ_ST[row.status_cd].cls">{{ REQ_ST[row.status_cd].t }}</span></template>
    <template #c7="{ row }"><select class="field owner-sel" :value="row.owner_admin_id" :disabled="!lead" :title="lead ? '' : '본부장/팀장만 바꿀 수 있습니다'" aria-label="실무 담당자" style="min-width:110px;padding:6px 8px" @change="change(row, $event.target.value)"><option v-for="a in admins" :key="a.admin_id" :value="a.admin_id">{{ a.admin_nm }}</option></select></template>
    <template #c8="{ row }"><router-link :to="'/admin/requests/' + row.app_id">{{ row.doc_no }}</router-link></template>
  </MockGrid><p v-if="!lead" class="muted" style="font-size:13px;margin:6px 0 0">실무 담당자 변경은 본부장·팀장 권한이 필요한 기능입니다.</p></div>
  <Modal v-if="xls" title="정산 보고서 엑셀 다운로드" @close="xls = false"><p>업로드일 기간을 정해 날인본이 접수된 구매요청을 보고서 형식 엑셀로 내려받습니다. 건마다 세부 항목(자료비 등)과 소계, 맨 아래 합계를 적고, 두 번째 시트에 건별 합계를 둡니다.</p>
    <div class="inline"><input class="field" type="date" v-model="x1"><span>~</span><input class="field" type="date" v-model="x2"><label class="check"><input type="checkbox" v-model="xc"> 취소 건 포함</label></div>
    <p class="muted" style="font-size:12px" id="xls-note">금액과 환율은 <b>날인본으로 올라온 참조권 구매신청서에 적힌 값 그대로</b>입니다(내려받는 날의 환율로 다시 계산하지 않음). 날인본을 아직 올리지 않은 건은 넣지 않습니다.</p>
    <template #foot><button class="btn ghost" @click="xls = false">닫기</button><button class="btn primary" id="xls-go" @click="download">내려받기</button></template></Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue';
import { api } from '@/api'; import { run, toast } from '@/composables/ui'; import { useAdmin, REQ_ST } from '@/composables/admin'; import { downloadSettlement } from '@/composables/report'; import { BANDS, num, ymd } from '@/domain/format';
const { me, lead } = useAdmin();
// 칸 순서 (12-21): 업로드일, 구매업체, CAS, 물질명, 톤수, 금액, 상태, 실무 담당자, 문서번호
const cols = [{ key: 'upload_dt', label: '업로드일' }, { key: 'company', label: '구매업체' }, { key: 'cas_no', label: 'CAS' }, { key: 'product_nm', label: '물질명' }, { key: 'band_no', label: '톤수' }, { key: 'amount_krw', label: '금액', cls: 'right' }, { key: 'status_cd', label: '상태' }, { key: 'owner_nm', label: '실무 담당자' }, { key: 'doc_no', label: '문서번호' }];
const list = ref([]), admins = ref([]), cas = ref(''), st = ref(''), mine = ref(false), xls = ref(false), x1 = ref(''), x2 = ref(''), xc = ref(false);
const flt = r => (!cas.value || r.cas_no.includes(cas.value.trim())) && (!st.value || r.status_cd === st.value) && (!mine.value || r.owner_admin_id === me.value.id);
async function load() { list.value = await api.listRequests(); admins.value = await api.listAdmins(); }
async function change(r, id) { const res = await run(() => api.changeOwner({ app_id: r.app_id, admin_id: +id })); toast(r.doc_no + ': ' + res.old_nm + ' → ' + res.new_nm + ' · ' + res.new_nm + ' 님에게 메일을 보냈습니다.'); await load(); }
async function download() { const d = await run(() => api.settlementRows({ from: x1.value, to: x2.value, include_cancel: xc.value })); if (!d.apps.length) { toast('조건에 맞는 접수 건이 없습니다. 기간을 바꿔 주세요.'); return; } await downloadSettlement(d); xls.value = false; }
onMounted(load);
</script>
<style scoped>#g :deep(.gq){max-width:170px}#xls{flex-shrink:0}.req-guide{margin:-8px 0 12px;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>
