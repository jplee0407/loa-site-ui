<!-- SCR-A-17 유입 통계 (FR-89). 숫자는 서버가 센다 -->
<template>
  <h1>유입 통계 <span v-if="report?.is_sample" class="sample" id="traffic-sample">견본 숫자</span></h1>
  <p class="muted lead">방문자가 처음 어디에서 들어왔는지, 견적과 구매신청으로 얼마나 이어졌는지 봅니다.</p>
  <div class="tabs" role="tablist" id="t-tabs">
    <button type="button" role="tab" :class="{ on: tab === 'sum' }" :aria-selected="tab === 'sum'" @click="tab = 'sum'">
      통계</button
    ><button
      type="button"
      role="tab"
      :class="{ on: tab === 'log' }"
      :aria-selected="tab === 'log'"
      @click="tab = 'log'"
    >
      세부 이력
    </button>
  </div>
  <div class="grid-tools">
    <span class="drange" role="group" aria-label="기간 조회"
      ><span class="dlbl">기간</span>
      <input class="field d1" type="date" v-model="from" aria-label="시작일" :max="to" @change="pickDates" /><span
        >~</span
      ><input class="field d2" type="date" v-model="to" aria-label="종료일" :min="from" @change="pickDates" />
      <span class="dq"
        ><button
          v-for="q in QUICK"
          :key="q.label"
          type="button"
          :class="{ on: quick === q.label }"
          @click="pickQuick(q)"
        >
          {{ q.label }}
        </button></span
      ></span
    >
  </div>
  <p v-if="error" class="note err" id="traffic-error" role="alert">{{ error }}</p>
  <VisitLog v-if="tab === 'log' && !error" :from="from" :to="to" />
  <template v-else-if="report && !error">
    <div class="tiles" id="traffic-tiles">
      <div v-for="t in tiles" :key="t.label" class="panel tile">
        <div class="tile-label">{{ t.label }}</div>
        <div class="tile-count">
          <b>{{ num(t.count) }}</b><span>명</span><em v-if="t.rate">{{ t.rate }}</em>
        </div>
        <div class="tile-note muted">{{ t.note }}</div>
      </div>
    </div>
    <section class="panel">
      <h2>유입 경로별 결과 <small class="muted">처음 들어온 경로 기준 · 방문자가 많은 순서</small></h2>
      <table class="grid sources" id="traffic-sources">
        <thead>
          <tr>
            <th>유입 경로</th>
            <th>방문자</th>
            <th class="right">견적 받은 사람</th>
            <th class="right">견적 비율</th>
            <th class="right">구매신청한 사람</th>
            <th class="right">구매 비율</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key" :class="{ site: row.isSite }">
            <td>
              <b v-if="!row.isSite">{{ row.name }}</b><template v-else>{{ row.name }}</template
              ><button
                v-if="row.key === 'ETC' && report.sites.length"
                type="button"
                class="open"
                id="traffic-sites"
                :aria-expanded="showSites"
                @click="showSites = !showSites"
              >
                사이트 이름 {{ showSites ? '접기 ▴' : '보기 ▾' }}
              </button>
            </td>
            <td>
              <div class="bar-row">
                <span class="track"><i :style="{ width: barWidth(row) }"></i></span
                ><b class="count">{{ num(row.visitors) }}</b
                ><span class="muted">{{ percent(row.visitors, report.total.visitors) }}</span>
              </div>
            </td>
            <td class="right">{{ num(row.quotes) }}명</td>
            <td class="right">{{ percent(row.quotes, row.visitors) }}</td>
            <td class="right">{{ num(row.orders) }}명</td>
            <td class="right">
              <b>{{ percent(row.orders, row.visitors) }}</b>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th>합계</th>
            <th>
              <div class="bar-row">
                <span class="track"></span><span class="count">{{ num(report.total.visitors) }}</span>
              </div>
            </th>
            <th class="right">{{ num(report.total.quotes) }}명</th>
            <th class="right">{{ percent(report.total.quotes, report.total.visitors) }}</th>
            <th class="right">{{ num(report.total.orders) }}명</th>
            <th class="right">{{ percent(report.total.orders, report.total.visitors) }}</th>
          </tr>
        </tfoot>
      </table>
    </section>
    <section class="panel" id="traffic-days">
      <h2>날짜별 방문자 <small class="muted">하루에 여러 번 와도 1명</small></h2>
      <DailyVisitors :days="report.days" />
    </section>
    <ul class="note note-list">
      <li>
        앱에서 연 링크처럼 출처가 오지 않으면 <b>직접 접속</b>으로 셉니다. 정확한 숫자보다 흐름을 보는 자료입니다.
      </li>
      <li>브라우저를 바꾸거나 쿠키를 지우면 새 방문자로 셉니다. 90일 동안 오지 않아도 새 방문자가 됩니다.</li>
      <li>IP와 회원 정보는 저장하지 않습니다. 검색 로봇과 관리자 화면 접속은 세지 않습니다.</li>
    </ul>
  </template>
</template>
<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '@/api';
import { localYmd, num } from '@/domain/format';
import { CHANNEL_NAMES, percent, sortChannels } from '@/domain/traffic';
import DailyVisitors from '@/components/DailyVisitors.vue';
import VisitLog from '@/components/VisitLog.vue';

const QUICK = [
  { label: '오늘', days: 1 },
  { label: '7일', days: 7 },
  { label: '30일', days: 30 },
  { label: '3개월', days: 90 }
];
const from = ref(''),
  to = ref(''),
  quick = ref(''),
  report = ref(null),
  error = ref(''),
  showSites = ref(false),
  tab = ref('sum');
let lastAsk = 0;

async function load() {
  const ask = ++lastAsk;
  try {
    const answer = await api.getTraffic({ from: from.value, to: to.value });
    if (ask !== lastAsk) return; // 그사이 기간을 또 바꿨으면 늦게 온 답은 버린다
    report.value = answer;
    error.value = '';
  } catch (e) {
    if (ask === lastAsk) error.value = e.message;
  }
}
function pickQuick(q) {
  const start = new Date();
  start.setDate(start.getDate() - q.days + 1);
  from.value = localYmd(start);
  to.value = localYmd(new Date());
  quick.value = q.label;
  return load();
}
function pickDates() {
  quick.value = '';
  if (from.value && to.value) load();
}
onMounted(() => pickQuick(QUICK[2]));

const tiles = computed(() => {
  const { visitors, first_visitors, quotes, orders } = report.value.total;
  return [
    { label: '방문자', count: visitors, note: '기간 안에 여러 번 와도 1명' },
    {
      label: '처음 온 방문자',
      count: first_visitors,
      rate: percent(first_visitors, visitors),
      note: '방문자 가운데 첫 방문'
    },
    { label: '견적 받은 사람', count: quotes, rate: percent(quotes, visitors), note: '방문자에 대한 비율' },
    { label: '구매신청한 사람', count: orders, rate: percent(orders, visitors), note: '날인본까지 올려 접수된 사람' }
  ];
});
const rows = computed(() => {
  const channels = sortChannels(report.value.channels).map(c => ({
    ...c,
    key: c.channel,
    name: CHANNEL_NAMES[c.channel]
  }));
  const sites = report.value.sites.map(s => ({ ...s, key: 'site ' + s.site, name: s.site, isSite: true }));
  return showSites.value ? [...channels, ...sites] : channels;
});
const most = computed(() => Math.max(1, ...report.value.channels.map(c => c.visitors)));
const barWidth = row => (row.visitors / most.value) * 100 + '%';
</script>
<style scoped>
.lead {
  margin: -6px 0 12px;
  font-size: 13.5px;
}
.sample {
  margin-left: 8px;
  padding: 3px 9px;
  border: 1px dashed #d97706;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
  font-size: 13px;
  vertical-align: middle;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin: 12px 0;
}
.tile {
  margin: 0;
  padding: 14px 16px;
}
.tile-label {
  font-size: 13.5px;
  font-weight: 600;
}
.tile-count {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 4px 0 2px;
}
.tile-count b {
  font-size: 28px;
  line-height: 1.2;
}
.tile-count em {
  margin-left: 8px;
  font-style: normal;
  font-weight: 600;
  font-size: 15px;
}
.tile-note {
  font-size: 12.5px;
}
.sources th,
.sources td {
  padding: 8px 12px;
}
.sources .right {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-variant-numeric: tabular-nums;
}
.track {
  width: 240px;
  height: 12px;
}
.track i {
  display: block;
  height: 100%;
  border-radius: 0 4px 4px 0;
  background: var(--navy);
}
.count {
  width: 52px;
  text-align: right;
}
.site td {
  background: #f8fafc;
  font-size: 13px;
}
.site td:first-child {
  padding-left: 28px;
}
.site b {
  font-weight: 400;
}
.site .track i {
  background: #93b4f5;
}
.open {
  margin-left: 8px;
  border: 0;
  background: none;
  color: var(--navy);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
</style>
