<template>
  <h1>대시보드</h1>
  <button class="btn sm" id="qr-open" @click="qrOpen = true">명함 QR 내려받기</button>
  <CardQr v-if="qrOpen" @close="qrOpen = false" />
  <p class="muted" style="margin: -6px 0 12px; font-size: 13.5px">
    위쪽 숫자는 사이트 전체의 이번 달 건수(지난달 대비)와 최근 12주 추이입니다. 아래는 내가 실무 담당자인
    구매요청입니다.
  </p>
  <div v-if="d" class="dash-cards" id="dash-cards">
    <router-link
      v-for="c in cards"
      :key="c.key"
      :to="c.to"
      class="panel dash-card"
      :id="'dc-' + c.key"
      :aria-label="c.label + ' 이번 달 ' + c.s.month + '건, 지난달 ' + c.s.prev + '건 — 누르면 ' + c.menu"
    >
      <div class="dc-top">
        <span class="dc-lbl">{{ c.label }}</span><span class="dc-menu">{{ c.menu }} ›</span>
      </div>
      <div class="dc-num">
        <b class="dc-month">{{ num(c.s.month) }}</b><span class="dc-unit">건</span><span class="dc-sub">이번 달</span>
        <span class="dc-diff" :class="diffCls(c.s)">{{ diffTxt(c.s) }}</span>
      </div>
      <div class="dc-prev muted">
        <span>지난달 {{ num(c.s.prev) }}건</span>
        <span v-if="c.parts" class="dc-parts" :id="'dp-' + c.key"
          ><span v-for="p in c.parts" :key="p.nm" :class="p.cls"
            ><i aria-hidden="true"></i>{{ p.nm }} <b>{{ num(p.s.month) }}</b></span
          ></span
        >
      </div>
      <div class="dc-chart" @mousemove="hover(c.key, $event)" @mouseleave="hv = null">
        <svg
          :viewBox="'0 0 ' + W + ' ' + H"
          preserveAspectRatio="none"
          width="100%"
          :height="H"
          role="img"
          :aria-label="c.label + ' 최근 12주 주별 건수: ' + c.s.weeks.map(w => w.n).join(', ')"
        >
          <line :x1="0" :x2="W" :y1="H - PB" :y2="H - PB" class="dc-base" />
          <polyline
            v-for="l in c.parts || [c]"
            :key="l.nm"
            :points="
              pts(l.s.weeks, peak(c))
                .map(p => p.join(','))
                .join(' ')
            "
            class="dc-line"
            :class="l.cls"
            vector-effect="non-scaling-stroke"
          />
          <template v-if="hv && hv.key === c.key">
            <line
              :x1="pts(c.s.weeks)[hv.i][0]"
              :x2="pts(c.s.weeks)[hv.i][0]"
              y1="0"
              :y2="H - PB"
              class="dc-cross"
              vector-effect="non-scaling-stroke"
            />
          </template>
        </svg>
        <span
          v-for="l in c.parts || [c]"
          :key="l.nm"
          class="dc-dot"
          :class="l.cls"
          :style="dotStyle(l.s.weeks, hv && hv.key === c.key ? hv.i : l.s.weeks.length - 1, peak(c))"
        ></span>
        <div v-if="hv && hv.key === c.key" class="dc-tip" :style="tipStyle(hv.i, c.s.weeks.length)">
          {{ md(c.s.weeks[hv.i].from) }} ~ {{ md(c.s.weeks[hv.i].to) }} · <b>{{ c.s.weeks[hv.i].n }}건</b
          ><template v-if="c.parts"> ({{ c.parts.map(p => p.nm + ' ' + p.s.weeks[hv.i].n).join(', ') }})</template>
        </div>
        <div class="dc-axis muted">
          <span>{{ md(c.s.weeks[0].from) }}</span><span>최근 12주(주별)</span><span>이번 주</span>
        </div>
      </div>
    </router-link>
  </div>
  <section v-if="d" class="panel dash-mine" id="dash-mine">
    <h2>내 담당 구매요청 <small class="muted">실무 담당자가 나인 건 · 문서번호를 누르면 상세</small></h2>
    <div class="dash-chips" role="group" aria-label="상태로 거르기">
      <button
        v-for="c in chips"
        :key="c.v"
        type="button"
        class="chip"
        :class="{ on: st === c.v }"
        :data-st="c.v"
        :aria-pressed="st === c.v"
        @click="st = c.v"
      >
        {{ c.t }} <b>{{ c.n }}</b>
      </button>
    </div>
    <AgList
      :cols="cols"
      :rows="d.mine"
      pager
      no-find
      row-key="app_id"
      date-key="upload_dt"
      date-keep-empty
      :filter="r => !st || r.status_cd === st"
      :query="{ status: st }"
      empty-text="담당 중인 구매요청이 없습니다."
    >
      <template #c0="{ row }"
        ><router-link :to="'/admin/requests/' + row.app_id">{{ row.doc_no }}</router-link></template
      >
      <template #c4="{ row }">{{ row.reg_full }} {{ row.band }}</template
      ><template #c5="{ row }">{{ num(row.amount_krw) }}원</template
      ><template #c6="{ row }">{{ row.upload_dt ? ymd(row.upload_dt) : '-' }}</template>
      <template #c7="{ row }"
        ><span class="tag" :class="ST[row.status_cd].cls">{{ ST[row.status_cd].t }}</span></template
      >
    </AgList>
  </section>
</template>
<script setup>
// 대시보드 (FR-76, docs/screens/SCR-A-15.md). 숫자는 모두 서비스(getDashboard)가 계산하고 화면은 보여 주기만 한다
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import CardQr from '@/components/CardQr.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { num, ymd } from '@/domain/format';
const d = ref(null),
  st = ref(''),
  hv = ref(null),
  qrOpen = ref(false);
import { REQ_ST as ST } from '@/composables/admin';
/** 시스템(회원이 사이트에서)과 수기(담당자가 발급)로 나눈 건수 */
const split = key => [
  { nm: '시스템', cls: 'sys', s: d.value[key + '_system'] },
  { nm: '수기', cls: 'man', s: d.value[key + '_manual'] }
];
const CARDS = [
  { key: 'quote', label: '견적이력', menu: '견적서 발급이력', to: '/admin/quotes', byHow: true },
  { key: 'buy', label: '구매이력', menu: '신청서 접수이력', to: '/admin/requests' },
  { key: 'inquiry', label: '문의이력', menu: '판매문의 이력', to: '/admin/inquiries' }
];
const cards = computed(() =>
  d.value ? CARDS.map(c => ({ ...c, s: d.value[c.key], parts: c.byHow ? split(c.key) : null })) : []
);
const chips = computed(() => {
  const counts = d.value ? d.value.mine_counts : {},
    n = v => counts[v] || 0;
  return [
    { v: '', t: '전체', n: n('RECEIVED') + n('UPLOAD_WAIT') + n('CANCELED') },
    { v: 'RECEIVED', t: '접수완료', n: n('RECEIVED') },
    { v: 'UPLOAD_WAIT', t: '날인본 대기', n: n('UPLOAD_WAIT') },
    { v: 'CANCELED', t: '취소', n: n('CANCELED') }
  ];
});
const cols = [
  { key: 'doc_no', label: '문서번호' },
  { key: 'company', label: '구매업체' },
  { key: 'product_nm', label: '물질', nm: true },
  { key: 'cas_no', label: 'CAS' },
  { key: 'band', srv: 'order', label: '등록 구분·톤수', v: r => r.reg_full + ' ' + r.band },
  { key: 'amount_krw', label: '금액', cls: 'right' },
  { key: 'upload_dt', label: '업로드일' },
  { key: 'status_cd', label: '상태', v: r => (ST[r.status_cd] || {}).t }
];
const diffTxt = s => {
  const x = s.month - s.prev;
  return x > 0 ? '▲ ' + num(x) : x < 0 ? '▼ ' + num(-x) : '– 같음';
};
const diffCls = s => (s.month > s.prev ? 'up' : s.month < s.prev ? 'down' : '');
const md = x => x.slice(5);
// 작은 선 그래프: 0부터 시작, 위 여백 8, 아래 기준선 여백 4
const W = 240,
  H = 64,
  PT = 8,
  PB = 4;
/** 카드 안의 선들은 같은 눈금으로 그린다 */
const peak = c => Math.max(1, ...(c.parts || [c]).flatMap(l => l.s.weeks.map(w => w.n)));
function pts(ws, mx = 1) {
  return ws.map((w, i) => [(i * W) / (ws.length - 1), PT + (H - PT - PB) * (1 - w.n / mx)]);
}
const dotStyle = (ws, i, mx) => {
  const p = pts(ws, mx)[i];
  return { left: (p[0] / W) * 100 + '%', top: p[1] + 'px' };
};
const tipStyle = (i, n) => ({
  left: (i / (n - 1)) * 100 + '%',
  transform: 'translateX(' + (i < 2 ? '-10%' : i > n - 3 ? '-90%' : '-50%') + ')'
}); // 양 끝에서는 카드 밖으로 나가지 않게
function hover(key, e) {
  const r = e.currentTarget.getBoundingClientRect();
  const i = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 11);
  hv.value = { key, i };
}
onMounted(async () => {
  d.value = await run(() => api.getDashboard());
});
</script>
<style scoped>
#qr-open {
  float: right;
  margin-top: -44px;
}
.dash-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.dash-card {
  display: block;
  text-decoration: none;
  color: inherit;
  padding: 14px 16px 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.dash-card:hover {
  border-color: var(--navy);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
}
.dc-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.dc-lbl {
  font-weight: 700;
  font-size: 15px;
  color: var(--ink);
}
.dc-menu {
  font-size: 12px;
  color: var(--muted);
}
.dc-num {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 6px;
}
.dc-month {
  font-size: 30px;
  line-height: 1.1;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.dc-unit {
  font-size: 14px;
  color: var(--ink);
}
.dc-sub {
  font-size: 12px;
  color: var(--muted);
  margin-left: 4px;
}
.dc-diff {
  margin-left: auto;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--muted);
}
.dc-diff.up {
  color: #15803d;
}
.dc-diff.down {
  color: #b91c1c;
}
.dc-parts {
  display: flex;
  gap: 12px;
  color: var(--ink);
}
.dc-parts i {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: var(--navy);
}
.dc-parts .man i,
.dc-dot.man {
  background: #d97706;
}
.dc-line.man {
  stroke: #d97706;
}
.dc-prev {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-top: 2px;
}
.dc-chart {
  position: relative;
  margin-top: 8px;
  cursor: crosshair;
}
.dc-chart svg {
  display: block;
  overflow: visible;
}
.dc-line {
  fill: none;
  stroke: var(--navy);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dc-base {
  stroke: #cbd5e1;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.dc-cross {
  stroke: #94a3b8;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.dc-dot {
  position: absolute;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border-radius: 50%;
  background: var(--navy);
  box-shadow: 0 0 0 2px #fff;
  pointer-events: none;
}
.dc-tip {
  position: absolute;
  top: -30px;
  transform: translateX(-50%);
  background: #0f172a;
  color: #fff;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 2;
}
.dc-axis {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  margin-top: 3px;
}
.dash-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin: 0 0 8px;
}
.chip {
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 999px;
  padding: 4px 12px;
  font: inherit;
  font-size: 13px;
  color: #475569;
  cursor: pointer;
}
.chip b {
  margin-left: 2px;
  color: var(--ink);
}
.chip.on {
  background: var(--navy);
  border-color: var(--navy);
  color: #fff;
}
.chip.on b {
  color: #fff;
}
@media screen and (max-width: 1000px) {
  .dash-cards {
    grid-template-columns: 1fr;
  }
}
</style>
