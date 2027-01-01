<template>
  <div class="a-login">
    <div class="card">
      <h1 style="display: flex; align-items: center; gap: 10px; font-size: 22px; margin: 0 0 4px">
        <span><b style="color: #2563eb">LOA</b>HUB 관리자</span><DevMark />
      </h1>
      <p class="np-lead">임시 비밀번호로 로그인했습니다.</p>
      <p class="muted np-sub">새 비밀번호를 정하면 바로 이용할 수 있습니다.</p>
      <form id="newpw" class="form" style="grid-template-columns: 1fr" @submit.prevent="submit">
        <label for="np1">새 비밀번호</label
        ><input id="np1" v-model="password" type="password" autocomplete="new-password" required />
        <PwRules :pw="password" :uid="uid" />
        <label for="np2">새 비밀번호 확인</label
        ><input id="np2" v-model="again" type="password" autocomplete="new-password" required />
        <p v-if="err" id="np-err" class="err" role="alert">{{ err }}</p>
        <button class="btn primary" type="submit" :disabled="busy">변경하고 시작하기</button>
      </form>
      <p class="np-out"><a id="np-out" href="#" @click.prevent="signOut">로그아웃</a></p>
    </div>
  </div>
  <MockBar />
</template>
<script setup>
// SCR-A-01-3 임시 비밀번호로 로그인하면 이 화면부터 나온다 (FR-58)
import { onMounted } from 'vue';
import DevMark from '@/components/DevMark.vue';
import MockBar from '@/components/MockBar.vue';
import PwRules from '@/components/PwRules.vue';
import { useNewPassword } from '@/composables/newPassword';
import { setBodyClass } from '@/composables/body';
const { uid, password, again, err, busy, submit, signOut } = useNewPassword({
  save: 'changeAdminPassword',
  home: '/admin',
  login: '/admin/login'
});
onMounted(() => setBodyClass('c-blue'));
</script>
<style scoped>
.np-lead {
  margin: 14px 0 4px;
  font-weight: 700;
}
.np-sub {
  margin: 0 0 16px;
  font-size: 13px;
}
.np-out {
  text-align: right;
  margin: 12px 0 0;
  font-size: 14px;
}
.np-out a {
  color: #2563eb;
}
</style>
