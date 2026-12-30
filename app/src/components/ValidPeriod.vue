<!-- 견적유효기간 한 벌 (FR-64): 발급일로부터 N개월 또는 마지막 날짜(년·월·일을 각각 고름). 화산협과 비화산협 물질이 하나씩 쓴다
     v-model = { valid_period: 'N개월', valid_until_dt: 'YYYY-MM-DD' 또는 null } -->
<template>
  <fieldset :id="id" class="vp">
    <legend>{{ title }}</legend>
    <p v-if="passed" class="err passed">
      정한 날짜({{ passed }})가 지나 발급일로부터 {{ months }}개월로 돌아갔습니다. 확인하고 저장하면 알림이 사라집니다.
    </p>
    <label class="vrow"
      ><input v-model="mode" type="radio" :name="id + '-mode'" value="M" /> <span>발급일로부터</span
      ><input
        v-model.number="months"
        type="number"
        min="1"
        :max="VALID_MONTHS_MAX"
        required
        class="field n"
        :aria-label="title + ' 개월 수'"
        :disabled="mode !== 'M'"
      /><span>개월 (1~{{ VALID_MONTHS_MAX }})</span></label
    >
    <div class="vrow">
      <label class="way"
        ><input v-model="mode" type="radio" :name="id + '-mode'" value="D" /> <span>마지막 날짜</span></label
      >
      <label v-for="part in PARTS" :key="part.key" class="part"
        ><select
          v-model.number="day[part.key]"
          class="field"
          :data-part="part.key"
          :aria-label="title + ' ' + part.name"
          :disabled="mode !== 'D'"
        >
          <option v-for="n in choices[part.key]" :key="n" :value="n">{{ n }}</option></select
        >{{ part.name }}</label
      >
      <span>까지</span>
    </div>
    <p class="muted ex">
      <template v-if="mode === 'M'"
        >예: 오늘 발급하면 <b>{{ monthsLater }}까지</b> (달 끝은 그달 마지막 날)</template
      ><template v-else
        ><b>{{ lastDay }}까지</b>. 지나면 자동으로 <b>발급일로부터 {{ months }}개월</b>로 돌아가고 관리자에게
        알립니다.</template
      >
    </p>
  </fieldset>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue';
import {
  quoteValidUntil,
  validDatePassed,
  validMonths,
  validPeriodText,
  VALID_MONTHS_DEFAULT,
  VALID_MONTHS_MAX
} from '@/domain/quoteValid';
import { localYmd, pad2 } from '@/domain/format';
const props = defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  modelValue: { type: Object, required: true }
});
const emit = defineEmits(['update:modelValue']);
const PARTS = [
  { key: 'y', name: '년' },
  { key: 'm', name: '월' },
  { key: 'd', name: '일' }
];
const today = localYmd(new Date()),
  saved = props.modelValue,
  isPassed = validDatePassed(saved, today),
  savedMonths = validMonths(saved.valid_period) || VALID_MONTHS_DEFAULT;
const passed = isPassed ? saved.valid_until_dt : '';
const mode = ref(saved.valid_until_dt && !isPassed ? 'D' : 'M'), // M 개월, D 마지막 날짜
  months = ref(savedMonths);
const isMonths = n => Number.isInteger(n) && n >= 1 && n <= VALID_MONTHS_MAX;
const monthsLater = computed(() =>
  quoteValidUntil(today, validPeriodText(isMonths(months.value) ? months.value : savedMonths))
);
const [y, m, d] = (mode.value === 'D' ? saved.valid_until_dt : monthsLater.value).split('-').map(Number);
const day = reactive({ y, m, d });
const upTo = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const daysInMonth = computed(() => new Date(day.y, day.m, 0).getDate());
const thisYear = Number(today.slice(0, 4));
const choices = computed(() => ({
  y: upTo(thisYear, thisYear + 1),
  m: upTo(1, 12),
  d: upTo(1, daysInMonth.value)
}));
// 31일을 고른 채 30일까지인 달로 바꾸면 그달 마지막 날로
watch(daysInMonth, last => (day.d = Math.min(day.d, last)));
const lastDay = computed(() => day.y + '-' + pad2(day.m) + '-' + pad2(day.d));
// 날짜로 바꾸면 개월 칸이 잠기므로, 잘못 적어 둔 개월은 저장된 값으로 되돌린다(날짜가 지나면 돌아갈 값)
watch(mode, way => {
  if (way === 'D' && !isMonths(months.value)) months.value = savedMonths;
});
watch([mode, months, lastDay], () =>
  emit('update:modelValue', {
    valid_period: validPeriodText(months.value),
    valid_until_dt: mode.value === 'D' ? lastDay.value : null
  })
);
</script>
<style scoped>
.vp {
  min-width: 0;
  margin: 0 0 10px;
  padding: 8px 12px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.vp legend {
  padding: 0 6px;
  font-size: 14px;
  font-weight: 700;
}
.vrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin: 0 0 6px;
  font-size: 14px;
}
.way,
.part {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.vrow .field {
  width: auto;
  padding: 4px 6px;
}
.vrow .n {
  width: 72px;
  text-align: right;
}
.passed {
  margin: 0 0 6px;
  font-size: 13px;
}
.ex {
  margin: 0;
  font-size: 12px;
}
</style>
