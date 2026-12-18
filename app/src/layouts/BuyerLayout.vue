<template>
  <TestBar />
  <header class="site-head"><div class="wrap hd">
    <router-link to="/" class="logo"><b>LOA</b>HUB <span>LOA 참조권 구매</span></router-link>
    <nav class="gnb">
      <router-link to="/todo/SCR-P-06">공지사항</router-link>
      <template v-if="auth.user && auth.user.type === 'MEMBER'">
        <router-link to="/todo/SCR-M-05">견적 카트</router-link>
        <span class="muted">{{ auth.user.name }} · {{ auth.user.company }}</span>
        <router-link to="/todo/SCR-M-07">마이페이지</router-link>
        <a href="#" @click.prevent="out">로그아웃</a>
      </template>
      <template v-else><router-link to="/login">로그인</router-link><router-link to="/todo/SCR-M-02">회원가입</router-link></template>
    </nav>
  </div></header>
  <main class="buyer-main"><router-view /></main>
  <footer class="site-foot"><div class="wrap ft">
    <img v-if="seller && seller.logo_file" :src="fileUrl(seller.logo_file)" alt="" class="flogo">
    <div><nav><a href="https://www.to21.co.kr/" target="_blank" rel="noopener">기업소개</a><router-link to="/todo/SCR-P-05">개인정보처리방침</router-link><router-link to="/todo/SCR-P-04">이용약관</router-link></nav>
      <p v-if="seller">{{ seller.zip_cd }} {{ seller.addr }} · Tel. {{ seller.tel_no }} · Fax. {{ seller.fax_no }}<br>{{ seller.corp_nm }} · 사업자등록번호 {{ seller.biz_no }} · 대표 {{ seller.ceo_nm }}</p>
      <p class="cp">COPYRIGHT ⓒ TO21. ALL RIGHTS RESERVED.</p></div>
  </div></footer>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import TestBar from '@/components/TestBar.vue';
import { api, fileUrl } from '@/api';
import { auth, refreshSession } from '@/composables/session';
import { useRouter } from 'vue-router';
const seller = ref(null); const router = useRouter();
onMounted(async () => { refreshSession(); try { seller.value = await api.getSeller(); } catch (e) { /* 연결 전 */ } }); // CFG-01: 사이트 하단 회사 정보
async function out() { await api.logout(); await refreshSession(); router.push('/'); }
</script>
<style scoped>
.site-head { border-bottom: 1px solid var(--line); background: #fff; }
.hd { display: flex; justify-content: space-between; align-items: center; height: 64px; }
.logo { text-decoration: none; color: var(--ink); font-size: 22px; } .logo b { color: var(--navy); } .logo span { font-size: 14px; color: var(--navy); font-weight: 700; margin-left: 10px; padding-left: 10px; border-left: 1px solid var(--line); }
.gnb { display: flex; gap: 18px; align-items: center; font-size: 14.5px; } .gnb a { color: var(--ink); text-decoration: none; }
.buyer-main { min-height: calc(100dvh - 64px - 26px); }
.site-foot { background: var(--foot); color: #a3b1c6; font-size: 12.5px; padding: 14px 0; }
.ft { display: flex; gap: 22px; align-items: center; } .flogo { height: 30px; opacity: .85; background: #fff; border-radius: 4px; padding: 2px 4px; }
.ft nav { display: flex; gap: 18px; margin-bottom: 2px; } .ft nav a { color: #fff; text-decoration: none; font-weight: 600; } .ft p { margin: 0; } .cp { margin-top: 2px !important; }
</style>
