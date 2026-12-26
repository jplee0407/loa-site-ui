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
          v-for="(t, i) in ['파일 업로드', '검증 결과', '등록 결과']"
          :key="i"
          :class="i < step ? 'done' : i === step ? 'on' : ''"
        >
          {{ t }}
        </li>
      </ol>
      <section v-show="step === 0" class="step panel">
        <h2>1. 파일 업로드</h2>
        <p class="muted">
          [양식 다운로드]로 받은 양식에 상품을 입력하고, 그 파일을 선택한 뒤 [검증 시작]을 눌러 주세요.
        </p>
        <ul class="muted xguide">
          <li>
            <b>엑셀로 등록</b>: 상품 정보(환경공단 직접 구매·발암물질·간소화 등록 포함), 가격, 담당자, 견적서
            비고(후발등록·변경등록)
          </li>
          <li><b>등록 후 [상품 수정]에서 입력</b>: 상품별 구매신청서 문구</li>
        </ul>
        <input
          type="file"
          v-file
          id="xfile"
          accept=".xlsx,.xls,.csv"
          style="max-width: 420px"
          ref="fin"
          @change="msg = ''"
        />
        <p class="err" id="xmsg">{{ msg }}</p>
        <div class="btns">
          <button class="btn primary go" type="button" id="xcheck" @click="check">검증 시작</button>
        </div>
      </section>
      <section v-if="step === 1" class="step panel">
        <ImportReview
          :rows="rows"
          :items="items"
          :progress="checked"
          :running="checking"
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
import { downloadImportTemplate } from '@/composables/importTemplate';
import { checkInBatches, newProgress, readImportFile, registerInBatches } from '@/composables/productImport';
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
  checking = ref(false),
  checked = reactive(newProgress()), // 검증 진행률
  running = ref(false),
  progress = reactive(newProgress());
let source = null; // 검증한 엑셀: { file, sheetName }

// 양식 (2026-12-21): 작성 가이드·머리글·예시 줄은 잠금, 입력 칸만 열림 (composables/importTemplate.js). 실패한 상품을 주면 같은 양식에 채워 준다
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

const READ_ERR = '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.';
// 바로 검증 결과 화면으로 넘어가 진행률을 보여 준다. 파일을 읽지 못하거나 연결이 끊기면 파일 업로드로 돌아온다
async function check() {
  const file = fin.value.files[0];
  if (!file) {
    msg.value = '엑셀 파일을 선택해 주세요.';
    return;
  }
  msg.value = '';
  rows.value = [];
  Object.assign(checked, newProgress());
  checking.value = true;
  step.value = 1;
  try {
    const read = await readSource(file);
    source = { file, sheetName: read.sheetName };
    items.value = await api.getPriceItems({});
    checked.total = read.items.length;
    await checkInBatches(read.items, checked, api.previewImport, found => {
      rows.value = [...rows.value, ...withConfirmed(found, read.confirmed)];
    });
  } catch (e) {
    msg.value = errMsg(e);
    step.value = 0;
  } finally {
    checking.value = false;
  }
}
async function readSource(file) {
  await new Promise(done => setTimeout(done, 50)); // 큰 파일을 읽는 동안 화면이 멈추므로 바뀐 화면을 먼저 그린다
  try {
    return await readImportFile(file);
  } catch (e) {
    if (!e.code) console.error(e);
    throw e.code ? e : Object.assign(new Error(READ_ERR), { code: 'IMPORT_FILE' });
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
.step :deep(.go) {
  min-width: 150px;
  justify-content: center;
  text-align: center;
}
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
