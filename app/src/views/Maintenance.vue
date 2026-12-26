<!-- SCR-P-08 서비스 중지 안내 화면 (FR-80): 중지 시간에 구매자·공개 화면 대신 보여 준다. 관리자 미리보기: ?preview=1 -->
<template>
  <div class="svc-page">
    <div class="svc-logo">
      <img
        :src="base + 'img/logo-loahub.svg'"
        alt="LOAHUB"
        height="30"
        @error="e => (e.target.style.display = 'none')"
      />
    </div>
    <ServiceNoticeCard v-if="n" :n="n" :seller="seller">
      <div class="svc-btns">
        <button class="btn primary" id="svc-retry" type="button" @click="retry">다시 확인</button>
      </div>
      <p v-if="preview" class="svc-preview">관리자 미리보기입니다. 지금 상태: {{ STATE[n.state] || n.state }}</p>
    </ServiceNoticeCard>
    <p class="svc-foot">LOAHUB · ㈜티오이십일</p>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ServiceNoticeCard from '@/components/ServiceNoticeCard.vue';
import { api } from '@/api';
import { loadServiceNotice } from '@/composables/serviceNotice';
import { setBodyClass } from '@/composables/body';
import { safeNext } from '@/domain/safeNext';
const base = import.meta.env.BASE_URL,
  route = useRoute(),
  router = useRouter(),
  preview = !!route.query.preview;
const STATE = { OFF: '사용 안 함', WAIT: '시작 전', NOTICE: '예고 중', ACTIVE: '중지 중', ENDED: '끝남' };
const n = ref(null),
  seller = ref(null);
async function retry() {
  const d = await loadServiceNotice(true);
  if (d.state !== 'ACTIVE' && !preview) router.replace(safeNext(route.query.next));
  else n.value = d;
}
onMounted(async () => {
  setBodyClass('c-blue svc-body-bg');
  n.value = await loadServiceNotice(true);
  if (n.value.state !== 'ACTIVE' && !preview) {
    router.replace(safeNext(route.query.next));
    return;
  }
  try {
    seller.value = await api.getSeller();
  } catch (e) {
    /* */
  }
});
</script>
<style scoped>
.svc-page {
  min-height: 100vh;
  padding: 48px 16px 32px;
  background: linear-gradient(180deg, #eef3fb 0%, #f8fafc 60%);
}
.svc-logo {
  text-align: center;
  margin-bottom: 24px;
  min-height: 30px;
}
.svc-btns {
  margin-top: 22px;
}
.svc-btns .btn {
  min-width: 140px;
}
.svc-preview {
  margin: 16px 0 0;
  font-size: 12.5px;
  color: #b45309;
}
.svc-foot {
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
  margin-top: 24px;
}
</style>
