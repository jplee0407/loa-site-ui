<template>
  <h1>수신메일 조회</h1><p class="muted" style="margin:-8px 0 12px;font-size:14px">사이트에서 보낸 메일입니다. 구매자 문의·날인본 업로드·취소 같은 <b>업무 메일</b>을 먼저 보여 주고, 인증코드·계정 안내 같은 <b>시스템 메일</b>은 따로 모았습니다.</p><TestNote style="margin:-4px 0 12px">메일은 실제로 보내지 않고 여기에만 기록합니다(인증코드·임시 비밀번호는 가려서 기록).</TestNote>
  <div class="mail-grp" role="tablist" aria-label="메일 묶음">
    <button v-for="g in GROUPS" :key="g.v" type="button" role="tab" class="chip" :class="{ on: grp === g.v }" :data-grp="g.v" :aria-selected="grp === g.v" @click="pickGrp(g.v)">{{ g.t }} <b>{{ cnt(g.v) }}</b></button>
    <span class="muted mail-grp-help">{{ GROUPS.find(g => g.v === grp).help }}</span>
  </div>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="flt" row-key="mail_id" date-key="reg_dt" find-ph="제목·요청자·받는 사람 찾기">
    <template #tools><select class="field" id="f-k" v-model="k"><option value="">구분 전체</option><option v-for="c in kinds" :key="c" :value="c">{{ KIND[c] || c }}</option></select></template>
    <template #c0="{ row }"><span class="tag" :class="row.group_cd === 'SYS' ? '' : 'blue'">{{ KIND[row.mail_kind_cd] || row.mail_kind_cd }}</span></template>
    <template #c1="{ row }"><span :class="{ 'muted': row.req_type_cd === 'SYSTEM' }">{{ row.req_nm }}</span></template>
    <template #c2="{ row }"><button class="link nm1 mail-subj" :title="row.subject" @click="v = row">{{ row.subject }}</button></template>
    <template #c3="{ row }"><span class="nm1 mail-to" :title="row.to_addr">{{ row.to_addr }}</span></template>
    <template #c4="{ row }">{{ ymdhm(row.reg_dt) }}</template></MockGrid></div>
  <Modal v-if="v" title="메일 보기" wide @close="v = null"><div class="mail-view">
    <p class="mv-subj">{{ v.subject }}</p>
    <dl class="mv-meta"><dt>요청자</dt><dd>{{ v.req_nm }}</dd><dt>받는 사람</dt><dd>{{ v.to_addr }}</dd><dt>보낸 일시</dt><dd>{{ ymdhm(v.reg_dt) }}</dd></dl>
    <div class="note mv-body">{{ v.body }}</div></div><template #foot><button class="btn primary" @click="v = null">닫기</button></template></Modal>
</template>
<script setup>
// 수신메일 조회 (FR-50, SCR-A-09). 2026-12-20: 요청자 칸, 업무/시스템 메일 묶음(기본 = 업무 메일), 공통 기간 조회, 긴 제목 한 줄
import { ref, computed, onMounted } from 'vue'; import TestNote from '@/components/TestNote.vue'; import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue'; import { api } from '@/api'; import { ymdhm } from '@/domain/format';
const KIND = { INQUIRY: '문의', UPLOAD: '날인본 업로드', CANCEL: '취소', OWNER_CHANGE: '담당자 지정', AUTH_CODE: '인증코드', ACCOUNT_LOCK: '계정 잠금', FIND_ID: '아이디 찾기', RESET_PWD: '비밀번호 재설정' };
const GROUPS = [
  { v: 'BIZ', t: '업무 메일', help: '구매자·관리자의 업무로 보낸 메일(문의·날인본 업로드·취소·담당자 지정)' },
  { v: 'SYS', t: '시스템 메일', help: 'LOAHUB 시스템이 보낸 인증코드·계정 잠금·아이디 찾기·비밀번호 재설정' },
  { v: '', t: '전체', help: '모든 메일' }];
const cols = [{ key: 'mail_kind_cd', label: '구분' }, { key: 'req_nm', label: '요청자' }, { key: 'subject', label: '제목' }, { key: 'to_addr', label: '받는 사람' }, { key: 'reg_dt', label: '보낸 일시' }];
const list = ref([]), k = ref(''), grp = ref('BIZ'), v = ref(null);
const cnt = g => list.value.filter(r => !g || r.group_cd === g).length;
const kinds = computed(() => Object.keys(KIND).filter(c => !grp.value || list.value.some(r => r.mail_kind_cd === c && r.group_cd === grp.value) || (grp.value === 'BIZ' ? ['INQUIRY', 'UPLOAD', 'CANCEL', 'OWNER_CHANGE'] : ['AUTH_CODE', 'ACCOUNT_LOCK', 'FIND_ID', 'RESET_PWD']).includes(c)));
function pickGrp(g) { grp.value = g; if (k.value && !kinds.value.includes(k.value)) k.value = ''; }
const flt = r => (!grp.value || r.group_cd === grp.value) && (!k.value || r.mail_kind_cd === k.value);
onMounted(async () => { list.value = await api.listMails(); });
</script>
<style scoped>
.mail-grp { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 0 0 10px; }
.mail-grp-help { font-size: 12.5px; margin-left: 6px; }
.chip { border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 5px 14px; font: inherit; font-size: 13.5px; color: #475569; cursor: pointer; }
.chip b { margin-left: 2px; color: var(--ink); }
.chip.on { background: var(--navy); border-color: var(--navy); color: #fff; } .chip.on b { color: #fff; }
.mail-subj { display: inline-block; max-width: 560px; text-align: left; vertical-align: middle; }
.mail-to { display: inline-block; max-width: 220px; vertical-align: middle; }
.mail-view { overflow-wrap: anywhere; }
.mv-subj { font-weight: 700; font-size: 16px; margin: 0 0 10px; line-height: 1.45; }
.mv-meta { display: grid; grid-template-columns: 80px 1fr; gap: 4px 10px; margin: 0 0 12px; font-size: 13px; }
.mv-meta dt { color: var(--muted); } .mv-meta dd { margin: 0; }
.mv-body { white-space: pre-line; margin: 0; }
</style>
