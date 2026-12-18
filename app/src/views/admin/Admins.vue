<template>
  <h1>관리자 계정 관리</h1><p v-if="!lead" class="note" id="lead-note">계정 추가·수정·삭제·잠금 해제는 본부장/팀장만 할 수 있습니다.</p>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager row-key="admin_id">
    <template #tools><button class="btn sm primary" id="new" :disabled="!lead" @click="f = { role_cd: 'STAFF' }">계정 추가</button></template>
    <template #c4="{ row }">{{ row.role_cd === 'LEAD' ? '본부장/팀장' : '실무 담당자' }}</template>
    <template #c7="{ row }"><span v-if="row.status_cd === 'LOCKED'" class="tag no" title="비밀번호·인증코드 5회 실패">🔒 잠금</span><template v-else>사용</template></template>
    <template #c8="{ row }"><div class="btns" style="gap:4px;margin:0"><button class="btn sm" :data-ed="row.login_id" :disabled="!lead" @click="f = { ...row }">수정</button><button v-if="row.status_cd === 'LOCKED'" class="btn sm" :data-unlock="row.login_id" :disabled="!lead" @click="unlock(row)">잠금 해제</button><button class="btn sm danger" :data-delac="row.login_id" :disabled="!lead" @click="delRow = row">삭제</button></div></template></MockGrid></div>
  <Modal v-if="f" :title="f.admin_id ? '관리자 계정 수정' : '관리자 계정 추가'" @close="f = null"><div class="form" style="grid-template-columns:110px 1fr"><label class="req">아이디</label><input id="ad-id" v-model="f.login_id" :disabled="!!f.admin_id"><label class="req">이름</label><input id="ad-name" v-model="f.admin_nm"><label class="req">이메일</label><input id="ad-email" v-model="f.email"><label>직책</label><input v-model="f.position_nm"><label>회사 전화번호</label><input v-model="f.tel_no"><label>부서</label><input v-model="f.dept_nm"><label>권한</label><select id="ad-role" v-model="f.role_cd"><option value="LEAD">본부장/팀장</option><option value="STAFF">실무 담당자</option></select><label :class="{ req: !f.admin_id }">{{ f.admin_id ? '비밀번호 재설정' : '초기 비밀번호' }}</label><input id="ad-pw" type="password" v-model="f.password" :placeholder="f.admin_id ? '바꿀 때만 입력' : ''" autocomplete="new-password"></div>
    <template #foot><button class="btn ghost" @click="f = null">취소</button><button class="btn primary" id="ad-save" @click="save">{{ f.admin_id ? '저장' : '추가' }}</button></template></Modal>
  <Modal v-if="delRow" title="관리자 계정 삭제" @close="delRow = null"><p><b>{{ delRow.admin_nm }}</b> 계정을 삭제할까요? 삭제하면 로그인할 수 없고, 이 계정이 담당한 물질·구매요청의 담당자는 다시 지정해야 합니다. 활동 기록은 감사로그에 남습니다.</p>
    <template #foot><button class="btn ghost" @click="delRow = null">취소</button><button class="btn danger" data-ok @click="del">삭제</button></template></Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue';
import { api } from '@/api'; import { run } from '@/composables/ui'; import { useAdmin } from '@/composables/admin';
const { lead } = useAdmin();
const cols = [{ key: 'login_id', label: '아이디' }, { key: 'admin_nm', label: '이름' }, { key: 'position_nm', label: '직책' }, { key: 'dept_nm', label: '부서' }, { key: 'role_cd', label: '권한' }, { key: 'tel_no', label: '회사 전화번호' }, { key: 'email', label: '이메일' }, { key: 'status_cd', label: '상태' }, { label: '', nosort: true }];
const list = ref([]), f = ref(null), delRow = ref(null);
async function load() { list.value = await api.listAdmins(); }
async function save() { await run(() => api.saveAdmin(f.value), '저장했습니다.'); f.value = null; await load(); }
async function unlock(r) { await run(() => api.unlockAdmin({ admin_id: r.admin_id }), r.admin_nm + ' 계정 잠금을 해제했습니다. (감사로그 기록)'); await load(); }
async function del() { await run(() => api.deleteAdmin({ admin_id: delRow.value.admin_id }), '계정을 삭제했습니다. (감사로그 기록)'); delRow.value = null; await load(); }
onMounted(load);
</script>
