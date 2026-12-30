<!-- SCR-A-01-4 관리자 사이트 중지 안내: 중지 시간에 실무 담당자에게 보인다. 본부장/팀장은 로그인해서 계속 쓴다 -->
<template>
  <div class="svc-page">
    <p class="am-brand"><b>LOA</b>HUB 관리자</p>
    <ServiceNoticeCard v-if="n" :n="n" :seller="seller">
      <div class="am-btns">
        <button class="btn primary" type="button" id="am-retry" @click="retry">다시 확인</button>
      </div>
      <p class="am-lead">
        본부장/팀장은 중지 중에도 이용할 수 있습니다.
        <router-link :to="{ name: 'a-login', query: { ...$route.query, lead: 1 } }" id="am-login"
          >본부장/팀장 로그인</router-link
        >
      </p>
    </ServiceNoticeCard>
    <p class="am-foot">LOAHUB · ㈜티오이십일</p>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ServiceNoticeCard from '@/components/ServiceNoticeCard.vue';
import { api } from '@/api';
import { loadAdminNotice } from '@/composables/serviceNotice';
import { setBodyClass } from '@/composables/body';
import { safeNext } from '@/domain/safeNext';
const route = useRoute(),
  router = useRouter(),
  preview = !!route.query.preview; // 설정 화면의 [저장된 안내 화면 열기]
const n = ref(null),
  seller = ref(null);
async function retry() {
  n.value = await loadAdminNotice(true);
  if (n.value.state !== 'ACTIVE' && !preview) router.replace(safeNext(route.query.next, '/admin'));
}
onMounted(async () => {
  setBodyClass('c-blue svc-body-bg');
  await retry();
  seller.value = await api.getSeller().catch(() => null);
});
</script>
<style scoped>
.svc-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 48px 16px 32px;
  background: linear-gradient(180deg, #e8edf5 0%, #f8fafc 60%);
}
.am-brand {
  margin: 0 0 24px;
  text-align: center;
  font-size: 22px;
  font-weight: 700;
}
.am-brand b {
  color: #2563eb;
}
.am-btns {
  margin-top: 22px;
}
.am-btns .btn {
  min-width: 140px;
}
.am-lead {
  margin: 20px 0 0;
  padding-top: 16px;
  border-top: 1px solid #e2e8f0;
  color: #64748b;
  font-size: 13px;
}
.am-lead a {
  margin-left: 6px;
  color: #2563eb;
  font-weight: 700;
}
.am-foot {
  margin-top: 24px;
  text-align: center;
  color: #94a3b8;
  font-size: 12px;
}
</style>
