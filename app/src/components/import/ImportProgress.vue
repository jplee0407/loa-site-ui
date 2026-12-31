<!-- 검증·등록의 제목과 진행률 막대 (FR-42). progress = newProgress() 모양, action = '검증'·'처리' -->
<template>
  <h2>
    {{ title }} <small v-if="progress.total" class="muted">{{ n(progress.done) }} / {{ n(progress.total) }}건</small
    ><span class="xpct">{{ percent }}%</span>
  </h2>
  <div
    class="xbar"
    role="progressbar"
    :aria-label="title"
    :aria-valuenow="percent"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <i :style="{ width: percent + '%' }"></i>
  </div>
  <p v-if="running" class="xnow">
    <template v-if="progress.now"
      >지금 {{ action }} 중: <b>{{ progress.now.cas_no }}</b>
      <span class="nm1" style="--nmw: 60%" :title="progress.now.name_ko">{{ progress.now.name_ko }}</span></template
    ><template v-else>엑셀 파일을 읽는 중입니다.</template>
  </p>
</template>
<script setup>
import { computed } from 'vue';
const props = defineProps({
  title: { type: String, required: true },
  action: { type: String, required: true },
  progress: { type: Object, required: true },
  running: Boolean
});
const n = v => v.toLocaleString('ko-KR');
const percent = computed(() =>
  props.progress.total ? Math.floor((props.progress.done / props.progress.total) * 100) : 0
);
</script>
<style scoped>
.xpct {
  float: right;
  color: #2563eb;
}
.xbar {
  height: 12px;
  margin: 10px 0;
  overflow: hidden;
  border-radius: 6px;
  background: #e2e8f0;
}
.xbar i {
  display: block;
  height: 100%;
  background: #2563eb;
  transition: width 0.3s;
}
.xnow {
  margin: 12px 0;
  font-size: 15px;
}
</style>
