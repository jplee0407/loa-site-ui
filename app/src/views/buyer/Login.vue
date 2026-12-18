<template>
  <section class="wrap" style="padding:40px 20px;max-width:440px">
    <h1>로그인</h1>
    <form class="panel" @submit.prevent="go">
      <div class="form" style="grid-template-columns:90px 1fr"><label>아이디</label><input class="field" v-model="id" autocomplete="username" required><label>비밀번호</label><input class="field" type="password" v-model="pw" autocomplete="current-password" required></div>
      <div class="actions"><button class="btn primary" :disabled="busy">로그인</button></div>
      <p class="muted small">테스트 계정: hong01 / test1234!</p>
    </form>
  </section>
</template>
<script setup>
import { ref } from 'vue'; import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api'; import { run } from '@/composables/ui'; import { refreshSession } from '@/composables/session';
const id = ref(''), pw = ref(''), busy = ref(false); const router = useRouter(), route = useRoute();
async function go() { busy.value = true; try { await run(() => api.memberLogin({ login_id: id.value.trim(), password: pw.value })); await refreshSession(); router.push(route.query.next || '/'); } finally { busy.value = false; } }
</script>
