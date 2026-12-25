<template>
  <h1>구매요청 관리</h1>
  <p class="muted req-guide" id="req-guide">
    상태: PDF 받음 = 날인본 대기 → 날인본 올림 = 접수완료 → 올린 뒤 취소 = 취소 · 기간은 업로드일 기준(대기 건은 늘
    보임) · 담당자를 바꾸면 그 물질의 담당자가 바뀜
  </p>
  <div id="g">
    <AgList
      ref="grid"
      :cols="cols"
      :rows="list"
      pager
      :filter="flt"
      :query="query"
      row-key="app_id"
      date-key="upload_dt"
      date-keep-empty
    >
      <template #tools
        ><input class="field" id="f-cas" v-model="cas" placeholder="CAS 번호" style="max-width: 120px" /><select
          class="field"
          id="f-st"
          v-model="st"
        >
          <option value="">상태 전체</option>
          <option value="RECEIVED">접수완료</option>
          <option value="UPLOAD_WAIT">날인본 대기</option>
          <option value="CANCELED">취소</option></select
        ><label class="check" style="align-items: center"
          ><input type="checkbox" class="mine" v-model="mine" /> 내 담당만</label
        ></template
      >
      <template #tools-end
        ><button
          class="btn sm primary"
          id="xls"
          type="button"
          title="업로드일 기간을 정해 정산 보고서 엑셀을 내려받습니다"
          @click="openXls"
        >
          정산 보고서
        </button></template
      >
      <template #c0="{ row }">{{ row.upload_dt ? ymd(row.upload_dt) : '-' }}</template><template #c3="{ row }"
        ><span class="nm1" :title="row.product_nm">{{ row.product_nm }}</span></template
      >
      <template #c5="{ row }">{{ num(row.amount_krw) }}원</template>
      <template #c6="{ row }"
        ><span class="tag" :class="REQ_ST[row.status_cd].cls">{{ REQ_ST[row.status_cd].t }}</span></template
      >
      <template #c7="{ row }"
        ><select
          class="field owner-sel"
          :value="row.owner_admin_id || ''"
          :disabled="!lead"
          :title="lead ? '' : '본부장/팀장만 바꿀 수 있습니다'"
          aria-label="실무 담당자"
          style="min-width: 110px; padding: 6px 8px"
          @change="askChange(row, $event.target)"
        >
          <option v-if="!row.owner_admin_id" value="">지정 안 됨</option>
          <option v-for="a in admins" :key="a.admin_id" :value="a.admin_id">{{ a.admin_nm }}</option>
        </select></template
      >
      <template #c8="{ row }"
        ><router-link :to="'/admin/requests/' + row.app_id">{{ row.doc_no }}</router-link></template
      >
    </AgList>
    <p v-if="!lead" class="muted" style="font-size: 13px; margin: 6px 0 0">
      실무 담당자 변경은 본부장·팀장 권한이 필요한 기능입니다.
    </p>
  </div>
  <Modal v-if="xls" title="정산 보고서" @close="xls = false"
    ><div class="xl">
      <p class="xl-lead">날인본이 접수된 구매요청을 보고서 형식 엑셀로 내려받습니다.</p>
      <div class="xl-box" role="radiogroup" aria-label="업로드일 기간">
        <label class="xl-opt"
          ><input type="radio" name="xm" value="screen" v-model="xm" /><span>화면 조회 기간</span
          ><b id="xls-screen">{{ screenPeriod.from }} ~ {{ screenPeriod.to }}</b></label
        >
        <label class="xl-opt"
          ><input type="radio" name="xm" value="custom" v-model="xm" /><span>기간 직접 입력</span></label
        >
        <div class="inline xl-dates" :class="{ off: xm !== 'custom' }">
          <input
            class="field"
            type="date"
            id="xls-d1"
            v-model="x1"
            :disabled="xm !== 'custom'"
            aria-label="시작일"
          /><span>~</span
          ><input class="field" type="date" id="xls-d2" v-model="x2" :disabled="xm !== 'custom'" aria-label="종료일" />
        </div>
        <label class="check xl-cancel"><input type="checkbox" v-model="xc" /> 취소 건 포함</label>
      </div>
      <p class="muted xl-note" id="xls-note">
        기간은 업로드일 기준, 조회 기간은 최대 1년 · 금액·환율은 기준 견적서 값(부가세·정부수입인지 제외) · 날인본 대기
        건 제외
      </p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="xls = false">닫기</button
      ><button class="btn primary" id="xls-go" @click="download">내려받기</button></template
    ></Modal
  >
  <OwnerConfirm v-if="ownerChange" :change="ownerChange" @close="ownerChange = null" @done="ownerChanged" />
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import OwnerConfirm from '@/components/OwnerConfirm.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { useAdmin, REQ_ST } from '@/composables/admin';
import { downloadSettlement } from '@/composables/report';
import { num, ymd, localYmd } from '@/domain/format';
import { settlementPeriod } from '@/domain/settlementPeriod';
const { me, lead } = useAdmin();
// 칸 순서 (12-21): 업로드일, 구매업체, CAS, 물질명, 등록 구분·톤수·용도, 금액, 상태, 실무 담당자, 문서번호
const cols = [
  { key: 'upload_dt', label: '업로드일' },
  { key: 'company', label: '구매업체' },
  { key: 'cas_no', label: 'CAS' },
  { key: 'product_nm', label: '물질명' },
  {
    label: '등록 구분·톤수·용도',
    srv: 'order',
    nm: true,
    v: r => r.reg_full + ' ' + r.band + ' · 용도 ' + r.use_cnt + '(소비자 ' + r.cu_txt + ')'
  },
  { key: 'amount_krw', label: '금액', cls: 'right' },
  { key: 'status_cd', label: '상태', v: r => (REQ_ST[r.status_cd] || {}).t },
  { key: 'owner_nm', label: '실무 담당자' },
  { key: 'doc_no', label: '문서번호' }
];
const list = ref([]),
  admins = ref([]),
  cas = ref(''),
  st = ref(''),
  mine = ref(false),
  xls = ref(false),
  x1 = ref(''),
  x2 = ref(''),
  xc = ref(false),
  xm = ref('screen'),
  ownerChange = ref(null),
  grid = ref(null);
// 정산 보고서 기간 (12-21): 화면 조회 기간(기본) 또는 직접 입력
const scr = computed(() => (grid.value && grid.value.range) || { from: '', to: '' });
const periodOf = range => settlementPeriod(range.from, range.to, localYmd(new Date())); // 비워 둔 날짜는 최근 1년으로 채움
const screenPeriod = computed(() => periodOf(scr.value));
function openXls() {
  xm.value = 'screen';
  x1.value = screenPeriod.value.from;
  x2.value = screenPeriod.value.to;
  xls.value = true;
}
const flt = r =>
  (!cas.value || r.cas_no.includes(cas.value.trim())) &&
  (!st.value || r.status_cd === st.value) &&
  (!mine.value || r.owner_admin_id === me.value.id);
const query = computed(() => ({ status: st.value, mine: mine.value, has: { cas_no: cas.value } })); // 서버 목록일 때 같은 조건
async function load() {
  list.value = await api.listRequests();
  admins.value = await api.listAdmins();
}
// 담당자는 물질마다 정하므로 확인 창에서 함께 바뀌는 것을 보여 주고 바꾼다 (FR-36). 취소하면 선택 상자는 원래 담당자
async function askChange(row, select) {
  const admin = admins.value.find(a => a.admin_id === +select.value);
  select.value = row.owner_admin_id || '';
  if (!admin) return;
  const info = await run(() => api.getRequestOwner({ app_id: row.app_id }));
  ownerChange.value = { ...info, app_id: row.app_id, admin_id: admin.admin_id, new_nm: admin.admin_nm };
}
async function ownerChanged() {
  ownerChange.value = null;
  await load();
}
async function download() {
  const r = xm.value === 'screen' ? screenPeriod.value : periodOf({ from: x1.value, to: x2.value });
  if (r.error) {
    toast(r.error);
    return;
  }
  const d = await run(() => api.settlementRows({ from: r.from, to: r.to, include_cancel: xc.value }));
  if (!d.apps.length) {
    toast('조건에 맞는 접수 건이 없습니다. 기간을 바꿔 주세요.');
    return;
  }
  await downloadSettlement(d);
  xls.value = false;
}
onMounted(load);
</script>
<style scoped>
#g :deep(.gq) {
  max-width: 170px;
}
#xls {
  flex-shrink: 0;
}
.req-guide {
  margin: -8px 0 12px;
  font-size: 13.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
