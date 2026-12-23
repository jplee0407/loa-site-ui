<template>
  <h1>엑셀 일괄 등록</h1>
  <ol class="stepper">
    <li
      v-for="(t, i) in ['양식 내려받기', '파일 올리기', '확인', '완료']"
      :key="i"
      :class="i < step ? 'done' : i === step ? 'on' : ''"
    >
      {{ t }}
    </li>
  </ol>
  <section v-show="step === 0" class="step panel">
    <h2>1. 양식 내려받기</h2>
    <p class="muted">
      상품 등록 엑셀 양식을 내려받아 작성해 주세요. 양식 맨 위의 <b>작성 가이드</b>를 따르면 되며, 가이드·머리글·예시
      줄은 고칠 수 없게 잠겨 있습니다.
    </p>
    <ul class="muted xguide">
      <li>
        상품 등록 화면의 ① 상품(CAS No.·물질명·영문명·KE 번호·최대 톤수·판매·화산협·실무 담당자), ② 항목별 가격·통화, ③
        견적 담당자·견적서 비고(후발등록)를 넣을 수 있습니다.
      </li>
      <li>발암물질·간소화 등록 여부와 변경등록 비고는 [상품 수정] 화면에서 고릅니다.</li>
      <li>④ 참조권 구매신청서 문구는 공통 문구를 따르며, 상품별로 바꿀 때는 [상품 수정] 화면에서 고칩니다.</li>
    </ul>
    <div class="btns">
      <button class="btn" type="button" id="xtpl" @click="tpl">양식 다운로드</button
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
    <h2>
      3. 확인
      <small class="muted"
        >갱신 {{ pv.filter(x => x.kind === '갱신').length }}건 · 신규
        {{ pv.filter(x => x.kind === '신규').length }}건<template v-if="nBad">
          · <b class="err">오류 {{ nBad }}건</b></template
        ></small
      >
    </h2>
    <div class="note">
      이미 있는 CAS는 새 내용으로 갱신하고 기존 가격은 이력으로 남깁니다. 없는 CAS는 신규로 등록합니다. 엑셀에 없는 기존
      물질은 그대로 둡니다.
    </div>
    <div id="xres">
      <AgList :cols="cols" :rows="pv" no-find
        ><template #c0="{ row }"
          ><span class="tag" :class="row.kind === '신규' ? 'ok' : row.kind === '오류' ? 'no' : 'blue'">{{
            row.kind
          }}</span></template
        ><template #c3="{ row }"
          ><b v-if="row.err" class="err">{{ row.err }}</b
          ><template v-else
            >{{ BANDS[row.max_band] }} · {{ row.sale_yn === 'Y' ? '판매' : '비판매' }} ·
            {{ row.kcia_yn === 'Y' ? '화산협' : '비화산협' }} · 담당 {{ row.owner_login || '-'
            }}<template v-if="row.quote_login"> · 견적 {{ row.quote_login }}</template></template
          ></template
        ></AgList
      >
    </div>
    <div class="btns" style="margin-top: 12px">
      <button class="btn ghost" type="button" @click="again">다시 올리기</button
      ><button class="btn primary" type="button" id="xcommit" :disabled="busy || nBad > 0" @click="commit">
        계속 등록
      </button>
    </div>
  </section>
  <section v-show="step === 3" class="step panel">
    <div class="center-msg">
      <div class="big">✅</div>
      <p>
        {{ res.count }}건을 반영했습니다(갱신 {{ res.updated }}, 신규 {{ res.created }}). 등록자와 일시가
        기록되었습니다.
      </p>
      <router-link class="btn primary" to="/admin/products">상품 목록</router-link>
    </div>
  </section>
</template>
<script setup>
import { ref, computed } from 'vue';
import AgList from '@/components/AgList.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { readXlsx } from '@/composables/xlsx';
import { downloadImportTemplate, IMPORT_BASE } from '@/composables/report';
import { BANDS } from '@/domain/format';
const cols = [
  { key: 'kind', label: '처리' },
  { key: 'name_ko', label: '물질명', nm: true },
  { key: 'cas_no', label: 'CAS No.' },
  { label: '내용', cls: 'wrap', nosort: true }
];
const nBad = computed(() => pv.value.filter(x => x.kind === '오류').length);
const step = ref(0),
  file = ref(null),
  msg = ref(''),
  pv = ref([]),
  busy = ref(false),
  res = ref({});
// 양식 (2026-12-21): 작성 가이드·머리글·예시 줄은 잠금, 입력 칸만 열림 (composables/report.js)
async function tpl() {
  await run(async () => {
    const [items, admins] = await Promise.all([api.getPriceItems({}), api.listAdmins()]);
    await downloadImportTemplate({ items, admins });
  });
}
// 읽기: A열이 'CAS No.'인 줄을 머리글로 찾고 칸은 이름으로 찾는다(예전 양식도 읽힘). '예)'로 시작하는 줄(예시)은 건너뜀
const clean = v => String(v == null ? '' : v).trim();
// 같은 파일을 고쳐서 다시 고르면 브라우저가 '바뀜'을 알리지 않으므로, 다시 올리기에서 선택을 비우고 확인할 때는 지금 고른 파일을 읽는다
const fin = ref(null);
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
    const all = await readXlsx(file.value);
    const hi = all.findIndex(r => /^CAS No\./.test(clean(r[0])));
    if (hi < 0) {
      msg.value = "머리글('CAS No.')을 찾을 수 없습니다. [양식 다운로드]로 받은 양식에 입력해 주세요.";
      return;
    }
    const H = all[hi].map(h => clean(h).replace(/\s*\*$/, '')),
      col = l => H.indexOf(l),
      at = (r, l) => (col(l) < 0 ? '' : clean(r[col(l)]));
    const rows = all.slice(hi + 1).filter(r => clean(r[0]) && !clean(r[0]).startsWith('예)'));
    if (!rows.length) {
      msg.value = '등록할 상품이 없습니다. 양식의 머리글 아래 칸에 상품 정보를 입력했는지 확인해 주세요.';
      return;
    }
    const ITEMS = H.filter(h => / 금액$/.test(h)).map(h => h.replace(/ 금액$/, ''));
    const items = rows.map(r => {
      const pr = {};
      // 양식에 있는 가격 칸만 읽음: 예전 양식처럼 칸이 없는 항목은 지금 가격을 그대로 둠
      ITEMS.forEach(k => {
        const a = at(r, k + ' 금액').replace(/,/g, '');
        pr[k] = [a === '' ? null : a, (at(r, k + ' 통화') || 'KRW').toUpperCase()];
      });
      return {
        cas_no: at(r, IMPORT_BASE[0]),
        name_ko: at(r, '물질명'),
        name_en: at(r, '영문명'),
        ke_no: at(r, 'KE 번호'),
        max_band: at(r, '최대 톤수(0~3)'),
        sale_yn: at(r, '판매(Y/N)').toUpperCase(),
        kcia_yn: at(r, '화산협(Y/N)').toUpperCase(),
        owner_login: at(r, '실무 담당자 아이디'),
        quote_login: at(r, '견적 담당자 아이디'),
        quote_note: at(r, '견적서 비고'),
        prices: pr
      };
    });
    pv.value = await api.previewImport({ items });
    msg.value = '';
    step.value = 2;
  } catch (e) {
    msg.value = e && e.code ? e.message : '파일을 읽을 수 없습니다. 내려받은 상품 등록 양식(.xlsx)인지 확인해 주세요.';
    if (!(e && e.code)) console.error(e);
  }
}
async function commit() {
  busy.value = true;
  try {
    res.value = await run(() => api.commitImport({ items: pv.value }));
    step.value = 3;
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.xguide {
  margin: 4px 0 12px;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
}
</style>
