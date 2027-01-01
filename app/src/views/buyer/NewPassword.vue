<template>
  <section class="page">
    <div class="wrap">
      <h1>새 비밀번호 정하기</h1>
      <div class="auth panel">
        <p class="np-lead">임시 비밀번호로 로그인했습니다.</p>
        <p class="muted np-sub">새 비밀번호를 정하면 바로 이용할 수 있습니다.</p>
        <form id="newpw" class="form np-form" @submit.prevent="submit">
          <label for="np1">새 비밀번호</label
          ><input id="np1" v-model="password" type="password" autocomplete="new-password" required />
          <div class="hint"><PwRules :pw="password" :uid="uid" /></div>
          <label for="np2">새 비밀번호 확인</label
          ><input id="np2" v-model="again" type="password" autocomplete="new-password" required />
          <p v-if="err" id="np-err" class="err" role="alert">{{ err }}</p>
          <button class="btn primary" type="submit" :disabled="busy">변경하고 시작하기</button>
        </form>
        <div class="auth-links"><a id="np-out" href="#" @click.prevent="signOut">로그아웃</a></div>
      </div>
    </div>
  </section>
</template>
<script setup>
// SCR-M-03-1 임시 비밀번호로 로그인하면 이 화면부터 나온다 (FR-12)
import PwRules from '@/components/PwRules.vue';
import { useNewPassword } from '@/composables/newPassword';
const { uid, password, again, err, busy, submit, signOut } = useNewPassword({
  save: 'changePassword',
  home: '/',
  login: '/login'
});
</script>
<style scoped>
.np-lead {
  margin: 0 0 4px;
  font-weight: 700;
}
.np-sub {
  margin: 0 0 16px;
  font-size: 14px;
}
.np-form {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.np-form .btn {
  width: 100%;
  margin-top: 6px;
}
.np-form .err {
  margin: 0;
}
</style>
