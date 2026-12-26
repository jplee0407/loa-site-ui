<template>
  <div class="page-head ph-row">
    <h1>상품 목록</h1>
    <div class="ph-btns">
      <button
        class="btn btn-xl"
        id="p-xls"
        type="button"
        title="상품 목록과 항목별 가격을 보고서 형식 엑셀로 내려받습니다"
        @click="openXl"
      >
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg
        >엑셀 다운로드</button
      ><router-link class="btn primary" to="/admin/product-new">+ 상품 등록</router-link>
    </div>
  </div>
  <div id="g">
    <AgList
      ref="grid"
      :cols="cols"
      :rows="list"
      pager
      :filter="flt"
      :query="query"
      row-key="product_id"
      :freeze="2"
      :date-key="[
        { key: 'upd_dt', label: '최종 수정일' },
        { key: 'reg_dt', label: '최초 등록일' }
      ]"
    >
      <template #tools
        ><select class="field" id="f-k" v-model="k">
          <option value="">판매 구분 전체</option>
          <option value="Y">판매</option>
          <option value="N">비판매</option></select
        ><select class="field" id="f-c" v-model="c">
          <option value="">화산협 구분 전체</option>
          <option value="Y">화산협</option>
          <option value="N">비화산협</option></select
        ><select class="field" id="f-s" v-model="s">
          <option value="">상태 전체</option>
          <option value="ON_SALE">판매중</option>
          <option value="STOPPED">판매중지</option></select
        ><select class="field" id="f-t" v-model="team">
          <option value="">담당팀 전체</option>
          <option v-for="t in TEAMS" :key="t">{{ t }}</option></select
        ><select class="field" id="f-a" v-model="a">
          <option value="">신청서 문구 전체</option>
          <option value="c">공통</option>
          <option value="p">개별</option>
        </select></template
      >
      <template #c3="{ row }">{{ row.sale_yn === 'Y' ? '판매' : '비판매' }}</template>
      <template #c4="{ row }"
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
          <option v-for="x in admins" :key="x.admin_id" :value="x.admin_id">{{ x.admin_nm }}</option>
        </select></template
      >
      <template #c6="{ row }">{{ BANDS[row.max_band] }}</template>
      <template #c7="{ row }">{{ ymdhm(row.upd_dt) }}</template>
      <template #c8="{ row }"
        ><button v-if="row.sale_yn === 'Y'" class="btn sm ghost" :data-hist="row.product_id" @click="hist = row">
          이력 보기</button
        ><span v-else class="muted">-</span></template
      >
      <template #c9="{ row }"
        ><span class="tag" :class="row.status_cd === 'ON_SALE' ? 'ok' : 'no'">{{
          row.status_cd === 'ON_SALE' ? '판매중' : '판매중지'
        }}</span></template
      >
      <template #c10="{ row }"
        ><span v-if="row.sale_yn !== 'Y'" class="muted">-</span
        ><template v-else-if="row.app_diff.length"
          ><router-link class="tag warn" :to="'/admin/products/' + row.product_id" title="공통 양식과 다른 칸"
            >개별</router-link
          >
          <small>{{ row.app_diff.join('·') }}</small></template
        ><span v-else class="tag">공통</span></template
      >
      <template #c11="{ row }"
        ><router-link class="btn sm" :to="'/admin/products/' + row.product_id">수정</router-link></template
      ></AgList
    >
  </div>
  <PriceHistModal v-if="hist" :p="hist" @close="hist = null" />
  <OwnerConfirm v-if="ownerChange" :change="ownerChange" @close="ownerChange = null" @done="ownerChanged" />
  <Modal v-if="xl" title="상품 목록 엑셀" @close="xl = false"
    ><div class="xl">
      <p class="xl-lead">상품마다 [별지 2] 항목별 가격과 견적 담당자를 넣은 보고서 형식 엑셀을 내려받습니다.</p>
      <div class="xl-box" role="radiogroup" aria-label="내려받을 범위">
        <label class="xl-opt"
          ><input type="radio" name="pm" value="all" v-model="pm" /><span>전체</span><b>{{ allCount }}개</b></label
        >
        <label class="xl-opt"
          ><input type="radio" name="pm" value="range" v-model="pm" /><span>기간 선택</span
          ><b v-if="pm === 'range'" id="px-cnt">{{ rangeCount }}개</b></label
        >
        <div class="inline xl-dates" :class="{ off: pm !== 'range' }">
          <select class="field" id="px-k" v-model="pk" :disabled="pm !== 'range'" aria-label="기준 날짜">
            <option value="upd_dt">최종 수정일</option>
            <option value="reg_dt">최초 등록일</option></select
          ><input
            class="field"
            type="date"
            id="px-d1"
            v-model="p1"
            :disabled="pm !== 'range'"
            aria-label="시작일"
          /><span>~</span
          ><input class="field" type="date" id="px-d2" v-model="p2" :disabled="pm !== 'range'" aria-label="종료일" />
        </div>
      </div>
      <p class="muted xl-note">가격이 들어 있으므로 사내에서만 사용해 주세요 · 부가세 별도</p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="xl = false">닫기</button
      ><button class="btn primary" id="px-go" @click="excel">내려받기</button></template
    ></Modal
  >
</template>
<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import OwnerConfirm from '@/components/OwnerConfirm.vue';
import PriceHistModal from '@/components/PriceHistModal.vue';
import { api } from '@/api';
import { isPaged, allRows } from '@/api/server/pagedRows';
import { BANDS, ymdhm } from '@/domain/format';
import { TEAMS } from '@/domain/teams';
import { run, toast } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { downloadProductReport } from '@/composables/productReport';
// 칸 순서 (12-25): CAS, 물질명, KE 번호, 판매 구분, 실무 담당자, 담당팀, 최대 톤수, 최종 수정일, 가격 이력, 상태, 신청서 문구, [수정]. 최초 등록일은 화면에 안 보임(기간 조회 기준·엑셀에만)
const cols = [
  { key: 'cas_no', label: 'CAS No.' },
  { key: 'name_ko', label: '물질명', nm: true },
  { key: 'ke_no', label: 'KE 번호' },
  { key: 'sale_yn', label: '판매 구분', v: r => (r.sale_yn === 'Y' ? '판매' : '비판매') },
  { key: 'owner_nm', label: '실무 담당자' },
  { key: 'owner_dept', label: '담당팀', v: r => r.owner_dept || '-' }, // 실무 담당자의 부서 (FR-41)
  { key: 'max_band', label: '최대 톤수', v: r => BANDS[r.max_band] },
  { key: 'upd_dt', label: '최종 수정일' },
  { label: '가격 이력', nosort: true },
  { key: 'status_cd', label: '상태', v: r => (r.status_cd === 'ON_SALE' ? '판매중' : '판매중지') },
  {
    label: '신청서 문구',
    v: r => (r.sale_yn !== 'Y' ? '-' : r.app_diff.length ? '개별 ' + r.app_diff.join('·') : '공통')
  },
  { label: '', nosort: true }
];
const grid = ref(null),
  { me, lead } = useAdmin();
const list = ref([]),
  k = ref(''),
  c = ref(''),
  s = ref(''),
  a = ref(''),
  team = ref(''),
  hist = ref(null),
  admins = ref([]),
  ownerChange = ref(null);
const flt = r =>
  (!k.value || r.sale_yn === k.value) &&
  (!c.value || (r.sale_yn === 'Y' && r.kcia_yn === c.value)) &&
  (!s.value || r.status_cd === s.value) &&
  (!team.value || r.owner_dept === team.value) &&
  (!a.value || (r.sale_yn === 'Y' && (a.value === 'p') === r.app_diff.length > 0));
const query = computed(() => ({
  is: {
    sale_yn: k.value || (c.value || a.value ? 'Y' : ''), // 화산협 구분·신청서 문구는 판매 상품에만 있음
    kcia_yn: c.value,
    status_cd: s.value,
    owner_dept: team.value,
    own_text: { p: 'Y', c: 'N' }[a.value]
  }
})); // 서버 목록일 때 같은 조건
async function load() {
  list.value = await api.listProductsAdmin();
  admins.value = await api.listAdmins();
}
// 확인 창에서 함께 넘어가는 구매요청 수를 보여 주고 바꾼다 (FR-36). 취소하면 선택 상자는 원래 담당자
async function askChange(row, select) {
  const admin = admins.value.find(x => x.admin_id === +select.value);
  select.value = row.owner_admin_id || '';
  if (!admin) return;
  const info = await run(() => api.getProductOwner({ product_id: row.product_id }));
  ownerChange.value = { ...info, product_id: row.product_id, admin_id: admin.admin_id, new_nm: admin.admin_nm };
}
async function ownerChanged() {
  ownerChange.value = null;
  await load();
}
onMounted(load);
// 상품 목록 엑셀 (보고서 형식, FR-79, 12-21): 내려받을 범위를 물음 — 전체(기본) / 기간 선택(최종 수정일·최초 등록일). 화면의 검색·필터와는 따로
const xl = ref(false),
  pm = ref('all'),
  pk = ref('upd_dt'),
  p1 = ref(''),
  p2 = ref('');
const period = computed(() => (pm.value === 'all' ? {} : { by: pk.value, from: p1.value, to: p2.value }));
const inPeriod = ({ by, from, to }) =>
  list.value.filter(r => {
    const v = by ? String(r[by] || '').slice(0, 10) : '-';
    return v && (!from || v >= from) && (!to || v <= to);
  });
const allCount = ref(0),
  rangeCount = ref(0);
const countOf = async cond =>
  isPaged(list.value) ? (await list.value.fetchPage({ ...cond, size: 1 })).total : inPeriod(cond).length;
const rowsOf = cond => (isPaged(list.value) ? allRows(list.value, cond, 'product_id') : inPeriod(cond));
watch([xl, period], async ([open, cond]) => {
  if (!open) return;
  const n = await countOf(cond);
  if (cond !== period.value) return; // 그 사이 기간을 바꿨으면 버림
  (pm.value === 'all' ? allCount : rangeCount).value = n;
});
function openXl() {
  pm.value = 'all';
  p1.value = '';
  p2.value = '';
  xl.value = true;
}
async function excel() {
  if (pm.value === 'range' && !p1.value && !p2.value) {
    toast('기간을 입력해 주세요. 전체를 받으려면 [전체]를 고르세요.');
    return;
  }
  if (p1.value && p2.value && p1.value > p2.value) {
    toast('시작일이 종료일보다 늦습니다. 기간을 확인해 주세요.');
    return;
  }
  const rows = await run(() => rowsOf(period.value));
  if (!rows.length) {
    toast('조건에 맞는 상품이 없습니다. 기간을 바꿔 주세요.');
    return;
  }
  const cond =
    pm.value === 'all'
      ? '전체'
      : (pk.value === 'upd_dt' ? '최종 수정일' : '최초 등록일') +
        ' ' +
        (p1.value || '처음') +
        ' ~ ' +
        (p2.value || '오늘');
  const d = new Date(),
    z = x => ('0' + x).slice(-2),
    when = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
  await run(
    async () =>
      downloadProductReport({
        rows,
        items: await api.getPriceItems({}),
        cond,
        made: ((me.value && me.value.name) || '') + ' · ' + when
      }),
    '상품 목록 엑셀을 내려받았습니다.'
  );
  xl.value = false;
}
</script>
