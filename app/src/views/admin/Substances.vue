<!-- 기존화학물질 목록 (SCR-A-19, FR-90): 상품의 CAS·KE 번호를 견주는 기준 목록. 모든 관리자가 바꾸고 이력을 남긴다 -->
<template>
  <h1>기존화학물질 등록</h1>
  <p class="muted lead">
    상품을 등록할 때 CAS·KE 번호가 맞는지 비교하는 기준 목록입니다. 이미 등록된 상품의 값을 자동으로 바꾸지 않습니다.
  </p>
  <div class="two">
    <section class="panel" id="sub-now">
      <h2>지금 쓰는 목록</h2>
      <template v-if="current">
        <p class="count">
          <b>{{ num(current.total_cnt) }}</b>종 <span class="tag ok">사용 중</span>
        </p>
        <p class="muted small">{{ current.file_nm }} · {{ ymdhm(current.reg_dt) }} · {{ current.admin_nm }}</p>
        <form class="find" role="search" @submit.prevent="search">
          <input
            class="field"
            id="sub-q"
            v-model="q"
            placeholder="CAS · KE 번호 · 물질명으로 찾기"
            aria-label="CAS, KE 번호, 물질명으로 찾기"
          />
          <button class="btn" id="sub-find">찾기</button>
        </form>
        <table class="grid mini" id="sub-found">
          <thead>
            <tr>
              <th>CAS No.</th>
              <th>KE 번호</th>
              <th>영문 물질명</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in found.rows" :key="r.ke_no">
              <td class="nowrap">{{ r.cas_no || '-' }}</td>
              <td class="nowrap">{{ r.ke_no }}</td>
              <td class="name">
                <span class="nm1" style="--nmw: 44vw" :title="r.name_en">{{ r.name_en }}</span>
              </td>
            </tr>
            <tr v-if="!found.rows.length">
              <td colspan="3" class="muted">찾는 물질이 없습니다.</td>
            </tr>
          </tbody>
        </table>
        <p v-if="found.total > found.rows.length" class="muted small">
          {{ num(found.total) }}종 가운데 앞의 {{ found.rows.length }}종입니다. 찾는 말을 더 자세히 적어 주세요.
        </p>
      </template>
      <p v-else-if="ready" class="note" id="sub-none">
        아직 올린 목록이 없습니다. 목록을 올리기 전에는 상품의 CAS·KE 번호를 비교하지 않습니다.
      </p>
    </section>
    <section class="panel" id="sub-new">
      <h2 class="head">
        새 목록으로 바꾸기
        <button class="btn sm" id="sub-form" type="button" @click="run(downloadSubstanceForm)">
          ⬇ 업로드 양식 다운로드
        </button>
      </h2>
      <p class="muted small">
        양식의 칸: CAS 번호 · KE 번호 · 영문 물질명. 받은 원본 목록(연번 · KE 번호 · 화학물질명 · CAS NO)도 그대로 올릴
        수 있습니다. 올린 파일의 내용이 전체 목록이 됩니다.
      </p>
      <input :key="fileKey" type="file" v-file id="sub-file" accept=".xlsx" @change="check" />
      <p v-if="busy" class="muted" id="sub-busy" role="status">{{ busy }}</p>
      <p v-if="error" class="note err" id="sub-error" role="alert">{{ error }}</p>
      <template v-if="preview">
        <div class="sub" id="sub-preview">
          <b>바꾸기 전 확인</b> <small class="muted">{{ fileName }}</small>
          <ul>
            <li>
              전체 {{ num(preview.total) }}종 (추가 {{ num(preview.added) }} · 삭제 {{ num(preview.removed) }} · 내용
              바뀜 {{ num(preview.changed) }})
            </li>
            <li v-if="losesHalf" class="bad" id="sub-loses">
              <b>지금 목록의 절반 넘게 없어집니다.</b> 전체 목록 파일이 맞는지 확인해 주세요.
            </li>
            <li v-if="preview.no_cas">CAS 번호가 없는 물질 {{ num(preview.no_cas) }}종: KE 번호로만 비교</li>
            <li v-if="preview.odd_cas">
              CAS 번호의 확인 숫자가 맞지 않는 물질 {{ num(preview.odd_cas) }}종: 그대로 저장
            </li>
            <li v-for="p in preview.problems" :key="p" class="bad">{{ p }}</li>
            <li v-if="preview.problem_cnt > preview.problems.length" class="bad">
              이 밖에 {{ num(preview.problem_cnt - preview.problems.length) }}건
            </li>
            <li v-if="preview.products.length" class="bad">
              <b>등록된 상품 중 새 목록과 다른 것 {{ num(preview.products.length) }}개</b>&nbsp;
              <button type="button" class="link" id="sub-products" @click="open = !open">
                {{ open ? '접기' : '보기' }}
              </button>
              <ul v-if="open">
                <li v-for="p in preview.products" :key="p.product_id">
                  <router-link class="nm1" :to="'/admin/products/' + p.product_id" :title="p.name_ko">{{
                    p.name_ko
                  }}</router-link>
                  ({{ p.cas_no }}, {{ p.ke_no }}) {{ p.text }}
                </li>
              </ul>
            </li>
          </ul>
        </div>
        <p v-if="preview.problem_cnt" class="muted small">빨간 줄을 엑셀에서 고친 뒤 다시 올려 주세요.</p>
        <div class="btns end">
          <button class="btn" type="button" id="sub-cancel" @click="clear">취소</button
          ><button
            class="btn primary"
            type="button"
            id="sub-save"
            :disabled="!!preview.problem_cnt || !!busy"
            @click="replace"
          >
            이 목록으로 바꾸기
          </button>
        </div>
      </template>
    </section>
  </div>
  <section class="panel" id="sub-history">
    <h2>바꾼 이력</h2>
    <table class="grid">
      <thead>
        <tr>
          <th>바꾼 일시</th>
          <th>파일</th>
          <th>물질 수</th>
          <th>바뀐 내용</th>
          <th>바꾼 사람</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(c, i) in changes" :key="i">
          <td class="nowrap">{{ ymdhm(c.reg_dt) }}</td>
          <td>{{ c.file_nm }}</td>
          <td>{{ num(c.total_cnt) }}</td>
          <td>{{ changeText(c) }}</td>
          <td>{{ c.admin_nm }}</td>
        </tr>
        <tr v-if="!changes.length">
          <td colspan="5" class="muted">바꾼 이력이 없습니다.</td>
        </tr>
      </tbody>
    </table>
  </section>
  <section class="panel">
    <h2>상품 등록에서 이렇게 씁니다</h2>
    <table class="grid">
      <thead>
        <tr>
          <th>비교 결과</th>
          <th>엑셀 일괄 등록</th>
          <th>개별 상품 등록</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>CAS와 KE 번호가 목록과 다름</td>
          <td><span class="tag no">오류</span> 등록 안 됨</td>
          <td><span class="tag no">오류</span> 저장 안 됨</td>
        </tr>
        <tr>
          <td>목록에 없는 CAS</td>
          <td><span class="tag wait">주의</span> 확인하면 등록 가능</td>
          <td><span class="tag wait">주의</span> 저장 가능</td>
        </tr>
        <tr>
          <td>영문명이 목록과 다름</td>
          <td><span class="tag wait">주의</span> 확인하면 등록 가능</td>
          <td><span class="tag wait">주의</span> 저장 가능</td>
        </tr>
        <tr>
          <td>KE 번호가 빈칸</td>
          <td><span class="tag wait">주의</span> 채우지 않음</td>
          <td>CAS 번호를 넣으면 KE 번호와 영문명을 채움</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '@/api';
import { ymdhm } from '@/domain/format';
import { errMsg, run, toast } from '@/composables/ui';
import { downloadSubstanceForm, readSubstanceFile } from '@/composables/substanceFile';

const num = v => Number(v).toLocaleString('ko-KR');
const ready = ref(false),
  changes = ref([]),
  found = ref({ rows: [], total: 0 }),
  q = ref('');
const current = computed(() => changes.value[0]);
const changeText = c =>
  c.total_cnt === c.added_cnt && !c.removed_cnt
    ? '처음 등록'
    : `추가 ${num(c.added_cnt)} · 삭제 ${num(c.removed_cnt)} · 내용 바뀜 ${num(c.changed_cnt)}`;

async function load() {
  changes.value = (await api.listSubstanceChanges({ size: 100 })).rows;
  await search();
  ready.value = true;
}
async function search() {
  found.value = await run(() => api.searchSubstances({ q: q.value.trim(), size: 50 }));
}

// 새 목록: 파일을 고르면 바로 읽어 견주고, [이 목록으로 바꾸기]를 눌러야 저장한다
let rows = [];
const preview = ref(null),
  fileName = ref(''),
  fileKey = ref(0),
  busy = ref(''),
  error = ref(''),
  open = ref(false);
const losesHalf = computed(() => preview.value.removed * 2 > (current.value?.total_cnt || Infinity));

async function check(event) {
  const file = event.target.files[0];
  preview.value = null;
  error.value = '';
  open.value = false;
  if (!file) return;
  busy.value = '목록을 읽고 비교하고 있습니다.';
  fileName.value = file.name;
  try {
    rows = await readSubstanceFile(file);
    preview.value = await api.previewSubstances({ rows });
  } catch (e) {
    error.value = errMsg(e);
  }
  busy.value = '';
}
async function replace() {
  busy.value = '목록을 바꾸고 있습니다.';
  try {
    await run(() => api.replaceSubstances({ file_nm: fileName.value, rows }));
    toast('기존화학물질 목록을 바꿨습니다.');
    clear();
    q.value = '';
    await load();
  } finally {
    busy.value = '';
  }
}
function clear() {
  preview.value = null;
  error.value = '';
  rows = [];
  fileKey.value++; // 같은 파일을 다시 고를 수 있게 칸을 새로 만든다
}
onMounted(load);
</script>
<style scoped>
.lead {
  margin: -6px 0 12px;
  font-size: 13.5px;
}
.small {
  font-size: 13px;
}
.count {
  margin: 0;
}
.count b {
  font-size: 26px;
}
.find {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}
.find input {
  flex: 1;
}
.nowrap {
  white-space: nowrap;
}
.name {
  overflow-wrap: anywhere;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.sub {
  background: #f8fafc;
  padding: 10px 14px;
  margin: 10px 0;
  font-size: 13.5px;
}
.sub ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
.bad {
  color: #be123c;
}
</style>
