<template>
  <h1>엑셀 일괄 등록</h1>
  <ol class="stepper">
    <li
      v-for="(t, i) in ['양식 내려받기', '파일 올리기', '확인', '등록']"
      :key="i"
      :class="i < step ? 'done' : i === step ? 'on' : ''"
    >
      {{ t }}
    </li>
  </ol>
  <section v-show="step === 0" class="step panel">
    <h2>1. 양식 내려받기</h2>
    <p class="muted">양식을 내려받아 맨 위의 <b>작성 가이드</b>에 따라 입력해 주세요.</p>
    <ul class="muted xguide">
      <li><b>엑셀로 등록</b>: 상품 정보, 가격, 담당자, 견적서 비고(후발등록)</li>
      <li><b>등록 후 [상품 수정]에서 입력</b>: 발암물질, 간소화 등록, 변경등록 비고, 상품별 구매신청서 문구</li>
    </ul>
    <div class="btns">
      <button class="btn" type="button" id="xtpl" @click="downloadForm()">양식 다운로드</button
      ><button class="btn primary" type="button" @click="step = 1">다음</button>
    </div>
  </section>
  <section v-show="step === 1" class="step panel">
    <h2>2. 파일 올리기</h2>
    <input
      type="file"
      v-file
      id="xfile"
      accept=".xlsx,.xls,.csv"
      style="max-width: 420px"
      ref="fin"
      @change="file = $event.target.files[0]"
    />
    <p class="err" id="xmsg">{{ msg }}</p>
    <div class="btns">
      <button class="btn ghost" type="button" @click="step = 0">이전</button
      ><button class="btn primary" type="button" id="xcheck" @click="check">확인하기</button>
    </div>
  </section>
  <section v-show="step === 2" class="step panel">
    <h2>3. 확인</h2>
    <ImportCounts
      id="xcounts"
      :total="pv.length"
      :created="pv.filter(x => x.kind === '신규').length"
      :updated="pv.filter(x => x.kind === '갱신').length"
      :failed="wrong.length"
      failed-label="오류"
    />
    <ul class="note note-list">
      <li v-if="wrong.length">오류가 있는 상품은 빼고 등록합니다. 고친 뒤 따로 올릴 수 있습니다.</li>
      <li id="xblank"><b class="err">주의: 금액을 비운 칸은 기존 가격이 지워집니다.</b></li>
      <li>엑셀에 없는 상품은 바뀌지 않습니다.</li>
    </ul>
    <AgList v-if="wrong.length" id="xres" :cols="failCols('오류 내용')" :rows="wrong" no-find />
    <div class="btns" style="margin-top: 12px">
      <button class="btn ghost" type="button" @click="again">다시 올리기</button
      ><button class="btn primary" type="button" id="xcommit" :disabled="!ready.length" @click="register">
        {{ wrong.length ? `오류 ${n(wrong.length)}건 빼고 ` : '' }}{{ n(ready.length) }}건 등록
      </button>
    </div>
  </section>
  <section v-if="step === 3 && running" class="step panel" id="xrun">
    <h2>
      4. 등록 중 <small class="muted">{{ n(progress.done) }} / {{ n(progress.total) }}건</small
      ><span class="xpct">{{ percent }}%</span>
    </h2>
    <div class="xbar" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
      <i :style="{ width: percent + '%' }"></i>
    </div>
    <p v-if="progress.now" class="xnow">
      지금 처리 중: <b>{{ progress.now.cas_no }}</b> {{ progress.now.name_ko }}
    </p>
    <ImportCounts
      :total="progress.total"
      :created="progress.created"
      :updated="progress.updated"
      :failed="progress.failures.length"
    />
    <p class="muted" style="margin: 0">끝날 때까지 이 창을 닫지 마세요. 실패한 상품이 있어도 끝까지 진행합니다.</p>
  </section>
  <section v-if="step === 3 && !running" class="step panel" id="xdone">
    <h2>
      4. 등록 완료
      <small class="muted">{{ n(progress.created + progress.updated) }}건 성공 · {{ n(failed.length) }}건 실패</small>
    </h2>
    <ImportCounts :total="pv.length" :created="progress.created" :updated="progress.updated" :failed="failed.length" />
    <p v-if="progress.mailFailed" class="err">실무 담당자에게 알림 메일을 보내지 못했습니다. 직접 알려 주세요.</p>
    <template v-if="failed.length">
      <p style="margin: 0 0 6px">
        <b>실패한 상품</b>
        <span class="muted"> 엑셀로 내려받아 고친 뒤 다시 올려 주세요.</span>
      </p>
      <AgList id="xfail" :cols="failCols('실패 이유')" :rows="failed" no-find />
    </template>
    <div class="btns" style="margin-top: 12px">
      <template v-if="failed.length"
        ><button class="btn" type="button" id="xfailxls" @click="downloadForm(failed)">실패한 상품 엑셀 내려받기</button
        ><button class="btn ghost" type="button" @click="again">다시 올리기</button></template
      ><router-link class="btn primary" to="/admin/products">상품 목록</router-link>
    </div>
  </section>
</template>
<script setup>
import { ref, reactive, computed, onBeforeUnmount } from 'vue';
import AgList from '@/components/AgList.vue';
import ImportCounts from '@/components/ImportCounts.vue';
import { api } from '@/api';
import { errMsg, run } from '@/composables/ui';
import { downloadImportTemplate } from '@/composables/report';
import { newProgress, readImportFile, registerInBatches } from '@/composables/productImport';
const failCols = reason => [
  { key: 'cas_no', label: 'CAS No.' },
  { key: 'name_ko', label: '물질명', nm: true },
  { key: 'err', label: reason, cls: 'wrap err' }
];
const n = v => v.toLocaleString('ko-KR');
const step = ref(0),
  file = ref(null),
  fin = ref(null),
  msg = ref(''),
  pv = ref([]), // 확인 결과: 줄마다 kind(신규·갱신·오류), err
  running = ref(false),
  progress = reactive(newProgress());
const wrong = computed(() => pv.value.filter(x => x.kind === '오류')),
  ready = computed(() => pv.value.filter(x => x.kind !== '오류')),
  failed = computed(() => [...wrong.value, ...progress.failures.map(f => ({ ...f.item, err: f.err }))]),
  percent = computed(() => (progress.total ? Math.floor((progress.done / progress.total) * 100) : 0));
// 양식 (2026-12-21): 작성 가이드·머리글·예시 줄은 잠금, 입력 칸만 열림 (composables/report.js). 실패한 상품을 주면 같은 양식에 채워 준다
async function downloadForm(failures = []) {
  await run(async () => {
    const [items, admins] = await Promise.all([api.getPriceItems({}), api.listAdmins()]);
    await downloadImportTemplate({ items, admins, failures });
  });
}
// 같은 파일을 고쳐서 다시 고르면 브라우저가 '바뀜'을 알리지 않으므로, 다시 올리기에서 선택을 비우고 확인할 때는 지금 고른 파일을 읽는다
function again() {
  file.value = null;
  if (fin.value) fin.value.value = '';
  msg.value = '';
  step.value = 1;
}
async function check() {
  if (fin.value && fin.value.files[0]) file.value = fin.value.files[0];
  if (!file.value) {
    msg.value = '엑셀 파일을 선택해 주세요.';
    return;
  }
  try {
    pv.value = await api.previewImport({ items: await readImportFile(file.value) });
    msg.value = '';
    step.value = 2;
  } catch (e) {
    msg.value = e && e.code ? errMsg(e) : '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.';
    if (!(e && e.code)) console.error(e);
  }
}
const askBeforeClose = e => e.preventDefault();
async function register() {
  if (running.value) return;
  Object.assign(progress, newProgress(ready.value.length));
  running.value = true;
  step.value = 3;
  window.addEventListener('beforeunload', askBeforeClose);
  try {
    await registerInBatches(ready.value, progress, {
      send: items => api.commitImport({ items }),
      finish: () => api.finishImport({})
    });
  } finally {
    window.removeEventListener('beforeunload', askBeforeClose);
    running.value = false;
  }
}
onBeforeUnmount(() => window.removeEventListener('beforeunload', askBeforeClose));
</script>
<style scoped>
.xguide {
  margin: 4px 0 12px;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
}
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
