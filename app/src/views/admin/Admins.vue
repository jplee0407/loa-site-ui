<template>
  <h1>관리자 계정</h1>
  <p v-if="!lead" class="note" id="lead-note">계정 추가·수정·삭제·잠금 해제는 본부장·팀장만 할 수 있습니다.</p>
  <div id="g">
    <AgList :cols="cols" :rows="list" pager row-key="admin_id" :date-key="[{ key: 'reg_dt' }, { key: 'upd_dt' }]">
      <template #tools
        ><button class="btn sm primary" id="new" :disabled="!lead" @click="edit({ role_cd: 'STAFF', dept_nm: '' })">
          계정 추가
        </button></template
      >
      <template #c4="{ row }">{{ ROLE_NM[row.role_cd] }}</template>
      <template #c7="{ row }"
        ><span
          v-if="row.status_cd === 'LOCKED'"
          class="tag no"
          title="잠긴 계정 · [수정]이나 [잠금 해제]로 풀 수 있습니다"
          >🔒 잠금</span
        ><template v-else>사용</template></template
      >
      <template #c8="{ row }">{{ ymdhm(row.reg_dt) }}</template><template #c9="{ row }">{{
        row.upd_dt ? ymdhm(row.upd_dt) : '-'
      }}</template>
      <template #c10="{ row }"
        ><div class="btns" style="gap: 4px; margin: 0">
          <button class="btn sm" :data-ed="row.login_id" :disabled="!canEdit(row)" @click="edit(row)">수정</button
          ><button
            v-if="row.status_cd === 'LOCKED'"
            class="btn sm"
            :data-unlock="row.login_id"
            :disabled="!canEdit(row)"
            @click="unlock(row)"
          >
            잠금 해제</button
          ><button class="btn sm danger" :data-delac="row.login_id" :disabled="!canEdit(row)" @click="delRow = row">
            삭제
          </button>
        </div></template
      ></AgList
    >
  </div>
  <Modal v-if="f" :title="f.admin_id ? '관리자 계정 수정' : '관리자 계정 추가'" @close="f = null"
    ><div class="form" style="grid-template-columns: 110px 1fr">
      <label class="req">아이디</label><input id="ad-id" v-model="f.login_id" :disabled="!!f.admin_id" /><label
        class="req"
        >이름</label
      ><input id="ad-name" v-model="f.admin_nm" /><label class="req">이메일</label
      ><input id="ad-email" v-model="f.email" /><label>직책</label><input v-model="f.position_nm" /><label
        >회사 전화번호</label
      ><input v-tel v-model="f.tel_no" /><label>부서</label
      ><select id="ad-dept" v-model="f.dept_nm">
        <option value="">선택 안 함</option>
        <option v-for="t in teams" :key="t">{{ t }}</option></select
      ><label>권한</label
      ><select id="ad-role" v-model="f.role_cd" :disabled="!!f.admin_id && f.admin_id === me?.id">
        <option v-if="system || f.role_cd === 'SYSTEM'" value="SYSTEM">시스템관리자</option>
        <option value="LEAD">본부장/팀장</option>
        <option value="STAFF">실무 담당자</option></select
      ><label :class="{ req: !f.admin_id }">{{ f.admin_id ? '비밀번호 재설정' : '초기 비밀번호' }}</label
      ><input
        id="ad-pw"
        type="password"
        v-model="f.password"
        :placeholder="f.admin_id ? '바꿀 때만 입력' : ''"
        autocomplete="new-password"
      />
      <template v-if="f.admin_id"
        ><label>상태</label>
        <div>
          <select id="ad-st" class="field" v-model="f.status_cd" style="width: auto">
            <option value="ACTIVE">사용</option>
            <option value="LOCKED">잠금</option>
          </select>
          <small class="muted ad-st-note">{{
            orig.status_cd === 'LOCKED'
              ? f.status_cd === 'ACTIVE'
                ? ' 저장하면 잠금이 풀리고 실패 횟수가 0이 됩니다.'
                : " 비밀번호·인증코드 5회 실패 등으로 잠긴 계정입니다. '사용'으로 바꾸면 잠금 해제."
              : f.status_cd === 'LOCKED'
                ? ' 저장하면 이 계정은 로그인할 수 없습니다.'
                : ''
          }}</small>
        </div>
        <label>등록·갱신</label
        ><span class="muted" style="font-size: 13px; align-self: center"
          >최초 등록 {{ ymdhm(f.reg_dt) }} · 최근 갱신 {{ f.upd_dt ? ymdhm(f.upd_dt) : '-' }} · 최근 로그인
          {{ f.last_login_dt ? ymdhm(f.last_login_dt) : '-' }}</span
        ></template
      >
    </div>
    <template #foot
      ><button class="btn ghost" @click="f = null">취소</button
      ><button class="btn primary" id="ad-save" @click="save">{{ f.admin_id ? '저장' : '추가' }}</button></template
    ></Modal
  >
  <Modal v-if="delRow" title="관리자 계정 삭제" compact @close="delRow = null"
    ><p>
      <b>{{ delRow.admin_nm }}</b> 계정을 삭제할까요?
    </p>
    <p class="cm-sub">로그인할 수 없게 됩니다. 담당 물질과 구매요청은 다른 담당자를 지정해 주세요.</p>
    <template #foot
      ><button class="btn ghost" @click="delRow = null">취소</button
      ><button class="btn danger" data-ok @click="del">삭제</button></template
    ></Modal
  >
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { ymdhm } from '@/domain/format';
import { TEAMS } from '@/domain/teams';
import { ROLE_NM } from '@/domain/permission';
const { me, lead } = useAdmin();
const system = computed(() => me.value?.role === 'SYSTEM');
// 시스템관리자 계정은 시스템관리자만 고친다 (FR-51)
const canEdit = row => lead.value && (system.value || row.role_cd !== 'SYSTEM');
// 예전에 적은 부서도 그대로 저장할 수 있게 목록에 함께 보여 준다
const teams = computed(() => [...new Set([...TEAMS, orig.value.dept_nm].filter(Boolean))]);
const cols = [
  { key: 'login_id', label: '아이디' },
  { key: 'admin_nm', label: '이름' },
  { key: 'position_nm', label: '직책' },
  { key: 'dept_nm', label: '부서' },
  { key: 'role_cd', label: '권한', v: r => ROLE_NM[r.role_cd] },
  { key: 'tel_no', label: '회사 전화번호' },
  { key: 'email', label: '이메일' },
  { key: 'status_cd', label: '상태', v: r => (r.status_cd === 'LOCKED' ? '잠금' : '사용') },
  { key: 'reg_dt', label: '최초 등록일' },
  { key: 'upd_dt', label: '최근 갱신일' },
  { label: '', nosort: true }
];
const list = ref([]),
  f = ref(null),
  orig = ref({}),
  delRow = ref(null);
function edit(row) {
  orig.value = row;
  f.value = { ...row };
}
async function load() {
  list.value = await api.listAdmins();
}
async function save() {
  const st =
    f.value.admin_id && f.value.status_cd !== orig.value.status_cd
      ? f.value.status_cd === 'LOCKED'
        ? ' 계정을 잠갔습니다.'
        : ' 잠금을 해제했습니다.'
      : '';
  await run(() => api.saveAdmin(f.value), '저장했습니다.' + st);
  f.value = null;
  await load();
}
async function unlock(r) {
  await run(() => api.unlockAdmin({ admin_id: r.admin_id }), r.admin_nm + ' 계정 잠금을 해제했습니다. (감사로그 기록)');
  await load();
}
async function del() {
  await run(() => api.deleteAdmin({ admin_id: delRow.value.admin_id }), '계정을 삭제했습니다.');
  delRow.value = null;
  await load();
}
onMounted(load);
</script>
