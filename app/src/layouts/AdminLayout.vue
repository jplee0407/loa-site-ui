<template>
  <div class="admin">
    <header class="atop"><router-link to="/admin" class="alogo"><b>LOA</b>HUB 관리자</router-link><span class="muted2">테스트 버전 · 데이터: {{ modeLabel }}</span>
      <span class="sp"></span><span v-if="user">{{ user.name }} ({{ user.role === 'LEAD' ? '본부장/팀장' : '실무 담당자' }})</span><router-link to="/connect" class="lnk">데이터 연결</router-link><a href="#" class="lnk" @click.prevent="out">로그아웃</a></header>
    <div class="abody">
      <nav class="anav"><div v-for="g in ADMIN_MENU" :key="g.group"><p>{{ g.group }}</p><router-link v-for="[path, id, t] in g.items" :key="path" :to="'/admin/' + path">{{ t }}</router-link></div></nav>
      <main class="amain"><div class="sid">{{ $route.meta.id }}</div><router-view /></main>
    </div>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import { useRouter } from 'vue-router';
import { ADMIN_MENU } from '@/router'; import { api } from '@/api'; import { dataMode } from '@/config';
const user = ref(null); const router = useRouter();
const modeLabel = { github: '읽기·쓰기', readonly: '읽기 전용', local: '로컬', rest: '운영' }[dataMode()];
onMounted(async () => { user.value = await api.me(); });
async function out() { await api.logout(); router.push('/admin/login'); }
</script>
<style scoped>
.admin { min-height: 100vh; background: var(--bg); }
.atop { height: 52px; background: #0f172a; color: #fff; display: flex; align-items: center; gap: 16px; padding: 0 20px; font-size: 14px; }
.alogo { color: #fff; text-decoration: none; font-size: 18px; } .alogo b { color: var(--accent); } .muted2 { color: #94a3b8; font-size: 12.5px; } .sp { flex: 1; } .lnk { color: #cbd5e1; text-decoration: none; }
.abody { display: grid; grid-template-columns: 220px 1fr; min-height: calc(100vh - 52px); }
.anav { background: #fff; border-right: 1px solid var(--line); padding: 12px 8px; font-size: 14px; }
.anav p { margin: 12px 10px 4px; font-weight: 700; } .anav a { display: block; padding: 5px 14px; border-radius: 8px; color: var(--ink); text-decoration: none; }
.anav a.router-link-active { background: var(--navy); color: #fff; }
.amain { padding: 18px 24px; position: relative; } .sid { position: absolute; right: 24px; top: 18px; font-size: 12px; color: var(--muted); }
</style>
