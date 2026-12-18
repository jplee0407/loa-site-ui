<template>
  <section class="wrap" style="padding:60px 20px;max-width:460px">
    <h1>관리자 로그인</h1>
    <form v-if="!step2" class="panel" @submit.prevent="go">
      <div class="form" style="grid-template-columns:90px 1fr"><label>아이디</label><input class="field" v-model="id" required><label>비밀번호</label><input class="field" type="password" v-model="pw" required></div>
      <div class="actions"><button class="btn primary" :disabled="busy">다음</button></div>
      <p class="muted small">테스트 계정: lead(본부장/팀장), kim(실무 담당자) / test1234!</p>
    </form>
    <form v-else class="panel" @submit.prevent="verify">
      <p>{{ step2.email }}로 보낸 6자리 인증코드를 넣어 주세요. (5분간 유효)</p>
      <p class="note warn small">테스트 단계: 메일 대신 여기에 표시합니다 → <b>{{ step2.test_code }}</b> (수신메일 조회에도 기록됨)</p>
      <input class="field" v-model="code" inputmode="numeric" maxlength="6" required>
      <div class="actions"><button type="button" class="btn ghost" @click="step2 = null">처음으로</button><button class="btn primary" :disabled="busy">로그인</button></div>
    </form>
  </section>
</template>
<script setup>
import { ref } from 'vue'; import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api'; import { run } from '@/composables/ui';
const id = ref(''), pw = ref(''), code = ref(''), step2 = ref(null), busy = ref(false); const router = useRouter(), route = useRoute();
async function go() { busy.value = true; try { step2.value = await run(() => api.adminLogin({ login_id: id.value.trim(), password: pw.value })); } finally { busy.value = false; } }
async function verify() { busy.value = true; try { await run(() => api.verifyAdminCode({ login_id: id.value.trim(), code: code.value })); router.push(route.query.next || '/admin'); } finally { busy.value = false; } }
</script>
