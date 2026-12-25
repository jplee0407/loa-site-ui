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
      :extra="{ label: '주의', count: doubtful.length, note: '신규·갱신 중' }"
      :failed="wrong.length"
      failed-label="오류"
    />
    <template v-if="wrong.length">
      <h3 class="xhead err">
        오류 {{ n(wrong.length) }}건 <small>등록되지 않습니다. 엑셀에서 고친 뒤 다시 올려 주세요.</small>
      </h3>
      <AgList id="xres" :cols="failCols('오류 내용')" :rows="wrong" :pager="wrong.length > PAGE" no-find />
    </template>
    <template v-if="doubtful.length">
      <h3 class="xhead xwarn">
        주의 {{ n(doubtful.length) }}건
        <small>그대로 등록할 상품만 체크해 주세요. 체크하지 않은 상품은 빼고 등록합니다.</small>
      </h3>
      <AgList id="xwarn" :cols="WARN_COLS" :rows="doubtful" :pager="doubtful.length > PAGE" no-find>
        <template #tools
          ><label class="xall"
            ><input type="checkbox" id="xall" :checked="picked.size === doubtful.length" @change="pickAll" />
            {{ n(doubtful.length) }}건 모두 체크</label
          ></template
        >
        <template #c0="{ row }"
          ><input
            type="checkbox"
            :checked="picked.has(row.row_no)"
            :aria-label="row.name_ko + ' 등록'"
            @change="pick(row.row_no)"
        /></template>
        <template #c3="{ row }"
          ><span v-for="(w, i) in shortWarns(row)" :key="i" class="xline xwarn">{{ w.reason }}</span></template
        >
        <template #c4="{ row }"
          ><span v-for="(w, i) in shortWarns(row)" :key="i" class="xline">{{ w.change }}</span></template
        >
      </AgList>
    </template>
    <p class="muted" style="margin: 10px 0 0">엑셀에 없는 상품은 바뀌지 않습니다.</p>
    <div class="btns" style="margin-top: 12px">
      <button class="btn ghost" type="button" @click="again">다시 올리기</button
      ><button v-if="leftOut.length" class="btn" type="button" id="xfixxls" @click="downloadForm(leftOut)">
        오류·주의 상품 엑셀 내려받기</button
      ><button class="btn primary" type="button" id="xcommit" :disabled="!ready.length" @click="register">
        {{ n(ready.length) }}건 등록
      </button>
    </div>
    <p v-if="leftOut.length" class="muted" id="xleft" style="margin: 8px 0 0">{{ leftOutText }} 빼고 등록합니다.</p>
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
      <small class="muted"
        >{{ n(progress.created + progress.updated) }}건 성공 · {{ n(failed.length) }}건 실패{{
          excluded.length ? ` · ${n(excluded.length)}건 제외` : ''
        }}</small
      >
    </h2>
    <ImportCounts
      :total="pv.length"
      :created="progress.created"
      :updated="progress.updated"
      :extra="excluded.length ? { label: '제외', count: excluded.length } : null"
      :failed="failed.length"
    />
    <template v-if="notSaved.length">
      <p style="margin: 0 0 6px">
        <b>등록되지 않은 상품</b>
        <span class="muted"> 엑셀로 내려받아 고친 뒤 다시 올려 주세요.</span>
      </p>
      <AgList id="xfail" :cols="failCols('이유')" :rows="notSaved" :pager="notSaved.length > PAGE" no-find />
    </template>
    <div class="btns" style="margin-top: 12px">
      <template v-if="notSaved.length"
        ><button class="btn" type="button" id="xfailxls" @click="downloadForm(notSaved)">
          등록되지 않은 상품 엑셀 내려받기</button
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
const PAGE = 20; // 이보다 많으면 쪽을 나눠 보여 준다
const MAX_LINES = 5; // 한 상품에 보여 주는 주의 수. 나머지는 '외 N건'으로 줄이고 내려받은 엑셀에 모두 적는다
const WARN_COLS = [
  { label: '등록', nosort: true, v: () => '' },
  { key: 'cas_no', label: 'CAS No.' },
  { key: 'name_ko', label: '물질명', nm: true },
  { label: '주의 사유', v: x => x.warns.map(w => w.reason).join(', ') },
  { label: '기존 → 엑셀', v: x => x.warns.map(w => w.change).join(', '), cls: 'wrap' }
];
const warnText = x => x.warns.map(w => `${w.reason} – ${w.change}`).join(' / ');
// 오류가 있으면 등록하지 않는다. 한 번에 고칠 수 있게 주의도 함께 적는다
const errorText = x =>
  x.err + (x.cas_no ? '' : ` (엑셀 ${x.row_no}번째 줄)`) + (x.warns.length ? ` · 함께 볼 주의: ${warnText(x)}` : '');
const shortWarns = x =>
  x.warns.length <= MAX_LINES
    ? x.warns
    : [...x.warns.slice(0, MAX_LINES), { reason: `외 ${x.warns.length - MAX_LINES}건`, change: '…' }];
const byRow = (a, b) => a.row_no - b.row_no;
const n = v => v.toLocaleString('ko-KR');
const step = ref(0),
  file = ref(null),
  fin = ref(null),
  msg = ref(''),
  pv = ref([]), // 확인 결과: 줄마다 kind(신규·갱신·오류), err
  running = ref(false),
  progress = reactive(newProgress());
const picked = reactive(new Set()); // 등록하기로 체크한 주의 상품(엑셀 줄 번호)
const wrong = computed(() => pv.value.filter(x => x.kind === '오류')),
  doubtful = computed(() => pv.value.filter(x => x.kind !== '오류' && x.warns.length)),
  excluded = computed(() =>
    doubtful.value.filter(x => !picked.has(x.row_no)).map(x => ({ ...x, err: '주의(등록에서 뺌): ' + warnText(x) }))
  ),
  leftOut = computed(() => [...wrong.value, ...excluded.value].sort(byRow)),
  leftOutText = computed(() =>
    [
      wrong.value.length && `오류 ${n(wrong.value.length)}건`,
      excluded.value.length && `체크하지 않은 주의 ${n(excluded.value.length)}건`
    ]
      .filter(Boolean)
      .join('과 ')
      .concat(excluded.value.length || wrong.value.length ? '은' : '')
  ),
  ready = computed(() => pv.value.filter(x => x.kind !== '오류' && (!x.warns.length || picked.has(x.row_no)))),
  failed = computed(() => [...wrong.value, ...progress.failures.map(f => ({ ...f.item, err: f.err }))]),
  notSaved = computed(() => [...failed.value, ...excluded.value].sort(byRow)),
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
    const rows = await api.previewImport({ items: await readImportFile(file.value) });
    pv.value = rows.map(x => (x.kind === '오류' ? { ...x, err: errorText(x) } : x));
    picked.clear();
    msg.value = '';
    step.value = 2;
  } catch (e) {
    msg.value = e && e.code ? errMsg(e) : '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.';
    if (!(e && e.code)) console.error(e);
  }
}
const pick = no => (picked.has(no) ? picked.delete(no) : picked.add(no));
function pickAll(e) {
  picked.clear();
  if (e.target.checked) doubtful.value.forEach(x => picked.add(x.row_no));
}
const askBeforeClose = e => e.preventDefault();
async function register() {
  if (running.value) return;
  Object.assign(progress, newProgress(ready.value.length));
  running.value = true;
  step.value = 3;
  window.addEventListener('beforeunload', askBeforeClose);
  try {
    await registerInBatches(ready.value, progress, items => api.commitImport({ items }));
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
.xhead {
  margin: 16px 0 6px;
  font-size: 15px;
}
.xhead small {
  margin-left: 6px;
  color: #64748b;
  font-weight: 400;
}
.xwarn {
  color: #b45309;
}
.xall {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.xline {
  display: block;
  line-height: 1.6;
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
