<!-- 날짜별 방문자 선 그래프 (FR-89). 마우스를 올리면 그날의 수를 보여 준다 -->
<template>
  <div class="daily" @mousemove="hover" @mouseleave="picked = null">
    <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" width="100%" role="img" :aria-label="summary">
      <g v-for="tick in ticks" :key="tick">
        <line :x1="LEFT" :x2="WIDTH" :y1="yOf(tick)" :y2="yOf(tick)" :class="tick ? 'grid-line' : 'base-line'" />
        <text :x="LEFT - 8" :y="yOf(tick) + 4" text-anchor="end">{{ num(tick) }}</text>
      </g>
      <text v-for="i in dateTicks(days.length)" :key="i" :x="xOf(i)" :y="HEIGHT - 6" :text-anchor="anchorOf(i)">
        {{ shortDate(days[i].day) }}
      </text>
      <polyline :points="days.map((d, i) => xOf(i) + ',' + yOf(d.visitors)).join(' ')" class="visit-line" />
      <line v-if="picked !== null" :x1="xOf(picked)" :x2="xOf(picked)" :y1="TOP" :y2="yOf(0)" class="cross" />
      <circle v-if="marked !== null" :cx="xOf(marked)" :cy="yOf(days[marked].visitors)" r="5" class="dot" />
    </svg>
    <div v-if="picked !== null" class="tip" :style="tipStyle">
      {{ days[picked].day }} · <b>{{ num(days[picked].visitors) }}명</b>
    </div>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue';
import { num } from '@/domain/format';
import { axisTicks, dateTicks } from '@/domain/traffic';

const props = defineProps({ days: { type: Array, required: true } });
const WIDTH = 1000,
  HEIGHT = 170,
  LEFT = 44,
  RIGHT = 10,
  TOP = 12,
  BOTTOM = 30;
const picked = ref(null);
watch(
  () => props.days,
  () => (picked.value = null)
);

const most = computed(() => Math.max(...props.days.map(d => d.visitors)));
const ticks = computed(() => axisTicks(most.value));
// 하루만 고르면 선이 없으므로 점으로 보여 준다
const marked = computed(() => picked.value ?? (props.days.length === 1 ? 0 : null));
const summary = computed(() => `날짜별 방문자: ${props.days.length}일 동안 하루 최대 ${num(most.value)}명`);

const plotWidth = WIDTH - LEFT - RIGHT - 10;
const xOf = i => LEFT + 10 + (props.days.length > 1 ? (i * plotWidth) / (props.days.length - 1) : plotWidth / 2);
const yOf = value => HEIGHT - BOTTOM - (value / ticks.value[2]) * (HEIGHT - BOTTOM - TOP);
const anchorOf = i => (i > 0 && i === props.days.length - 1 ? 'end' : 'middle');
const shortDate = day => day.slice(5).replace('-', '/');

function hover(event) {
  const box = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * WIDTH;
  const ratio = (x - LEFT - 10) / plotWidth;
  picked.value = Math.round(Math.min(1, Math.max(0, ratio)) * (props.days.length - 1));
}
/** 오른쪽 끝에서는 안내가 잘리지 않게 왼쪽에 띄운다 */
const tipStyle = computed(() => {
  const left = (xOf(picked.value) / WIDTH) * 100;
  return left > 80 ? { right: 100 - left + 1 + '%' } : { left: left + 1 + '%' };
});
</script>
<style scoped>
.daily {
  position: relative;
}
text {
  font-size: 12px;
  fill: var(--muted);
}
.grid-line {
  stroke: #e8edf4;
}
.base-line {
  stroke: #cbd5e1;
}
.visit-line {
  fill: none;
  stroke: var(--navy);
  stroke-width: 2;
  stroke-linejoin: round;
}
.cross {
  stroke: #94a3b8;
  stroke-dasharray: 3 3;
}
.dot {
  fill: var(--navy);
  stroke: #fff;
  stroke-width: 2;
}
.tip {
  position: absolute;
  top: 0;
  padding: 5px 9px;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: #fff;
  font-size: 13px;
  box-shadow: 0 2px 8px rgb(15 23 42 / 12%);
  pointer-events: none;
}
</style>
