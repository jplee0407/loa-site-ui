<!-- 날짜와 시간 고르기: 칸을 누르면 달력과 시간 단추가 열리고 [확인]을 눌러야 들어간다. '2027-01-02 14:00'처럼 바로 적어도 된다 -->
<template>
  <span class="dtp"
    ><input
      :id="id"
      class="field"
      :value="model.replace('T', ' ')"
      :placeholder="placeholder"
      :aria-label="label"
      autocomplete="off"
      @change="type"
      @click="open" /><button type="button" class="dtp-open" :aria-label="label + ' 고르기'" @click="open">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17M8 2.8v4M16 2.8v4" stroke-linecap="round" />
      </svg></button
  ></span>
  <Modal v-if="picked" :title="label" tight @close="picked = null">
    <div class="dtp-box">
      <div class="dtp-cal">
        <div class="dtp-month">
          <button type="button" aria-label="지난달" @click="month = moveMonth(month, -1)">‹</button
          ><b>{{ +month.slice(0, 4) }}년 {{ +month.slice(5) }}월</b
          ><button type="button" aria-label="다음 달" @click="month = moveMonth(month, 1)">›</button>
        </div>
        <div class="dtp-days">
          <span v-for="name in '일월화수목금토'" :key="name">{{ name }}</span><button
            v-for="cell in monthCells(month)"
            :key="cell.ymd"
            type="button"
            :data-day="cell.ymd"
            :class="{ on: cell.ymd === picked.ymd, out: !cell.inMonth, today: cell.ymd === today }"
            :disabled="!!min && cell.ymd < min.slice(0, 10)"
            @click="picked.ymd = cell.ymd"
          >
            {{ cell.day }}
          </button>
        </div>
      </div>
      <div class="dtp-time">
        <div class="dtp-half">
          <button type="button" :class="{ on: !picked.isPm }" @click="picked.isPm = false">오전</button
          ><button type="button" :class="{ on: picked.isPm }" @click="picked.isPm = true">오후</button>
        </div>
        <h4>시</h4>
        <div class="dtp-nums" data-part="hour">
          <button
            v-for="hour in HOURS"
            :key="hour"
            type="button"
            :class="{ on: hour === picked.hour }"
            @click="picked.hour = hour"
          >
            {{ hour }}
          </button>
        </div>
        <h4>분</h4>
        <div class="dtp-nums" data-part="minute">
          <button
            v-for="minute in MINUTES"
            :key="minute"
            type="button"
            :class="{ on: minute === picked.minute }"
            @click="picked.minute = minute"
          >
            {{ minute }}
          </button>
        </div>
      </div>
    </div>
    <p class="dtp-sum" :class="{ err: isPast }">
      {{ dateTimeText(value) }}<template v-if="isPast"> · 지난 시간입니다</template>
    </p>
    <template #foot
      ><button v-if="clearable && model" type="button" class="btn ghost dtp-clear" @click="finish('')">비우기</button
      ><button type="button" class="btn ghost" @click="picked = null">취소</button
      ><button type="button" class="btn primary" data-pick :disabled="isPast" @click="finish(value)">
        확인
      </button></template
    >
  </Modal>
</template>
<script setup>
import { computed, ref } from 'vue';
import Modal from '@/components/Modal.vue';
import { toast } from '@/composables/ui';
import { dateTimeText, monthCells, moveMonth, parseDateTime, toHour24 } from '@/domain/dateTime';
import { localDt, localYmd } from '@/domain/format';

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const model = defineModel({ type: String, required: true }); // '2027-01-02T14:00', 없으면 빈 글자
const props = defineProps({
  id: String,
  label: { type: String, required: true },
  placeholder: { type: String, default: '날짜와 시간' },
  min: String, // 이보다 앞선 시간은 고를 수 없다
  clearable: Boolean
});

const picked = ref(null), // 창에서 고르는 중인 값. 닫혀 있으면 null
  month = ref(''),
  today = localYmd(new Date());
const value = computed(() => {
  const { ymd, isPm, hour, minute } = picked.value;
  return `${ymd}T${String(toHour24(isPm, hour)).padStart(2, '0')}:${minute}`;
});
const isPast = computed(() => !!props.min && value.value < props.min);

function open() {
  const [ymd, time] = (model.value || nextHour()).split('T'),
    hour = +time.slice(0, 2);
  picked.value = { ymd, isPm: hour >= 12, hour: hour % 12 || 12, minute: time.slice(3, 5) };
  month.value = ymd.slice(0, 7);
}
function nextHour() {
  const at = new Date();
  at.setHours(at.getHours() + 1, 0, 0);
  return localDt(at);
}
function finish(next) {
  model.value = next;
  picked.value = null;
}
/** 손으로 적은 값. 읽을 수 없으면 예전 값으로 되돌린다 */
function type(event) {
  const text = event.target.value,
    next = text.trim() ? parseDateTime(text) : '';
  if (next === null) {
    event.target.value = model.value.replace('T', ' ');
    toast('날짜와 시간을 2027-01-02 14:00처럼 적어 주세요.', true);
  } else finish(next);
}
</script>
<style scoped>
.dtp {
  position: relative;
  display: inline-block;
}
.dtp .field {
  width: 190px;
  padding-right: 36px;
}
.dtp-open {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  padding: 6px;
  border: 0;
  background: none;
  color: #64748b;
  cursor: pointer;
}
.dtp-box {
  display: grid;
  grid-template-columns: 280px 200px;
  gap: 24px;
}
.dtp-month {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.dtp-box button {
  height: 36px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: none;
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  cursor: pointer;
}
.dtp-month button {
  width: 36px;
  font-size: 22px;
  line-height: 1;
}
.dtp-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  text-align: center;
}
.dtp-days span {
  padding: 4px 0;
  font-size: 12.5px;
  color: var(--muted);
}
.dtp-box .out {
  color: #94a3b8;
}
.dtp-box .today {
  border-color: #94a3b8;
}
.dtp-box button:disabled {
  color: #cbd5e1;
  cursor: default;
}
.dtp-box button:hover:enabled {
  background: #eff6ff;
}
.dtp-box button.on,
.dtp-box button.on:hover:enabled {
  border-color: var(--navy);
  background: var(--navy);
  color: #fff;
  font-weight: 700;
}
.dtp-time h4 {
  margin: 10px 0 4px;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--muted);
}
.dtp-half {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.dtp-nums {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
.dtp-half button,
.dtp-nums button {
  height: 32px;
  border-color: var(--line);
}
.dtp-sum {
  margin: 14px 0 0;
  padding: 9px 12px;
  border-radius: 8px;
  background: #f1f5f9;
  text-align: center;
  font-weight: 700;
}
.dtp-clear {
  margin-right: auto;
}
</style>
