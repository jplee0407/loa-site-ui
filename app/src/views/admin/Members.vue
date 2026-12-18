<template>
  <h1>회원 목록</h1>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="r => !st || r.status_cd === st" row-key="member_id">
    <template #tools><select class="field" id="f-s" v-model="st"><option value="">상태 전체</option><option value="ACTIVE">정상</option><option value="WITHDRAWN">탈퇴</option></select></template>
    <template #c4="{ row }">{{ SIZE_NM[row.company_size_cd] }}</template><template #c5="{ row }">{{ ymdhm(row.last_login_dt) || '-' }}</template>
    <template #c6="{ row }"><span class="tag" :class="row.status_cd === 'WITHDRAWN' ? 'no' : 'ok'">{{ row.status_cd === 'WITHDRAWN' ? '탈퇴' : '정상' }}</span></template>
    <template #c7="{ row }"><button class="btn sm" :data-ed="row.login_id" @click="ed = { ...row }">수정</button></template></MockGrid></div>
  <Modal v-if="ed" title="회원 정보 수정" @close="ed = null"><div class="form" style="grid-template-columns:120px 1fr"><label>아이디</label><input :value="ed.login_id" disabled><label>이름</label><input id="me-name" v-model="ed.member_nm"><label>회사명</label><input v-model="ed.company_nm"><label>대표자</label><input v-model="ed.ceo_nm"><label>기업 구분</label><select v-model="ed.company_size_cd"><option v-for="(v, k) in SIZE_NM" :key="k" :value="k">{{ v }}</option></select><label>휴대폰</label><input v-model="ed.phone_no"><label>이메일</label><input v-model="ed.email"></div><p class="muted" style="font-size:12px">아이디는 바꿀 수 없습니다.</p>
    <template #foot><button class="btn ghost" @click="ed = null">취소</button><button class="btn primary" @click="save">저장</button></template></Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue';
import { api } from '@/api'; import { run } from '@/composables/ui'; import { SIZE_NM, ymdhm } from '@/domain/format';
const cols = [{ key: 'company_nm', label: '회사명' }, { key: 'biz_no', label: '사업자등록번호' }, { key: 'login_id', label: '아이디' }, { key: 'member_nm', label: '이름' }, { key: 'company_size_cd', label: '기업 구분' }, { key: 'last_login_dt', label: '최근 로그인' }, { key: 'status_cd', label: '상태' }, { label: '', nosort: true }];
const list = ref([]), st = ref(''), ed = ref(null);
async function load() { list.value = await api.listMembers(); }
async function save() { await run(() => api.saveMember(ed.value), '저장했습니다.'); ed.value = null; await load(); }
onMounted(load);
</script>
