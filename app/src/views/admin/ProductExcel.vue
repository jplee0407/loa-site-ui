<template>
  <div class="xtop">
    <h1>엑셀 일괄 등록</h1>
    <button v-if="lead" class="btn" type="button" id="xtpl" @click="downloadForm()">양식 다운로드</button>
  </div>
  <p v-if="!lead" class="note">엑셀 일괄 등록은 본부장·팀장 권한이 필요한 기능입니다.</p>
  <template v-else>
    <div class="tabs" role="tablist" id="x-tabs">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        role="tab"
        :id="'xtab-' + t.key"
        :class="{ on: tab === t.key }"
        :aria-selected="tab === t.key"
        @click="tab = t.key"
      >
        {{ t.label }}
      </button>
    </div>
    <ImportHistory v-if="tab === 'history'" />
    <div v-show="tab === 'register'">
      <ol class="stepper">
        <li
          v-for="(t, i) in ['파일 업로드', '검증', '등록']"
          :key="i"
          :class="i < step ? 'done' : i === step ? 'on' : ''"
        >
          {{ t }}
        </li>
      </ol>
      <section v-show="step === 0" class="step panel">
        <h2>1. 파일 업로드</h2>
        <p class="muted">[양식 다운로드]로 받은 양식에 입력한 뒤 올려 주세요. [다음]을 누르면 검증합니다.</p>
        <ul class="muted xguide">
          <li><b>엑셀로 등록</b>: 상품 정보, 가격, 담당자, 견적서 비고(후발등록)</li>
          <li><b>등록 후 [상품 수정]에서 입력</b>: 발암물질, 간소화 등록, 변경등록 비고, 상품별 구매신청서 문구</li>
        </ul>
        <input type="file" v-file id="xfile" accept=".xlsx,.xls,.csv" style="max-width: 420px" ref="fin" />
        <p class="err" id="xmsg">{{ msg }}</p>
        <div class="btns">
          <button class="btn primary" type="button" id="xcheck" :disabled="busy" @click="check">
            {{ busy ? '검증하는 중' : '다음' }}
          </button>
        </div>
      </section>
      <section v-if="step === 1" class="step panel">
        <ImportReview
          :rows="rows"
          :items="items"
          :downloading="busy"
          @back="again"
          @next="register"
          @download="downloadColored"
        />
      </section>
      <section v-if="step === 2" class="step panel">
        <ImportResult
          :rows="rows"
          :items="items"
          :progress="progress"
          :running="running"
          @download="downloadForm"
          @again="again"
          @history="tab = 'history'"
        />
      </section>
    </div>
  </template>
</template>
<script setup>
import { ref, reactive, shallowRef, onBeforeUnmount } from 'vue';
import ImportReview from '@/components/import/ImportReview.vue';
import ImportResult from '@/components/import/ImportResult.vue';
import ImportHistory from '@/components/import/ImportHistory.vue';
import { api } from '@/api';
import { errMsg, run } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { readFile } from '@/composables/file';
import { downloadImportTemplate } from '@/composables/report';
import { newProgress, readImportFile, registerInBatches } from '@/composables/productImport';
import { downloadReviewed, withConfirmed } from '@/composables/importReview';
const TABS = [
  { key: 'register', label: '일괄 등록' },
  { key: 'history', label: '등록 이력' }
];
const { lead } = useAdmin();
const tab = ref('register'),
  step = ref(0),
  fin = ref(null),
  msg = ref(''),
  busy = ref(false),
  rows = shallowRef([]), // 검증 결과: 줄마다 kind(신규·갱신·오류), errors, warns, changes, confirmed("맞음"으로 확인한 주의)
  items = shallowRef([]), // 가격 항목
  running = ref(false),
  progress = reactive(newProgress());
let source = null; // 검증한 엑셀: { file, sheetName }

// 양식 (2026-12-21): 작성 가이드·머리글·예시 줄은 잠금, 입력 칸만 열림 (composables/report.js). 실패한 상품을 주면 같은 양식에 채워 준다
const downloadForm = (failures = []) =>
  run(async () => {
    const [priceItems, admins] = await Promise.all([api.getPriceItems({}), api.listAdmins()]);
    await downloadImportTemplate({ items: priceItems, admins, failures });
  });

// 같은 파일을 고쳐서 다시 고르면 브라우저가 '바뀜'을 알리지 않으므로 선택을 비운다
function again() {
  if (fin.value) fin.value.value = '';
  msg.value = '';
  step.value = 0;
}

async function check() {
  const file = fin.value.files[0];
  if (!file) {
    msg.value = '엑셀 파일을 선택해 주세요.';
    return;
  }
  busy.value = true;
  try {
    const read = await readImportFile(file);
    items.value = await api.getPriceItems({});
    rows.value = withConfirmed(await api.previewImport({ items: read.items }), read.confirmed);
    source = { file, sheetName: read.sheetName };
    msg.value = '';
    step.value = 1;
  } catch (e) {
    msg.value = e && e.code ? errMsg(e) : '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.';
    if (!(e && e.code)) console.error(e);
  } finally {
    busy.value = false;
  }
}

async function downloadColored() {
  busy.value = true;
  try {
    await run(() => downloadReviewed({ ...source, rows: rows.value, items: items.value }));
  } finally {
    busy.value = false;
  }
}

// 검증 결과(이유, 변경 내용)는 서버가 다시 만들므로 보내지 않는다
const toSend = ({ errors, warns, changes, ...item }) => item;
const askBeforeClose = e => e.preventDefault();
async function register() {
  if (running.value) return;
  running.value = true;
  window.addEventListener('beforeunload', askBeforeClose);
  try {
    const { name, b64 } = await readFile(source.file),
      { import_id } = await api.startImport({ file: { name, b64 }, total: rows.value.length });
    Object.assign(progress, newProgress(rows.value.length));
    step.value = 2;
    await registerInBatches(rows.value, progress, batch => api.commitImport({ import_id, items: batch.map(toSend) }));
  } catch (e) {
    msg.value = errMsg(e);
    step.value = 0;
  } finally {
    window.removeEventListener('beforeunload', askBeforeClose);
    running.value = false;
  }
}
onBeforeUnmount(() => window.removeEventListener('beforeunload', askBeforeClose));
</script>
<style scoped>
.xtop {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.xguide {
  margin: 4px 0 12px;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
}
</style>
