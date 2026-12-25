<template>
  <header id="site-head" class="site-head">
    <div v-if="svc && svc.state === 'NOTICE'" class="svc-bar" id="svc-bar" role="status">
      <div class="wrap">
        <b>{{ KINDS[svc.kind_cd] || '안내' }} 예정</b
        ><span>{{ periodText(svc) }} 동안 서비스를 이용하실 수 없습니다.</span
        ><span class="svc-bar-t">{{ svc.title }}</span>
      </div>
    </div>
    <div class="wrap">
      <router-link class="logo" to="/" aria-label="LOAHUB LOA 참조권 구매 홈">
        <svg class="brand-icon" viewBox="-22 -24 44 48" aria-hidden="true">
          <polygon
            class="bi-line"
            points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10"
            fill="none"
            stroke-width="3.2"
            stroke-linejoin="round"
          />
          <g class="bi-line" stroke-width="2.4">
            <line x1="0" y1="0" x2="0" y2="-20" />
            <line x1="0" y1="0" x2="17.3" y2="10" />
            <line x1="0" y1="0" x2="-17.3" y2="10" />
          </g>
          <circle class="bi-core" r="6" />
          <circle class="bi-node" cx="0" cy="-20" r="4" />
          <circle class="bi-node" cx="17.3" cy="10" r="4" />
          <circle class="bi-node" cx="-17.3" cy="10" r="4" /></svg
        ><span class="brand"><b>LOA</b>HUB</span><span class="svc">LOA 참조권 구매</span>
      </router-link>
      <nav class="head-menu" aria-label="안내 메뉴">
        <router-link
          class="guide-link"
          to="/guide/loa"
          :class="{ 'router-link-active': $route.path.startsWith('/guide') }"
          >이용 안내</router-link
        >
        <router-link class="notice-link" to="/notices"
          >공지사항<span v-if="hasNew" class="new-badge" aria-label="새 공지">New</span></router-link
        >
      </nav>
      <nav class="head-nav" aria-label="내 메뉴">
        <template v-if="member">
          <router-link class="cart-link" to="/cart" aria-label="견적 카트"
            ><svg
              class="cart-ico"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="20" r="1.4" />
              <circle cx="18" cy="20" r="1.4" />
              <path d="M2.5 3.5h2.6l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2l1.6-6.8H6.1" /></svg
            ><span class="cart-txt">견적 카트</span> <span class="cart-count">{{ cartCount }}</span></router-link
          >
          <router-link class="pc-only" to="/mypage"
            >마이페이지<span v-if="waitCount" class="up-badge" id="up-badge" title="날인본을 올려야 할 구매신청"
              >업로드 대기 {{ waitCount }}</span
            ></router-link
          ><span class="member pc-only" :title="who">{{ auth.user.name }} 님</span
          ><a class="pc-only" href="#" @click.prevent="out">로그아웃</a>
        </template>
        <template v-else-if="!newPw"
          ><router-link class="pc-only" to="/login">로그인</router-link
          ><router-link class="pc-only" to="/signup">회원가입</router-link></template
        >
        <button
          class="menu-btn"
          type="button"
          :aria-expanded="menuOpen"
          aria-controls="m-menu"
          aria-label="메뉴"
          @click="menuOpen = !menuOpen"
        >
          {{ menuOpen ? '✕' : '☰' }}
        </button>
      </nav>
    </div>
    <!-- 좁은 화면(휴대폰) 메뉴: ☰을 누르면 펼침 -->
    <nav v-if="menuOpen" id="m-menu" class="m-menu" aria-label="전체 메뉴" @click="menuOpen = false">
      <router-link to="/guide/loa">이용 안내</router-link>
      <router-link to="/notices">공지사항<span v-if="hasNew" class="new-badge">New</span></router-link>
      <template v-if="member"
        ><router-link to="/cart"
          >견적 카트 <span class="cart-count">{{ cartCount }}</span></router-link
        ><router-link to="/mypage"
          >마이페이지<span v-if="waitCount" class="up-badge">업로드 대기 {{ waitCount }}</span></router-link
        >
        <div class="m-who">
          {{ auth.user.name }} 님 <small>{{ who }}</small>
        </div>
        <a href="#" @click.prevent="out">로그아웃</a></template
      >
      <template v-else-if="!newPw"
        ><router-link to="/login">로그인</router-link><router-link to="/signup">회원가입</router-link></template
      >
    </nav>
  </header>
  <main><router-view :key="$route.path" /></main>
  <footer id="site-foot" class="site-foot">
    <div class="wrap">
      <div class="foot-logo">
        <img :src="base + 'img/logo-to21-footer.png'" alt="티오이십일" width="76" height="26" />
      </div>
      <div>
        <nav class="foot-links" aria-label="바닥글 메뉴">
          <a href="https://www.to21.co.kr/" target="_blank" rel="noopener">기업소개</a
          ><router-link to="/guide/loa">LOA 참조권이란</router-link
          ><router-link to="/guide/process">구매 절차</router-link
          ><router-link to="/guide/faq">자주 묻는 질문</router-link
          ><router-link to="/privacy">개인정보처리방침</router-link><router-link to="/terms">이용약관</router-link>
        </nav>
        <div class="foot-info">
          <p v-if="seller">
            <span>{{ seller.zip_cd }} {{ seller.addr1 }} {{ seller.addr2 }}</span
            ><span class="sep"> </span><span>Tel. {{ seller.tel_no }}</span
            ><span class="sep"> </span><span>Fax. {{ seller.fax_no }}</span
            ><span class="sep"> </span><span>E-mail. {{ seller.email }}</span>
          </p>
          <p>COPYRIGHT ⓒ TO21. ALL RIGHTS RESERVED.</p>
        </div>
      </div>
    </div>
  </footer>
  <MockBar />
</template>
<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import MockBar from '@/components/MockBar.vue';
import { keepTeamMail } from '@/composables/teamMail';
import { api } from '@/api';
import { auth, refreshSession } from '@/composables/session';
import { setBodyClass } from '@/composables/body';
import { svcNotice, loadServiceNotice } from '@/composables/serviceNotice';
import { KINDS, periodText } from '@/domain/serviceNotice';
const svc = computed(() => svcNotice.data); // 서비스 중지 예고 띠 (FR-80): 시작 며칠 전부터
const base = import.meta.env.BASE_URL;
const seller = ref(null),
  hasNew = ref(false),
  cartCount = ref(0),
  waitCount = ref(0);
const router = useRouter(),
  route = useRoute();
const newPw = computed(() => !!(auth.user && auth.user.pw_change)); // 임시 비밀번호로 로그인: 새 비밀번호를 정하기 전이라 메뉴를 숨긴다 (FR-12)
const member = computed(() => auth.user && auth.user.type === 'MEMBER' && !newPw.value);
const menuOpen = ref(false); // 좁은 화면 ☰ 메뉴
const who = computed(() => (member.value ? [auth.user.company, auth.user.login_id].filter(Boolean).join(' · ') : '')); // 이름에 마우스를 올리면 회사명·아이디
function body() {
  setBodyClass('c-blue' + (route.meta.foldFoot ? ' fold-foot' : ''));
}
watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
    body();
    refreshSession();
    if (route.path === '/cart') cart();
    waits();
  }
);
function fitHead() {
  const h = document.getElementById('site-head');
  if (h) document.documentElement.style.setProperty('--headh', h.offsetHeight + 'px');
}
async function cart() {
  try {
    cartCount.value = member.value ? (await api.listCart()).length : 0;
  } catch (e) {
    cartCount.value = 0;
  }
}
// 날인본 업로드 대기 건수 (FR-27, 2026-12-22): 마이페이지 목록의 '올려야 할 건'과 같은 조건 — 화면을 옮길 때마다 다시 셈
async function waits() {
  try {
    waitCount.value = member.value ? await api.countUploadWait() : 0;
  } catch (e) {
    waitCount.value = 0;
  }
}
watch(
  () => auth.user,
  () => {
    cart();
    waits();
  }
);
// 새로고침으로 공개 화면에 바로 들어온 때: 로그인 확인이 끝나면 새 비밀번호 화면으로
watch(newPw, on => {
  if (on && route.name !== 'new-pw') router.replace({ name: 'new-pw', query: { next: route.fullPath } });
});
onMounted(async () => {
  body();
  fitHead();
  window.addEventListener('resize', fitHead);
  window.addEventListener('cart-changed', cart);
  window.addEventListener('apps-changed', waits);
  await refreshSession();
  cart();
  waits();
  loadServiceNotice().then(() => setTimeout(fitHead));
  try {
    seller.value = keepTeamMail(await api.getSeller());
  } catch (e) {
    /* 연결 전 */
  } // CFG-01 사이트 하단 회사 정보
  try {
    hasNew.value = await api.hasNewNotice();
  } catch (e) {
    /* */
  } // CFG-10
});
async function out() {
  await api.logout();
  await refreshSession();
  router.push('/');
}
</script>
