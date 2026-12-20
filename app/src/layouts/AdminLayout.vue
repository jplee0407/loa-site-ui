<template>
  <header class="a-head"><span class="brand"><b>LOA</b>HUB 관리자</span><span class="tagline">LOA 참조권 구매 · 검색엔진 노출 차단</span><span class="sp"></span>
    <router-link v-if="user && fx" to="/admin/fx" id="fx-chip" class="fx-chip" :class="{ warn: fx.stale, err: fx.none }" :title="fxTip">
      <template v-if="fx.none">⚠ 환율 미입력</template><template v-else>{{ fx.stale ? '⚠ ' : '' }}환율 {{ fx.notice_dt.slice(5) }}<span class="fx-num"> · USD {{ num(fx.usd_rate) }} · EUR {{ num(fx.eur_rate) }}</span><span v-if="fx.stale" class="fx-num"> · 갱신 안 됨</span></template></router-link>
    <span v-if="user" style="font-size:13px">{{ user.name }} ({{ user.role === 'LEAD' ? '본부장/팀장' : '실무 담당자' }}) </span><a href="#" @click.prevent="out">로그아웃</a></header>
  <div class="a-body">
    <nav class="a-nav" :class="{ mini: mini || narrow, narrow }" id="anav" aria-label="관리자 메뉴"><button class="a-fold" type="button" title="메뉴 접기/펴기" aria-label="메뉴 접기/펴기" @click="mini = !mini">{{ mini ? '›' : '‹' }}</button>
      <div v-for="g in ADMIN_MENU" :key="g.key" class="a-grp" :class="{ open: isOpen(g), 'has-on': has(g), fly: fly === g.key }"><button class="a-top" type="button" :aria-expanded="isOpen(g)" :title="g.group" @click="toggle(g)"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="ICON[g.key]"></svg><span class="a-lbl">{{ g.group }}</span><span class="a-car" aria-hidden="true">▾</span></button>
        <div class="a-sub"><router-link v-for="[path, id, t] in g.items" :key="path" :to="'/admin/' + path" :class="{ on: $route.path === '/admin/' + path || $route.meta.parent === path }">{{ t }}</router-link></div></div>
    </nav>
    <main class="a-main"><router-view :key="$route.fullPath" /></main><!-- 같은 화면에서 주소만 바뀌어도(상품 1 → 상품 4) 화면을 새로 읽음 -->
  </div>
  <MockBar />
</template>
<script setup>
import { num } from '@/domain/format';
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'; import { useRouter, useRoute } from 'vue-router';
import { ADMIN_MENU } from '@/router'; import { api } from '@/api'; import MockBar from '@/components/MockBar.vue'; import { setBodyClass } from '@/composables/body';
const ICON = {
  buy: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  prod: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  sec: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  ops: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.4.7 2.3 2.2 2.6 4.7"/>'
};
const user = ref(null), router = useRouter(), route = useRoute();
// 맨 위 환율 표시 (FR-75): 현재 적용 환율·고시일, 갱신 안 됨(주황)·미입력(빨강)
const fx = ref(null);
const fxTip = computed(() => { const f = fx.value; if (!f) return ''; if (f.none) return '저장된 환율이 없습니다. 눌러서 환율을 입력해 주세요.'; return '고시일 ' + f.notice_dt + ' · 출처: ' + f.src_nm + (f.reg_admin_nm ? ' (' + f.reg_admin_nm + ')' : '') + ' · 등록 ' + f.reg_dt.slice(0, 16).replace('T', ' ') + (f.stale ? ' · 영업일 ' + f.lag + '일째 갱신 안 됨' : '') + ' — 누르면 환율 관리'; });
async function loadFx() { try { fx.value = await api.getFxCurrent(); } catch (e) { fx.value = null; } }
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const mini = ref(LS('loa.nav.mini', false)), closed = reactive(LS('loa.nav.closed', {}));
const has = g => g.items.some(([p]) => route.path === '/admin/' + p || route.meta.parent === p);
const isOpen = g => has(g) || !closed[g.key];
// 창 폭 1100px 미만(PC에서 창을 줄였을 때): 메뉴를 아이콘 막대로 접고, 아이콘을 누르면(또는 마우스를 올리면) 그 묶음 메뉴가 옆에 펼쳐짐
const NARROW = typeof window !== 'undefined' ? window.matchMedia('(max-width: 1100px)') : null;
const narrow = ref(!!(NARROW && NARROW.matches)), fly = ref(null);
const onNarrow = e => { narrow.value = e.matches; fly.value = null; };
const outside = e => { if (fly.value && !e.target.closest('#anav')) fly.value = null; };
watch(() => route.fullPath, () => { fly.value = null; });
function toggle(g) { if (narrow.value) { fly.value = fly.value === g.key ? null : g.key; return; } if (mini.value) { mini.value = false; return; } closed[g.key] = isOpen(g); try { localStorage.setItem('loa.nav.closed', JSON.stringify(closed)); } catch (e) {} }
watch(mini, v => { try { localStorage.setItem('loa.nav.mini', JSON.stringify(v)); } catch (e) {} });
watch([mini, narrow], ([m, n]) => document.documentElement.style.setProperty('--nav-w', (m || n ? 64 : 230) + 'px'), { immediate: true });
onMounted(async () => { NARROW && NARROW.addEventListener('change', onNarrow); document.addEventListener('click', outside); setBodyClass('c-blue admin'); user.value = await api.me(); window.addEventListener('fx-changed', loadFx); if (user.value) loadFx(); });
onUnmounted(() => { NARROW && NARROW.removeEventListener('change', onNarrow); document.removeEventListener('click', outside); window.removeEventListener('fx-changed', loadFx); });
async function out() { await api.logout(); router.push('/admin/login'); }
</script>
