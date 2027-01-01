<template>
  <header class="a-head">
    <span class="brand"><b>LOA</b>HUB 관리자</span><DevMark /><span class="tagline"
      >LOA 참조권 구매 · 검색엔진 노출 차단</span
    ><span class="sp"></span>
    <router-link
      v-if="user && fx"
      to="/admin/fx"
      id="fx-chip"
      class="fx-chip"
      :class="{ warn: fx.stale || fxStopped, err: fx.none }"
      :title="fxTip"
    >
      <template v-if="fx.none">⚠ 환율 미입력</template
      ><template v-else
        >{{ fx.stale && !fxStopped ? '⚠ ' : '' }}적용 환율 {{ fx.notice_dt.slice(5)
        }}<span class="fx-num"> · USD {{ num(fx.usd_applied) }} · EUR {{ num(fx.eur_applied) }}</span
        ><span v-if="fxStopped"> · 가져오기 중단 중</span
        ><span v-else-if="fx.stale" class="fx-num"> · 갱신 안 됨</span></template
      ></router-link
    >
    <router-link
      v-if="user && validBack"
      to="/admin/quote-setting"
      id="valid-chip"
      class="fx-chip warn"
      title="정한 날짜가 지났습니다. 견적서 양식에서 유효기간을 확인하고 저장하면 사라집니다."
      >⚠ 견적유효기간이 {{ validBack }}로 돌아감</router-link
    >
    <router-link
      v-if="user"
      id="a-me"
      to="/admin/me"
      title="내 정보 보기·변경"
      style="font-size: 13px; color: inherit"
      @click="markRestore()"
      >{{ user.name }} ({{ ROLE_NM[user.role] }}) · 내 정보</router-link
    >
    <a href="#" @click.prevent="out">로그아웃</a>
  </header>
  <div v-if="svcBand" class="svc-bar a-svc" :class="{ stop: svcBand.state === 'ACTIVE' }" id="a-svc-bar" role="status">
    <b>{{ KINDS[svcBand.kind_cd] || '안내' }} {{ svcBand.state === 'ACTIVE' ? '중' : '예정' }}</b>
    <span v-if="svcBand.state === 'ACTIVE'"
      >{{ periodText(svcBand) }} · 관리자 사이트를 멈춘 상태입니다. 본부장/팀장만 이용할 수 있습니다.</span
    ><span v-else
      >{{ periodText(svcBand) }} 동안 관리자 사이트를 이용하실 수 없습니다. 작업하던 내용은 미리 저장해 주세요.</span
    >
    <router-link v-if="user && canLead(user.role)" to="/admin/notices?tab=svc">안내 설정</router-link>
  </div>
  <div class="a-body">
    <nav class="a-nav" :class="{ mini: mini || narrow, narrow }" id="anav" aria-label="관리자 메뉴">
      <button class="a-fold" type="button" title="메뉴 접기/펴기" aria-label="메뉴 접기/펴기" @click="mini = !mini">
        {{ mini ? '›' : '‹' }}
      </button>
      <div
        v-for="g in menus"
        :key="g.key"
        class="a-grp"
        :class="{ open: isOpen(g), 'has-on': has(g), fly: fly === g.key, 'a-one': g.link, 'a-foot': g.key === 'sys' }"
      >
        <router-link v-if="g.link" class="a-top" :to="'/admin/' + g.items[0][0]" :title="g.group" @click="markRestore"
          ><svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            v-html="ICON[g.key]"
          ></svg
          ><span class="a-lbl">{{ g.group }}</span
          ><span v-if="g.key === 'help' && hasNewChapter" class="new-tag a-new">NEW</span></router-link
        ><template v-else
          ><button class="a-top" type="button" :aria-expanded="isOpen(g)" :title="g.group" @click="toggle(g)">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              v-html="ICON[g.key]"
            ></svg
            ><span class="a-lbl">{{ g.group }}</span
            ><span class="a-car" aria-hidden="true">▾</span>
          </button>
          <div class="a-sub">
            <router-link
              v-for="[path, , t] in g.items"
              :key="path"
              :to="'/admin/' + path"
              :class="{ on: $route.path === '/admin/' + path || $route.meta.parent === path }"
              @click="markRestore"
              >{{ t }}</router-link
            >
          </div></template
        >
      </div>
      <router-link
        class="a-ver"
        id="a-ver"
        to="/admin/guide?c=release"
        :title="'버전 ' + VERSION + ' · ' + VERSION_DATE + ' · 버전마다 바뀐 내용 보기'"
        ><BrandIcon /><span class="a-lbl a-ver-nm"><b>LOA</b>HUB</span><span class="a-lbl">버전 </span
        >{{ VERSION }}</router-link
      >
    </nav>
    <main class="a-main">
      <!-- 탭 줄 (FR-77, SCR-A-00): 연 화면 최대 7개 + 지금 화면 [새로고침] -->
      <div class="a-tabs" id="atabs" role="tablist" aria-label="열린 화면">
        <div class="a-tabs-in" ref="tabBox">
          <div
            v-for="t in tabs"
            :key="t.path"
            class="a-tab"
            :class="{ on: t.path === $route.path }"
            :data-path="t.path"
            role="tab"
            :aria-selected="t.path === $route.path"
            :title="t.tip || label(t)"
          >
            <a :href="href(t.path)" class="a-tab-go" @click.prevent="go(t.path)">{{ label(t) }}</a><button
              type="button"
              class="a-tab-x"
              :aria-label="label(t) + ' 탭 닫기'"
              title="탭 닫기"
              @click="close(t.path)"
            >
              ×
            </button>
          </div>
        </div>
        <button
          type="button"
          class="btn sm ghost a-refresh"
          id="arefresh"
          title="이 화면의 내용을 다시 읽습니다"
          @click="refresh"
        >
          ↻ 새로고침
        </button>
      </div>
      <!-- 탭마다 화면을 따로 보관(KeepAlive). 이름(경로#세대)이 목록에서 빠지면 버리고, 세대가 바뀌면 새로 읽음 -->
      <router-view v-slot="{ Component, route: r }"
        ><KeepAlive :include="cacheNames" :max="MAX_TABS + 1"
          ><component :is="wrap(r.path)" v-if="Component" :key="wrapName(r.path)"
            ><component :is="Component" /></component></KeepAlive
      ></router-view>
    </main>
  </div>
  <NoticePopups v-if="user" admin />
  <MockBar />
</template>
<script setup>
import { num, localYmd } from '@/domain/format';
import { quoteRate } from '@/domain/fx';
import { KINDS, periodText } from '@/domain/serviceNotice';
import { adminNotice } from '@/composables/serviceNotice';
import { hasNewChapter, loadGuideReads } from '@/composables/guideReads';
import { RELEASES } from '@/content/release';
import { otherValidSetting, validDatePassed } from '@/domain/quoteValid';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted, defineComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ADMIN_MENU } from '@/router';
import { api } from '@/api';
import BrandIcon from '@/components/BrandIcon.vue';
import DevMark from '@/components/DevMark.vue';
import MockBar from '@/components/MockBar.vue';
import NoticePopups from '@/components/NoticePopups.vue';
import { setBodyClass } from '@/composables/body';
import { keepTeamMail } from '@/composables/teamMail';
import {
  tabs,
  cacheNames,
  nameOf,
  tabOf,
  markRestore,
  closeTab,
  refreshTab,
  clearTabs,
  MAX_TABS
} from '@/composables/adminTabs';
import { dropCache } from '@/api';
import { startOpening } from '@/composables/busyCursor';
import { canLead, ROLE_NM } from '@/domain/permission';
const ICON = {
  base: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="17" r="2"/>',
  sys: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  help: '<path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v13H7.5A2.5 2.5 0 0 1 5 17.5v-13Z"/><path d="M17 7h2v13h-2M8.5 9h5M8.5 12.5h5"/>',
  home: '<path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z"/>',
  buy: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  prod: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  ops: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.4.7 2.3 2.2 2.6 4.7"/>'
};
const [{ ver: VERSION, date: VERSION_DATE }] = RELEASES;
// 위쪽 띠: 관리자 사이트의 중지 예고와 중지 중 안내 (FR-80)
const svcBand = computed(() => (['NOTICE', 'ACTIVE'].includes(adminNotice.data?.state) ? adminNotice.data : null));
const user = ref(null),
  router = useRouter(),
  route = useRoute();
const menus = computed(() =>
  ADMIN_MENU.map(g => ({ ...g, items: g.items.filter(([, , , system]) => !system || user.value?.role === 'SYSTEM') }))
);
// 맨 위 환율 표시 (FR-75): 현재 적용 환율(마우스를 올리면 살 때 환율)·고시일, 갱신 안 됨(주황)·미입력(빨강)
const fx = ref(null);
const fxStopped = computed(() => !!fx.value?.feed && !fx.value.feed.on); // 관리자가 은행 환율 가져오기를 중단함
const fxTip = computed(() => {
  const f = fx.value;
  if (!f) return '';
  if (f.none) return '저장된 환율이 없습니다. 눌러서 환율을 입력해 주세요.';
  return (
    '살 때 환율 USD ' +
    num(quoteRate(f, 'usd')) +
    ' · EUR ' +
    num(quoteRate(f, 'eur')) +
    ' (1의 자리 올림 + ' +
    f.margin +
    '원 = 적용 환율) · 고시일 ' +
    f.notice_dt +
    ' · 출처: ' +
    f.src_nm +
    (f.reg_admin_nm ? ' (' + f.reg_admin_nm + ')' : '') +
    ' · 등록 ' +
    f.reg_dt.slice(0, 16).replace('T', ' ') +
    (f.stale ? ' · 영업일 ' + f.lag + '일째 갱신 안 됨' : '') +
    ' — 누르면 환율 설정'
  );
});
async function loadFx() {
  try {
    fx.value = await api.getFxCurrent();
  } catch (e) {
    fx.value = null;
  }
}
// 날짜로 정한 견적유효기간이 지나 개월로 돌아갔으면 알림 (FR-64, 12-28). 설정을 다시 저장하면 사라짐
const validBack = ref('');
async function loadValid() {
  try {
    const setting = await api.getQuoteSetting();
    const passed = [setting, otherValidSetting(setting)].find(x => validDatePassed(x, localYmd(new Date())));
    validBack.value = passed ? passed.valid_period : '';
  } catch (e) {
    validBack.value = '';
  }
}
const LS = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};
const mini = ref(LS('loa.nav.mini', false)),
  closed = reactive(LS('loa.nav.closed', {}));
const has = g => g.items.some(([p]) => route.path === '/admin/' + p || route.meta.parent === p);
const isOpen = g => has(g) || !closed[g.key];
// 창 폭 1100px 미만(PC에서 창을 줄였을 때): 메뉴를 아이콘 막대로 접고, 아이콘을 누르면(또는 마우스를 올리면) 그 묶음 메뉴가 옆에 펼쳐짐
const NARROW = typeof window !== 'undefined' ? window.matchMedia('(max-width: 1100px)') : null;
const narrow = ref(!!(NARROW && NARROW.matches)),
  fly = ref(null);
const onNarrow = e => {
  narrow.value = e.matches;
  fly.value = null;
};
const outside = e => {
  if (fly.value && !e.target.closest('#anav')) fly.value = null;
};
watch(
  () => route.fullPath,
  () => {
    fly.value = null;
  }
);
function toggle(g) {
  if (narrow.value) {
    fly.value = fly.value === g.key ? null : g.key;
    return;
  }
  if (mini.value) {
    mini.value = false;
    return;
  }
  closed[g.key] = isOpen(g);
  try {
    localStorage.setItem('loa.nav.closed', JSON.stringify(closed));
  } catch (e) {}
}
watch(mini, v => {
  try {
    localStorage.setItem('loa.nav.mini', JSON.stringify(v));
  } catch (e) {}
});
watch([mini, narrow], ([m, n]) => document.documentElement.style.setProperty('--nav-w', (m || n ? 64 : 230) + 'px'), {
  immediate: true
});
onMounted(async () => {
  NARROW && NARROW.addEventListener('change', onNarrow);
  document.addEventListener('click', outside);
  setBodyClass('c-blue admin');
  user.value = await api.me();
  window.addEventListener('fx-changed', loadFx);
  window.addEventListener('admin-me-changed', async () => {
    user.value = await api.me();
  });
  window.addEventListener('quote-setting-changed', loadValid);
  if (user.value) {
    loadFx();
    loadValid();
    loadGuideReads();
  }
  api
    .getSeller()
    .then(keepTeamMail)
    .catch(() => {}); // 오류 안내에 쓰는 대표 이메일. 못 읽으면 처음 값을 쓴다
});
onUnmounted(() => {
  NARROW && NARROW.removeEventListener('change', onNarrow);
  document.removeEventListener('click', outside);
  window.removeEventListener('fx-changed', loadFx);
  window.removeEventListener('quote-setting-changed', loadValid);
});
async function out() {
  await api.logout();
  clearTabs();
  router.push('/admin/login');
}
// ---- 탭 (FR-77) ----
const tabBox = ref(null);
const label = t => (t.sub ? t.title + ' ' + t.sub : t.title);
const href = p => router.resolve(p).href;
// 탭마다 이름이 다른 감싸개 컴포넌트: KeepAlive가 이름으로 보관·삭제한다
const WRAP = new Map();
const wrapName = p => {
  const t = tabOf(p);
  return t ? nameOf(t) : 'tab:' + p + '#new';
};
function wrap(p) {
  const n = wrapName(p);
  if (!WRAP.has(n))
    WRAP.set(
      n,
      defineComponent({
        name: n,
        setup:
          (_, { slots }) =>
          () =>
            slots.default ? slots.default() : null
      })
    );
  return WRAP.get(n);
}
watch(
  tabs,
  () => {
    const keep = new Set(cacheNames.value);
    [...WRAP.keys()].forEach(k => {
      if (!keep.has(k) && k !== wrapName(route.path)) WRAP.delete(k);
    });
  },
  { deep: true }
);
function go(p) {
  if (p === route.path) return;
  markRestore();
  router.push(p);
}
function close(p) {
  const next = closeTab(p);
  if (next) router.push(next);
}
function refresh() {
  if (!refreshTab(route.path)) return;
  startOpening();
  dropCache();
  loadFx();
  loadValid();
}
// 지금 탭이 탭 줄 밖에 있으면 보이게 가로로 밀어 줌 (창이 좁을 때)
watch(
  () => route.path,
  () =>
    nextTick(() => {
      const box = tabBox.value;
      const el = box && box.querySelector('.a-tab.on');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    })
);
</script>
