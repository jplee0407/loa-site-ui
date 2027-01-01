<template>
  <div class="a-login">
    <div class="card">
      <h1 style="display: flex; align-items: center; gap: 10px; font-size: 22px; margin: 0 0 4px">
        <span><b style="color: #2563eb">LOA</b>HUB 관리자</span><DevMark />
      </h1>
      <p class="muted" style="margin: 0 0 18px; font-size: 13px">관리자 전용 페이지입니다</p>
      <div class="tabs">
        <button :class="{ on: tab === 'id' }" type="button" @click="tab = 'id'">아이디 찾기</button
        ><button :class="{ on: tab === 'pw' }" type="button" @click="tab = 'pw'">비밀번호 찾기</button>
      </div>
      <div v-show="tab === 'id'" class="tabpane" id="t-id">
        <form class="form find-form" style="grid-template-columns: 1fr" @submit.prevent="fid">
          <label>이름</label><input id="af-name" v-model="a.n" required /><label>등록된 회사 이메일</label
          ><input id="af-email" type="email" v-model="a.e" required /><button class="btn primary">
            이메일로 아이디 받기
          </button>
        </form>
      </div>
      <div v-show="tab === 'pw'" class="tabpane" id="t-pw">
        <form class="form find-form" style="grid-template-columns: 1fr" @submit.prevent="fpw">
          <label>아이디</label><input v-model="b.id" required /><label>등록된 회사 이메일</label
          ><input type="email" v-model="b.e" required /><button class="btn primary">임시 비밀번호 받기</button>
        </form>
      </div>
      <p v-if="msg" class="note" style="font-size: 13px">{{ msg }}</p>
      <TestNote v-if="test" plain
        >메일 내용: <b class="tcode">{{ test }}</b></TestNote
      >
      <p class="muted" style="font-size: 12px; margin-top: 12px">
        메일이 보이지 않으면 스팸함도 확인해 주세요. 이메일 주소가 바뀌었다면 본부장·팀장에게 요청해 주세요.
      </p>
      <nav class="auth-links"><router-link to="/admin/login">로그인으로</router-link></nav>
    </div>
  </div>
  <MockBar />
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import DevMark from '@/components/DevMark.vue';
import MockBar from '@/components/MockBar.vue';
import TestNote from '@/components/TestNote.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { setBodyClass } from '@/composables/body';
const tab = ref(useRoute().query.tab === 'pw' ? 'pw' : 'id'),
  a = reactive({ n: '', e: '' }),
  b = reactive({ id: '', e: '' }),
  msg = ref(''),
  test = ref('');
async function fid() {
  const r = await run(() => api.findAdminId({ admin_nm: a.n.trim(), email: a.e.trim() }));
  msg.value = '등록된 이메일로 아이디를 보내 드렸습니다. 메일함을 확인해 주세요.';
  test.value = r.test_login_id;
}
async function fpw() {
  const r = await run(() => api.resetAdminPassword({ login_id: b.id.trim(), email: b.e.trim() }));
  msg.value = '등록된 이메일로 임시 비밀번호를 보내 드렸습니다. 로그인 후 비밀번호를 변경해 주세요.';
  test.value = r.test_temp;
}
onMounted(() => setBodyClass('c-blue'));
</script>
