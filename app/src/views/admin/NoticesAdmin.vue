<template>
  <h1>공지 관리</h1>
  <div class="tabs" role="tablist" id="n-tabs">
    <button
      type="button"
      role="tab"
      :class="{ on: tab === 'list' }"
      :aria-selected="tab === 'list'"
      @click="tab = 'list'"
    >
      공지 목록</button
    ><button
      type="button"
      role="tab"
      id="tab-svc"
      :class="{ on: tab === 'svc' }"
      :aria-selected="tab === 'svc'"
      @click="tab = 'svc'"
    >
      서비스 중지 안내<span
        v-if="svcState && svcState !== 'OFF' && svcState !== 'ENDED'"
        class="tag"
        :class="svcState === 'ACTIVE' ? 'no' : 'warn'"
        style="margin-left: 6px"
        >{{ SV[svcState] }}</span
      >
    </button>
  </div>
  <ServiceNoticeAdmin v-if="tab === 'svc'" @state="svcState = $event" />
  <template v-else
    ><p class="muted" style="margin: -4px 0 14px; font-size: 14px">
      공지는 기간 없이 공지사항 게시판에 계속 남습니다. 팝업으로 띄울 때만 팝업 기간(기본 3일)을 정합니다.
    </p>
    <div id="g">
      <AgList :cols="cols" :rows="list" pager row-key="notice_id" date-key="reg_dt">
        <template #tools><button class="btn sm primary" id="new" @click="open()">공지 등록</button></template>
        <template #c1="{ row }"
          ><span v-if="row.file_ids">📎 {{ String(row.file_ids).split(',').length }}</span
          ><span v-else class="muted">-</span></template
        >
        <template #c2="{ row }"
          ><template v-if="row.popup_yn === 'Y'">{{ row.popup_start_dt }} ~ {{ row.popup_end_dt }}</template
          ><span v-else class="muted">팝업 안 함</span></template
        >
        <template #c3="{ row }"
          ><span class="site-tag" :class="{ adm: row.target_cd === 'ADMIN' }">{{ siteNm(row) }}</span
          ><small class="muted">{{ targetNm(row) }}</small></template
        ><template #c4="{ row }">{{ ymdhm(row.reg_dt) }}</template>
        <template #c6="{ row }"
          ><button class="btn sm" :data-ed="row.notice_id" @click="open(row)">수정</button></template
        ></AgList
      >
    </div></template
  >
  <Modal v-if="f" :title="f.notice_id ? '공지 수정' : '공지 등록'" wide @close="f = null">
    <div class="n-site" role="radiogroup" aria-label="보이는 곳">
      <button
        type="button"
        role="radio"
        id="n-site-buyer"
        :aria-checked="!forAdmin"
        :class="{ on: !forAdmin }"
        @click="pickSite(false)"
      >
        <b>구매자 사이트</b><small>공지사항 게시판과 첫 화면 팝업</small></button
      ><button
        type="button"
        role="radio"
        id="n-site-admin"
        class="adm"
        :aria-checked="forAdmin"
        :class="{ on: forAdmin }"
        @click="pickSite(true)"
      >
        <b>관리자 사이트</b><small>관리자가 로그인하면 팝업</small>
      </button>
    </div>
    <div class="form" style="grid-template-columns: 110px 1fr">
      <template v-if="forAdmin"
        ><label>구분</label>
        <div class="inline" role="radiogroup">
          <label class="check"><input type="radio" name="n-kind" value="PATCH" v-model="f.kind_cd" /> 패치 안내</label
          ><label class="check"
            ><input type="radio" name="n-kind" value="GENERAL" v-model="f.kind_cd" /> 일반 공지</label
          >
        </div></template
      >
      <label class="req">제목</label><input id="n-title" v-model="f.title" /><label class="req">내용</label
      ><textarea id="n-content" rows="9" style="height: auto" v-model="f.content"></textarea>
      <template v-if="!forAdmin"
        ><label>공개 대상</label
        ><select id="n-target" v-model="f.target_cd">
          <option value="ALL">전체</option>
          <option value="MEMBER">회원</option>
        </select></template
      >
      <label>첨부파일</label>
      <div>
        <input type="file" v-file multiple id="nfiles" @change="addFiles" />
        <ul class="att" id="nlist" v-if="files.length || newFiles.length">
          <li v-for="x in files" :key="x.file_id">
            📎 {{ x.file_nm }}
            <button class="link" type="button" @click="files = files.filter(y => y !== x)">삭제</button>
          </li>
          <li v-for="(x, i) in newFiles" :key="'n' + i">
            📎 {{ x.name }} <button class="link" type="button" @click="newFiles.splice(i, 1)">삭제</button>
          </li>
        </ul>
        <span class="muted" style="font-size: 12px"
          >{{ forAdmin ? '팝업에서' : '팝업과 공지사항 게시판에서' }} 내려받을 수 있습니다.</span
        >
      </div>
      <label>팝업</label>
      <div>
        <label class="check"
          ><input
            type="checkbox"
            id="npop"
            v-model="pop"
            @change="
              if (pop) {
                f.popup_start_dt = T;
                f.popup_end_dt = P3;
              }
            "
          />
          팝업으로 띄우기</label
        >
        <div v-if="pop" class="inline" id="nper" style="margin-top: 8px">
          <span style="font-size: 13px">팝업 기간</span
          ><input class="field" type="date" id="nps" v-model="f.popup_start_dt" /> ~
          <input class="field" type="date" id="npe" v-model="f.popup_end_dt" />
        </div>
      </div>
    </div>
    <p class="muted" style="font-size: 12px">
      {{
        forAdmin
          ? '구매자에게는 보이지 않습니다. 팝업은 정한 기간에만 뜨고, 지난 내용은 공지 목록에서 다시 볼 수 있습니다.'
          : '공지는 게시판에 계속 남고, 팝업은 정한 기간(기본 3일, 최대 8개)에만 뜹니다.'
      }}
    </p>
    <template #foot
      ><button v-if="f.notice_id" class="btn danger" @click="del">삭제</button
      ><button class="btn ghost" @click="f = null">취소</button
      ><button class="btn primary" id="n-save" :disabled="busy" @click="save">
        {{ f.notice_id ? '저장' : '등록' }}
      </button></template
    ></Modal
  >
</template>
<script setup>
import { computed, ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import ServiceNoticeAdmin from '@/components/ServiceNoticeAdmin.vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { readFile } from '@/composables/file';
import { ymdhm } from '@/domain/format';
import { mainState } from '@/domain/serviceNotice';
const d0 = new Date(),
  z = x => ('0' + x).slice(-2),
  fmt = d => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
const T = fmt(d0);
const P3 = fmt(new Date(Date.now() + 3 * 86400000));
const cols = [
  { key: 'title', label: '제목', cls: 'wrap' },
  { label: '첨부', v: r => (r.file_ids ? 1 : 0) },
  {
    key: 'popup_start_dt',
    label: '팝업 기간',
    v: r => (r.popup_yn === 'Y' ? r.popup_start_dt + ' ~ ' + r.popup_end_dt : '팝업 안 함')
  },
  { key: 'target_cd', label: '보이는 곳', v: r => siteNm(r) + ' ' + targetNm(r) },
  { key: 'reg_dt', label: '등록일' },
  { key: 'reg_admin_nm', label: '등록자' },
  { label: '', nosort: true }
];
// 탭 (2026-12-21): 공지 목록 / 서비스 중지 안내(FR-80). 주소에 ?tab=svc 를 주면 바로 그 탭
const tab = ref(useRoute().query.tab === 'svc' ? 'svc' : 'list'),
  svcState = ref(''),
  SV = { WAIT: '예약', NOTICE: '예고 중', ACTIVE: '중지 중' };
const list = ref([]),
  f = ref(null),
  pop = ref(false),
  files = ref([]),
  newFiles = ref([]),
  busy = ref(false);
// 보이는 곳: 구매자 사이트(전체·회원) 또는 관리자 사이트 (12-31)
const siteNm = r => (r.target_cd === 'ADMIN' ? '관리자 사이트' : '구매자 사이트');
const targetNm = r =>
  r.target_cd === 'ADMIN' ? (r.kind_cd === 'PATCH' ? '패치' : '일반') : r.target_cd === 'MEMBER' ? '회원' : '전체';
const forAdmin = computed(() => f.value?.target_cd === 'ADMIN');
function pickSite(admin) {
  if (admin === forAdmin.value) return;
  f.value.target_cd = admin ? 'ADMIN' : 'ALL';
  f.value.kind_cd = admin ? 'PATCH' : 'GENERAL';
  if (admin && !pop.value) {
    pop.value = true; // 관리자 공지는 팝업으로 알리는 것이 보통이다
    f.value.popup_start_dt = T;
    f.value.popup_end_dt = P3;
  }
}
async function load() {
  list.value = await api.listNoticesAdmin();
}
async function open(r) {
  const { files: saved = [], ...n } = r ? await run(() => api.getNoticeAdmin({ notice_id: r.notice_id })) : {};
  f.value = r
    ? n
    : {
        title: '',
        content: '',
        target_cd: 'ALL',
        kind_cd: 'GENERAL',
        popup_yn: 'N',
        popup_start_dt: T,
        popup_end_dt: P3
      };
  pop.value = f.value.popup_yn === 'Y';
  newFiles.value = [];
  files.value = saved;
}
function addFiles(e) {
  newFiles.value.push(...e.target.files);
  e.target.value = '';
}
async function save() {
  busy.value = true;
  try {
    const nf = await Promise.all(newFiles.value.map(readFile));
    await run(
      () =>
        api.saveNotice({
          ...f.value,
          popup_yn: pop.value ? 'Y' : 'N',
          file_ids: files.value.map(x => x.file_id).join(','),
          new_files: nf
        }),
      '저장했습니다.'
    );
    f.value = null;
    await load();
  } finally {
    busy.value = false;
  }
}
async function del() {
  await run(() => api.deleteNotice({ notice_id: f.value.notice_id }), '삭제했습니다.');
  f.value = null;
  await load();
}
onMounted(async () => {
  await load();
  try {
    const both = await Promise.all([api.getServiceNotice(), api.getAdminServiceNotice()]);
    svcState.value = mainState(both.map(one => one.state));
  } catch (e) {
    /* */
  }
});
</script>
<style scoped>
.n-site {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 16px;
}
.n-site button {
  padding: 10px 16px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #e2e8f0;
  color: #64748b;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.n-site b,
.n-site small {
  display: block;
}
.n-site .on {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}
.n-site .adm.on {
  border-color: #0f172a;
  background: #0f172a;
}
.site-tag {
  margin-right: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #dbeafe;
  color: #1e40af;
  font-size: 12px;
}
.site-tag.adm {
  background: #0f172a;
  color: #fff;
}
</style>
