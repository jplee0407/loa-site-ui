<!-- 로그인 칸은 브라우저에 저장된 아이디·비밀번호가 저절로 채워지지 않게 off, new-password로 둔다 (상무 12-25) -->
<template>
  <div class="a-login">
    <div class="card">
      <h1 style="font-size: 22px; margin: 0 0 4px"><b style="color: #2563eb">LOA</b>HUB 관리자</h1>
      <p class="muted" style="margin: 0 0 18px; font-size: 13px">관리자 전용 페이지입니다</p>
      <form v-if="!step2" id="alogin" class="form" style="grid-template-columns: 1fr" @submit.prevent="go">
        <label for="aid">아이디</label><input id="aid" v-model="id" autocomplete="off" /><label for="apw"
          >비밀번호</label
        ><input id="apw" type="password" v-model="pw" autocomplete="new-password" />
        <p class="err" id="aerr">{{ err }}</p>
        <button class="btn primary" :disabled="busy">로그인</button
        ><TestNote>테스트 계정: lead(본부장/팀장), kim(실무 담당자) / test1234!</TestNote>
      </form>
      <form v-else id="acode" class="form" style="grid-template-columns: 1fr" @submit.prevent="verify()">
        <div class="acode-sent" role="status">
          <span class="acs-ic" aria-hidden="true">✉</span>
          <div>
            <b>인증코드를 메일로 보냈습니다</b><span class="acs-mail">{{ mask(step2.email) }}</span>
          </div>
        </div>
        <label for="acodev">인증코드</label>
        <div class="inline">
          <input
            class="field"
            id="acodev"
            v-model="code"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
            placeholder="6자리"
          /><span class="timer muted" id="atimer">{{ timer }}</span>
        </div>
        <p class="err" id="acerr">{{ err }}</p>
        <button class="btn primary" :disabled="busy">인증하고 로그인</button>
        <div class="btns" style="justify-content: space-between">
          <button class="link sm-link" type="button" @click="go">코드 다시 받기</button
          ><button class="link sm-link" type="button" @click="reset">처음으로</button>
        </div>
        <TestNote v-if="step2.test_code"
          >메일은 실제로 보내지 않습니다. 인증코드: <b class="tcode">{{ step2.test_code }}</b> (관리자 보안 > 시스템
          메일에도 기록)</TestNote
        >
      </form>
      <p id="afind" style="text-align: right; margin: 12px 0 0; font-size: 14px">
        <router-link to="/admin/find" style="color: #2563eb">아이디·비밀번호 찾기</router-link>
      </p>
    </div>
  </div>
  <InUseConfirm v-if="inUse" :message="inUse" @close="inUse = ''" @ok="verify(true)" />
  <MockBar />
</template>
<script setup>
import { errMsg } from '@/composables/ui';
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api';
import MockBar from '@/components/MockBar.vue';
import InUseConfirm from '@/components/InUseConfirm.vue';
import TestNote from '@/components/TestNote.vue';
import { setBodyClass } from '@/composables/body';
const id = ref(''),
  pw = ref(''),
  code = ref(''),
  step2 = ref(null),
  busy = ref(false),
  err = ref(''),
  inUse = ref(''), // 다른 기기에서 사용 중이라는 안내 (NFR-12)
  timer = ref('05:00');
const router = useRouter(),
  route = useRoute();
let t,
  left = 300;
const mask = e => (e || '').replace(/^(.{2}).*(@.*)$/, '$1***$2');
function tick() {
  clearInterval(t);
  left = 300;
  t = setInterval(() => {
    left = Math.max(0, left - 1);
    timer.value = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
  }, 1000);
}
async function go() {
  busy.value = true;
  err.value = '';
  try {
    step2.value = await api.adminLogin({ login_id: id.value.trim(), password: pw.value });
    code.value = '';
    tick();
  } catch (e) {
    err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
async function verify(force = false) {
  inUse.value = '';
  busy.value = true;
  err.value = '';
  try {
    await api.verifyAdminCode({ login_id: id.value.trim(), code: code.value, force });
    router.push(route.query.next || '/admin');
  } catch (e) {
    if (e.code === 'IN_USE') inUse.value = e.message;
    else err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
function reset() {
  step2.value = null;
  err.value = '';
  pw.value = '';
}
onMounted(() => setBodyClass('c-blue'));
onUnmounted(() => clearInterval(t));
</script>
<style scoped>
.sm-link {
  font-size: 13px;
}
</style>
