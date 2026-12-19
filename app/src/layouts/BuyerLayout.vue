<template>
  <header id="site-head" class="site-head"><div class="wrap">
    <router-link class="logo" to="/" aria-label="LOAHUB LOA 참조권 구매 홈">
      <svg class="brand-icon" viewBox="-22 -24 44 48" aria-hidden="true"><polygon class="bi-line" points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10" fill="none" stroke-width="3.2" stroke-linejoin="round"/><g class="bi-line" stroke-width="2.4"><line x1="0" y1="0" x2="0" y2="-20"/><line x1="0" y1="0" x2="17.3" y2="10"/><line x1="0" y1="0" x2="-17.3" y2="10"/></g><circle class="bi-core" r="6"/><circle class="bi-node" cx="0" cy="-20" r="4"/><circle class="bi-node" cx="17.3" cy="10" r="4"/><circle class="bi-node" cx="-17.3" cy="10" r="4"/></svg><span class="brand"><b>LOA</b>HUB</span><span class="svc">LOA 참조권 구매</span>
    </router-link>
    <nav class="head-nav" aria-label="주요 메뉴">
      <router-link class="guide-link" to="/guide/loa" :class="{ 'router-link-active': $route.path.startsWith('/guide') }">이용 안내</router-link>
      <router-link class="notice-link" to="/notices">공지사항<span v-if="hasNew" class="new-badge" aria-label="새 공지">New</span></router-link>
      <template v-if="member">
        <router-link class="cart-link" to="/cart"><svg class="cart-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2l1.6-6.8H6.1"/></svg>견적 카트 <span class="cart-count">{{ cartCount }}</span></router-link>
        <span class="member">{{ auth.user.name }} · {{ auth.user.company }}</span><router-link to="/mypage">마이페이지</router-link><a href="#" @click.prevent="out">로그아웃</a>
      </template>
      <template v-else><router-link to="/login">로그인</router-link><router-link to="/signup">회원가입</router-link></template>
    </nav>
  </div></header>
  <main><router-view :key="$route.path" /></main>
  <footer id="site-foot" class="site-foot"><div class="wrap">
    <div class="foot-logo"><img :src="base + 'img/logo-to21-footer.png'" alt="티오이십일" width="76" height="26"></div>
    <div>
      <nav class="foot-links" aria-label="바닥글 메뉴"><a href="https://www.to21.co.kr/" target="_blank" rel="noopener">기업소개</a><router-link to="/guide/loa">LOA 참조권이란</router-link><router-link to="/guide/process">구매 절차</router-link><router-link to="/guide/faq">자주 묻는 질문</router-link><router-link to="/privacy">개인정보처리방침</router-link><router-link to="/terms">이용약관</router-link></nav>
      <div class="foot-info"><p v-if="seller"><span>{{ seller.zip_cd }} {{ seller.addr1 }} {{ seller.addr2 }}</span><span class="sep"> </span><span>Tel. {{ seller.tel_no }}</span><span class="sep"> </span><span>Fax. {{ seller.fax_no }}</span></p><p>COPYRIGHT ⓒ TO21. ALL RIGHTS RESERVED.</p></div>
    </div>
  </div></footer>
  <MockBar />
</template>
<script setup>
import { ref, computed, onMounted, watch } from 'vue'; import { useRouter, useRoute } from 'vue-router';
import MockBar from '@/components/MockBar.vue';
import { api } from '@/api';
import { auth, refreshSession } from '@/composables/session';
import { setBodyClass } from '@/composables/body';
const base = import.meta.env.BASE_URL;
const seller = ref(null), hasNew = ref(false), cartCount = ref(0); const router = useRouter(), route = useRoute();
const member = computed(() => auth.user && auth.user.type === 'MEMBER');
function body() { setBodyClass('c-blue' + (route.meta.foldFoot ? ' fold-foot' : '')); }
watch(() => route.fullPath, () => { body(); refreshSession(); if (route.path === '/cart') cart(); });
function fitHead() { const h = document.getElementById('site-head'); if (h) document.documentElement.style.setProperty('--headh', h.offsetHeight + 'px'); }
async function cart() { try { cartCount.value = member.value ? (await api.listCart()).length : 0; } catch (e) { cartCount.value = 0; } }
watch(() => auth.user, cart);
onMounted(async () => {
  body(); fitHead(); window.addEventListener('resize', fitHead); window.addEventListener('cart-changed', cart);
  await refreshSession(); cart();
  try { seller.value = await api.getSeller(); } catch (e) { /* 연결 전 */ } // CFG-01 사이트 하단 회사 정보
  try { hasNew.value = (await api.listNotices({})).some(n => n.is_new); } catch (e) { /* */ } // CFG-10
});
async function out() { await api.logout(); await refreshSession(); router.push('/'); }
</script>
