<!-- SCR-A-21 보관정보 삭제 (FR-94): 시스템관리자만. 스위치를 켜면 서버가 뒤에서 지우므로 다른 화면으로 옮겨도 된다 -->
<template>
  <h1>보관정보 삭제</h1>
  <p class="note">켜면 보관 기간이 지난 정보를 매일 새벽 3시 30분에 지웁니다. 지운 정보는 되돌릴 수 없습니다.</p>
  <template v-if="data">
    <div class="rt-list">
      <section v-for="row in data.items" :key="row.item_cd" class="rt-row" :id="'rt-' + row.item_cd">
        <div>
          <h2>{{ ITEMS[row.item_cd].name }}</h2>
          <p>{{ ITEMS[row.item_cd].text }}</p>
        </div>
        <div class="rt-cnt">
          <b>{{ num(row.target_cnt) }}건</b><small>지금 지워야 할 대상</small>
        </div>
        <button
          type="button"
          class="rt-switch"
          role="switch"
          :aria-checked="row.on"
          :aria-label="ITEMS[row.item_cd].name + ' 삭제'"
          :disabled="busy"
          @click="row.on ? turn(row, false) : (asking = row)"
        >
          <span
            >{{ row.start_dt ? '예약됨' : row.on ? '켜짐' : '꺼짐'
            }}<small v-if="row.start_dt">{{ ymdhm(row.start_dt) }}</small></span
          ><i aria-hidden="true"></i>
        </button>
      </section>
    </div>
    <h2>예약과 결과</h2>
    <p v-if="!data.runs.length && !reserved.length" class="muted" id="rt-none">예약과 지운 기록이 없습니다.</p>
    <template v-else>
      <table class="grid mini" id="rt-runs">
        <thead>
          <tr>
            <th
              v-for="title in ['항목', '결과', '예약 시간', '시작', '끝난 시각', '대상', '성공', '실패']"
              :key="title"
            >
              {{ title }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in reserved" :key="row.item_cd" class="rt-wait">
            <td>{{ ITEMS[row.item_cd].name }}</td>
            <td><span class="tag wait">예약됨</span></td>
            <td>{{ ymdhm(row.start_dt) }}</td>
            <td>-</td>
            <td>-</td>
            <td>{{ num(row.target_cnt) }}</td>
            <td>-</td>
            <td>-</td>
          </tr>
          <tr v-for="run in data.runs" :key="run.run_id">
            <td>{{ ITEMS[run.item_cd].name }}</td>
            <td>
              <progress
                v-if="run.status_cd === 'RUNNING'"
                :value="run.done_cnt + run.fail_cnt"
                :max="run.target_cnt"
              ></progress
              ><span class="tag" :class="runResult(run).cls">{{ runResult(run).text }}</span>
            </td>
            <td>{{ run.reserve_dt ? ymdhm(run.reserve_dt) : '-' }}</td>
            <td>{{ ymdhm(run.start_dt) }}</td>
            <td>{{ run.end_dt ? ymdhm(run.end_dt) : '-' }}</td>
            <td>{{ num(run.target_cnt) }}</td>
            <td>{{ num(run.done_cnt) }}</td>
            <td>{{ num(run.fail_cnt) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="muted rt-foot">실패한 건은 다음 날 새벽에 다시 지웁니다.</p>
    </template>
  </template>
  <TurnOn v-if="asking" :row="asking" :busy="busy" @close="asking = null" @ok="turn(asking, true, $event)" />
</template>
<script setup>
import { computed, onActivated, onDeactivated, ref } from 'vue';
import TurnOn from '@/components/retention/TurnOn.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { num, ymdhm } from '@/domain/format';
import { RETENTION_ITEMS as ITEMS, runResult } from '@/domain/retention';

const REFRESH_MS = 3000,
  RESERVED_MS = 30000;
const data = ref(null),
  asking = ref(null),
  busy = ref(false);
const reserved = computed(() => data.value.items.filter(row => row.start_dt));
let timer = null,
  closed = false;

/** 지우는 동안과 예약을 기다리는 동안에만 다시 읽는다. */
function show(next) {
  data.value = next;
  clearTimeout(timer);
  if (closed) return;
  if (next.runs.some(one => one.status_cd === 'RUNNING')) timer = setTimeout(refresh, REFRESH_MS);
  else if (next.items.some(one => one.start_dt)) timer = setTimeout(refresh, RESERVED_MS);
}
async function load() {
  show(await api.getRetention());
}
async function refresh() {
  try {
    await load();
  } catch {
    if (!closed) timer = setTimeout(refresh, REFRESH_MS);
  }
}
/** @param {string | null} [startDt] 예약한 시작 시간. 없으면 지금 바로 */
async function turn(row, on, startDt = null) {
  busy.value = true;
  try {
    show(await run(() => api.switchRetention({ item: row.item_cd, on, start_dt: startDt }), doneMsg(row, on, startDt)));
    asking.value = null;
    if (on && !startDt) {
      clearTimeout(timer);
      timer = setTimeout(refresh, 1000); // 서버가 지우기 시작한 모습이 보이게
    }
  } finally {
    busy.value = false;
  }
}
function doneMsg(row, on, startDt) {
  if (!on) return row.start_dt ? '예약을 취소했습니다.' : '삭제를 껐습니다.';
  if (startDt) return ymdhm(startDt) + '에 지우도록 예약했습니다. 아래 [예약과 결과]에서 확인해 주세요.';
  if (!row.target_cnt) return '삭제를 켰습니다. 지금은 지울 대상이 없습니다.';
  return '지우기 시작했습니다. 아래 [예약과 결과]에서 확인해 주세요.';
}
// 탭은 보이지 않아도 남아 있으므로, 들어올 때마다 새로 읽고 나가면 그만 읽는다
onActivated(() => {
  closed = false;
  refresh();
});
onDeactivated(() => {
  closed = true;
  clearTimeout(timer);
});
</script>
<style scoped>
.rt-list {
  display: grid;
  gap: 12px;
  margin: 14px 0 26px;
}
.rt-row {
  display: grid;
  grid-template-columns: 1fr 150px 190px;
  align-items: center;
  padding: 14px 20px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
}
.rt-row h2 {
  margin: 0 0 4px;
  font-size: 16px;
}
.rt-row p {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}
.rt-cnt {
  text-align: center;
}
.rt-cnt b {
  display: block;
  font-size: 22px;
  line-height: 1.25;
}
.rt-cnt small {
  font-size: 12px;
  color: var(--muted);
}
.rt-switch {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
  border: 0;
  background: none;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
}
.rt-switch small {
  display: block;
  font-size: 12px;
  font-weight: 400;
}
.rt-switch i {
  position: relative;
  width: 46px;
  height: 26px;
  border-radius: 13px;
  background: #94a3b8;
  transition: background 0.15s;
}
.rt-switch i::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  transition: left 0.15s;
}
.rt-switch[aria-checked='true'] {
  color: var(--navy);
}
.rt-switch[aria-checked='true'] i {
  background: var(--navy);
}
.rt-switch[aria-checked='true'] i::after {
  left: 23px;
}
#rt-runs {
  width: 100%;
}
#rt-runs progress {
  width: 110px;
  margin-right: 8px;
  accent-color: var(--navy);
}
.rt-foot {
  font-size: 13px;
}
</style>
