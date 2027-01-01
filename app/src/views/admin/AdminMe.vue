<template>
  <h1>내 정보</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    로그인한 관리자 본인의 정보를 확인하고 고칩니다. 아이디·권한·계정 상태는 본부장/팀장이 [관리자 계정 관리]에서
    바꿉니다.
  </p>
  <div v-if="me" class="two">
    <div class="panel">
      <h2>계정 정보</h2>
      <dl class="kv" id="me-acct">
        <dt>아이디</dt>
        <dd>{{ me.login_id }}</dd>
        <dt>권한</dt>
        <dd>{{ ROLE_NM[me.role_cd] }}</dd>
        <dt>상태</dt>
        <dd>{{ me.status_cd === 'ACTIVE' ? '사용' : '잠금' }}</dd>
        <dt>최초 등록일</dt>
        <dd>{{ ymdhm(me.reg_dt) || '-' }}</dd>
        <dt>최근 갱신일</dt>
        <dd>{{ ymdhm(me.upd_dt) || '-' }}</dd>
        <dt>최근 로그인</dt>
        <dd>{{ ymdhm(me.last_login_dt) || '-' }}</dd>
      </dl>
      <h2 style="margin-top: 18px">비밀번호 변경</h2>
      <form id="me-pw" class="form" @submit.prevent="changePw">
        <label>현재 비밀번호</label
        ><input class="field" type="password" v-model="pw0" autocomplete="current-password" />
        <label>새 비밀번호</label>
        <div>
          <input class="field" type="password" v-model="pw1" autocomplete="new-password" /><PwRules
            :pw="pw1"
            :uid="me.login_id"
          />
        </div>
        <label>새 비밀번호 확인</label><input class="field" type="password" v-model="pw2" autocomplete="new-password" />
        <span></span>
        <div>
          <p class="err" id="me-pw-err">{{ pwErr }}</p>
          <button class="btn primary" :disabled="busy">비밀번호 변경</button>
        </div>
      </form>
    </div>
    <div class="panel">
      <h2>담당자 정보 <small class="muted">견적서의 견적 담당자 칸에도 쓰입니다</small></h2>
      <form id="me-form" class="form" @submit.prevent="save">
        <label>이름 *</label><input class="field" v-model="f.admin_nm" maxlength="50" /> <label>직책</label
        ><input class="field" v-model="f.position_nm" maxlength="50" /> <label>부서</label
        ><select class="field" id="me-dept" v-model="f.dept_nm">
          <option value="">선택 안 함</option>
          <option v-for="t in teams" :key="t">{{ t }}</option>
        </select>
        <label>회사 전화번호</label
        ><input v-tel class="field" v-model="f.tel_no" maxlength="20" placeholder="02-0000-0000" />
        <label>이메일 *</label>
        <div>
          <input class="field" type="email" v-model="f.email" maxlength="100" />
          <p class="muted" style="font-size: 12px; margin: 4px 0 0">로그인 인증코드와 업무 알림이 이 주소로 갑니다.</p>
        </div>
        <template v-if="mailChg"
          ><label>현재 비밀번호 *</label>
          <div>
            <input class="field" id="me-cur" type="password" v-model="f.current" autocomplete="current-password" />
            <p class="muted" style="font-size: 12px; margin: 4px 0 0">
              이메일을 바꾸려면 현재 비밀번호를 입력해 주세요.
            </p>
          </div></template
        >
        <span></span>
        <div>
          <p class="err" id="me-err">{{ err }}</p>
          <button class="btn primary" :disabled="busy || !dirty">저장</button>
        </div>
      </form>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import PwRules from '@/components/PwRules.vue';
import { api } from '@/api';
import { toast, errMsg } from '@/composables/ui';
import { useDirty } from '@/composables/adminTabs';
import { ymdhm } from '@/domain/format';
import { TEAMS } from '@/domain/teams';
import { ROLE_NM } from '@/domain/permission';
const me = ref(null),
  busy = ref(false),
  err = ref(''),
  pwErr = ref(''),
  pw0 = ref(''),
  pw1 = ref(''),
  pw2 = ref('');
// 예전에 적은 부서도 그대로 저장할 수 있게 목록에 함께 보여 준다
const teams = computed(() => [...new Set([...TEAMS, me.value && me.value.dept_nm].filter(Boolean))]);
const KEYS = ['admin_nm', 'position_nm', 'dept_nm', 'tel_no', 'email'];
const f = reactive({ admin_nm: '', position_nm: '', dept_nm: '', tel_no: '', email: '', current: '' });
const mailChg = computed(
  () => !!me.value && f.email.trim().toLowerCase() !== String(me.value.email || '').toLowerCase()
);
const dirty = computed(() => !!me.value && KEYS.some(k => String(f[k] || '').trim() !== String(me.value[k] || '')));
useDirty(() => dirty.value || !!(pw0.value || pw1.value || pw2.value));
async function load() {
  me.value = await api.getMyAdmin();
  KEYS.forEach(k => {
    f[k] = me.value[k] || '';
  });
  f.current = '';
}
async function save() {
  err.value = '';
  busy.value = true;
  try {
    await api.updateMyAdmin({ ...f });
    await load();
    window.dispatchEvent(new Event('admin-me-changed'));
    toast('내 정보를 저장했습니다.');
  } catch (e) {
    err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
async function changePw() {
  pwErr.value = '';
  if (!pw0.value || !pw1.value) {
    pwErr.value = '현재 비밀번호와 새 비밀번호를 입력해 주세요.';
    return;
  }
  if (pw1.value !== pw2.value) {
    pwErr.value = '새 비밀번호와 확인 값이 다릅니다. 다시 입력해 주세요.';
    return;
  }
  busy.value = true;
  try {
    await api.changeAdminPassword({ current: pw0.value, password: pw1.value });
    pw0.value = pw1.value = pw2.value = '';
    await load();
    toast('비밀번호를 변경했습니다. 다음 로그인부터 새 비밀번호를 쓰세요.');
  } catch (e) {
    pwErr.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
