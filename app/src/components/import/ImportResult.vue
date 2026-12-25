<!-- 일괄 등록 3단계: 등록 중(진행률)과 등록 결과 (FR-42). 건수를 누르면 변경 전·후 또는 실패한 상품을 보여 준다 -->
<template>
  <div v-if="running" id="xrun">
    <ImportProgress title="3. 등록 중" action="처리" :progress="progress" running />
    <ImportCounts :boxes="boxes" />
    <p class="muted" style="margin: 0">끝날 때까지 이 창을 닫지 마세요. 실패한 상품이 있어도 끝까지 진행합니다.</p>
  </div>
  <div v-else id="xdone">
    <h2>
      3. 등록 결과
      <small class="muted">{{ n(progress.created + progress.updated) }}건 성공 · {{ n(failed.length) }}건 실패</small>
    </h2>
    <ImportCounts id="xdone-counts" :boxes="boxes" :picked="picked" clickable @pick="picked = $event" />
    <template v-if="picked === 'failed'">
      <p style="margin: 0 0 6px">
        <b>등록되지 않은 상품</b>
        <span class="muted"> 엑셀로 내려받아 고친 뒤 다시 올려 주세요.</span>
      </p>
      <AgList id="xfail" :cols="FAIL_COLS" :rows="failed" :pager="failed.length > PAGE" no-find />
    </template>
    <ImportChanges v-else :key="picked" :rows="saved" :items="items" :kind="KINDS[picked] || ''" />
    <div class="btns" style="margin-top: 12px">
      <button v-if="failed.length" class="btn" type="button" id="xfailxls" @click="$emit('download', failed)">
        등록되지 않은 상품 엑셀 다운로드</button
      ><button class="btn ghost" type="button" id="xagain" @click="$emit('again')">다른 파일 업로드</button
      ><button class="btn" type="button" id="xhist" @click="$emit('history')">등록 이력</button
      ><router-link class="btn primary go" to="/admin/products">상품 목록</router-link>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, watch } from 'vue';
import AgList from '@/components/AgList.vue';
import ImportCounts from '@/components/ImportCounts.vue';
import ImportChanges from './ImportChanges.vue';
import ImportProgress from './ImportProgress.vue';
import { NEW, CHANGED, SAME } from '@/composables/importReview';
const props = defineProps({
  rows: { type: Array, required: true },
  items: { type: Array, required: true },
  progress: { type: Object, required: true },
  running: Boolean
});
defineEmits(['download', 'again', 'history']);
const PAGE = 20,
  KINDS = { created: NEW, changed: CHANGED, same: SAME };
const FAIL_COLS = [
  { key: 'row_no', label: '엑셀 줄' },
  { key: 'cas_no', label: 'CAS No.' },
  { key: 'name_ko', label: '물질명', nm: true },
  { key: 'err', label: '이유', cls: 'wrap err' }
];
const n = v => v.toLocaleString('ko-KR');
const picked = ref('all');
const boxes = computed(() => [
  { key: 'all', label: '전체', count: props.progress.total },
  { key: 'created', label: NEW, count: props.progress.created },
  { key: 'changed', label: CHANGED, count: props.progress.updated - props.progress.same },
  { key: 'same', label: SAME, count: props.progress.same },
  { key: 'failed', label: '실패', count: props.progress.failures.length, tone: 'bad' }
]);
const failed = computed(() => props.progress.failures.map(f => ({ ...f.item, err: f.err }))),
  saved = computed(() => {
    const lost = new Set(props.progress.failures.map(f => f.item.row_no));
    return props.rows.filter(r => !lost.has(r.row_no));
  });
// 끝나면 실패한 상품부터 보여 준다
watch(
  () => props.running,
  running => {
    if (!running) picked.value = props.progress.failures.length ? 'failed' : 'all';
  }
);
</script>
