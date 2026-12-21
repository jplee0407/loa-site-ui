<template>
  <section class="hero">
    <div class="wrap">
      <h1>LOA 참조권 구매</h1>
      <p class="lead">화평법 등록에 필요한 LOA 참조권을 물질별로 찾아보세요.</p>
      <SearchForm />
      <p v-if="!member" id="home-auth" class="home-auth">
        <span class="nw"
          ><router-link to="/login">로그인</router-link><span aria-hidden="true"> · </span
          ><router-link to="/signup">회원가입</router-link></span
        >
      </p>
    </div>
  </section>
  <NoticePopups />
</template>
<script setup>
import { computed } from 'vue';
import SearchForm from '@/components/SearchForm.vue';
import NoticePopups from '@/components/NoticePopups.vue';
import { auth } from '@/composables/session';
const member = computed(() => auth.user && auth.user.type === 'MEMBER');
</script>
<style scoped>
.home-auth {
  margin: 2px 0 0;
  font-size: 14px;
  color: var(--muted);
}
.home-auth a {
  color: var(--navy);
  font-weight: 600;
  text-decoration: none;
}
.home-auth a:hover {
  text-decoration: underline;
}
.home-auth .nw {
  white-space: nowrap;
}
</style>
