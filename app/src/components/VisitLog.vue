<!-- 유입 통계의 세부 이력 탭 (FR-89): 전체 유입처를 최신순 한 목록으로 -->
<template>
  <section class="panel" id="visit-log">
    <h2>접속 이력 <small class="muted">전체 유입처 · 최신순</small></h2>
    <MockGrid :cols="COLS" :rows="visits" :query="{ from, to }" :filter="inPeriod" pager no-find />
    <p class="muted about">
      3개월이 지나면 자동으로 지웁니다. 주소의 ? 뒤(검색어 등)와 IP, 회원 정보는 저장하지 않습니다. 사이트가 주소를 알려
      주지 않으면 첫 주소만 나오거나 '-'로 나옵니다. 같은 사람이 다른 사이트에서 다시 들어오면 한 줄씩 더 남으므로
      방문자 수와 다를 수 있습니다.
    </p>
  </section>
</template>
<script setup>
import { onMounted, shallowRef } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { CHANNEL_NAMES } from '@/domain/traffic';

const props = defineProps({ from: { type: String, required: true }, to: { type: String, required: true } });
const COLS = [
  { label: '접속 일시', v: r => r.visit_dt.slice(0, 19).replace('T', ' ') },
  { label: '접속 경로', v: r => CHANNEL_NAMES[r.channel] },
  { label: '접속 URL (들어오기 전 사이트)', v: r => r.referer_url || '-', cls: 'visit-url' }
].map(c => ({ ...c, nosort: true }));

const visits = shallowRef([]);
const inPeriod = r => r.visit_dt.slice(0, 10) >= props.from && r.visit_dt.slice(0, 10) <= props.to;
onMounted(async () => {
  visits.value = await run(() => api.listVisits());
});
</script>
<style scoped>
.about {
  margin: 10px 0 0;
  font-size: 12.5px;
}
:deep(.visit-url) {
  overflow-wrap: anywhere;
}
</style>
