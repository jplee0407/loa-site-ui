<template>
  <section class="page"><div class="wrap">
    <h1>로그인</h1>
    <div class="auth panel"><form id="login-form" class="form" @submit.prevent="go">
      <label for="uid">아이디</label><input id="uid" name="uid" v-model="id" autocomplete="username">
      <label for="pw">비밀번호</label><input id="pw" name="pw" type="password" v-model="pw" autocomplete="current-password">
      <p id="login-msg" class="err" style="margin:0">{{ err }}</p>
      <button class="btn primary" type="submit" :disabled="busy">로그인</button></form>
      <div class="links"><router-link to="/todo/SCR-M-03">아이디·비밀번호 찾기</router-link><router-link to="/todo/SCR-M-02">회원가입</router-link></div>
      <p class="muted" style="font-size:12px;margin:10px 0 0">테스트 계정: hong01 / test1234!</p></div>
  </div></section>
</template>
<script setup>
import { ref } from 'vue'; import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api'; import { refreshSession } from '@/composables/session';
const id = ref(''), pw = ref(''), err = ref(''), busy = ref(false); const router = useRouter(), route = useRoute();
async function go() { if (!id.value.trim() || !pw.value) { err.value = '아이디와 비밀번호를 입력해 주세요.'; return; } busy.value = true; err.value = '';
  try { await api.memberLogin({ login_id: id.value.trim(), password: pw.value }); await refreshSession(); router.push(route.query.next || '/'); } catch (e) { err.value = e.message; } finally { busy.value = false; } }
</script>
