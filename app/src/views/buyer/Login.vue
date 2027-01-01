<template>
  <section class="page">
    <div class="wrap">
      <h1>로그인</h1>
      <div class="auth panel">
        <form id="login-form" class="form" @submit.prevent="go()">
          <label for="uid">아이디</label><input id="uid" name="uid" v-model="id" autocomplete="username" />
          <label for="pw">비밀번호</label
          ><input id="pw" name="pw" type="password" v-model="pw" autocomplete="current-password" />
          <p id="login-msg" class="err" style="margin: 0">{{ err }}</p>
          <button class="btn primary" type="submit" :disabled="busy">로그인</button>
        </form>
        <nav class="auth-links" aria-label="로그인 도움">
          <router-link to="/find">아이디 찾기</router-link><router-link to="/find?tab=pw">비밀번호 찾기</router-link
          ><router-link to="/signup" class="go">회원가입</router-link>
        </nav>
        <TestNote>테스트 계정: hong01, test01 / test1234!</TestNote>
      </div>
    </div>
  </section>
  <InUseConfirm v-if="inUse" :message="inUse" @close="inUse = ''" @ok="go(true)" />
</template>
<script setup>
import { errMsg } from '@/composables/ui';
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api';
import { refreshSession } from '@/composables/session';
import { forgetChecks } from '@/composables/cartChecks';
import InUseConfirm from '@/components/InUseConfirm.vue';
import TestNote from '@/components/TestNote.vue';
import { safeNext } from '@/domain/safeNext';
const id = ref(''),
  pw = ref(''),
  err = ref(''),
  inUse = ref(''), // 다른 기기에서 사용 중이라는 안내 (NFR-12)
  busy = ref(false);
const router = useRouter(),
  route = useRoute();
async function go(force = false) {
  inUse.value = '';
  if (!id.value.trim() || !pw.value) {
    err.value = '아이디와 비밀번호를 입력해 주세요.';
    return;
  }
  busy.value = true;
  err.value = '';
  try {
    await api.memberLogin({ login_id: id.value.trim(), password: pw.value, force });
    forgetChecks();
    await refreshSession();
    router.push(safeNext(route.query.next));
  } catch (e) {
    if (e.code === 'IN_USE') inUse.value = e.message;
    else err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
</script>
