<template>
  <section class="page">
    <div class="wrap">
      <h1>아이디·비밀번호 찾기</h1>
      <div class="auth">
        <div class="tabs">
          <button :class="{ on: tab === 'id' }" type="button" @click="tab = 'id'">아이디 찾기</button
          ><button :class="{ on: tab === 'pw' }" type="button" @click="tab = 'pw'">비밀번호 찾기</button>
        </div>
        <div v-show="tab === 'id'" class="tabpane panel" id="t-id">
          <form class="form find-form" @submit.prevent="findId">
            <label>이름</label><input id="fi-name" v-model="a.name" required /><label>가입한 이메일</label
            ><input id="fi-email" type="email" v-model="a.email" required /><button class="btn primary">
              이메일로 받기
            </button>
          </form>
        </div>
        <div v-show="tab === 'pw'" class="tabpane panel" id="t-pw">
          <form class="form find-form" @submit.prevent="resetPw">
            <label>아이디</label><input id="fp-id" v-model="b.id" required /><label>가입한 이메일</label
            ><input id="fp-email" type="email" v-model="b.email" required /><button class="btn primary">
              임시 비밀번호 받기
            </button>
          </form>
        </div>
      </div>
    </div>
  </section>
  <Modal v-if="done" title="메일을 보냈습니다" @close="done = null"
    ><p>
      입력하신 이메일로 {{ done.kind === 'id' ? '아이디를' : '임시 비밀번호를' }} 보내 드렸습니다. 메일이 보이지 않으면
      스팸함도 확인해 주세요.<template v-if="done.kind === 'pw'">
        로그인 후 [내 정보]에서 비밀번호를 변경해 주세요.</template
      >
    </p>
    <TestNote v-if="done.test" plain
      >메일 내용: <b class="tcode">{{ done.test }}</b></TestNote
    >
    <template #foot><router-link class="btn primary" to="/login">로그인으로</router-link></template></Modal
  >
</template>
<script setup>
import { ref, reactive } from 'vue';
import { useRoute } from 'vue-router';
import Modal from '@/components/Modal.vue';
import TestNote from '@/components/TestNote.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
const tab = ref(useRoute().query.tab === 'pw' ? 'pw' : 'id'),
  a = reactive({ name: '', email: '' }),
  b = reactive({ id: '', email: '' }),
  done = ref(null);
async function findId() {
  const r = await run(() => api.findId({ member_nm: a.name.trim(), email: a.email.trim() }));
  done.value = { kind: 'id', test: r.test_login_id };
}
async function resetPw() {
  const r = await run(() => api.resetPassword({ login_id: b.id.trim(), email: b.email.trim() }));
  done.value = { kind: 'pw', test: r.test_temp };
}
</script>
