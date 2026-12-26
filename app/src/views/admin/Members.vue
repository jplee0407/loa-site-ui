<template>
  <h1>회원 목록</h1>
  <div class="seg tabs" id="m-view">
    <button type="button" :class="{ on: view === 'member' }" @click="view = 'member'">회원별</button
    ><button type="button" :class="{ on: view === 'company' }" @click="view = 'company'">회사별</button>
  </div>
  <div v-if="view === 'member'" id="g">
    <AgList
      :cols="cols"
      :rows="list"
      pager
      :filter="flt"
      :query="query"
      row-key="member_id"
      :date-key="[
        { key: 'reg_dt', label: '가입일' },
        { key: 'last_login_dt', label: '최근 로그인' }
      ]"
    >
      <template #tools
        ><input class="field" id="f-co" v-model="fco" placeholder="회사명" style="max-width: 150px" /><input
          class="field"
          id="f-nm"
          v-model="fnm"
          placeholder="회원명"
          style="max-width: 110px"
        /><select class="field" id="f-s" v-model="st">
          <option value="">상태 전체</option>
          <option value="ACTIVE">정상</option>
          <option value="LOCKED">잠금</option>
          <option value="WITHDRAWN">탈퇴</option>
        </select></template
      >
      <template #c4="{ row }">{{ SIZE_NM[row.company_size_cd] }}</template><template #c5="{ row }">{{
        ymdhm(row.last_login_dt) || '-'
      }}</template>
      <template #c6="{ row }"
        ><span
          class="tag"
          :class="row.status_cd === 'ACTIVE' ? 'ok' : 'no'"
          :title="
            row.status_cd === 'LOCKED'
              ? '비밀번호를 5번 틀려 잠김 · 회원이 비밀번호 찾기로 임시 비밀번호를 받으면 풀림'
              : ''
          "
          >{{ row.status_cd === 'WITHDRAWN' ? '탈퇴' : row.status_cd === 'LOCKED' ? '잠금' : '정상' }}</span
        ></template
      >
      <template #c7="{ row }"
        ><template v-if="row.biz_file"
          ><button class="btn sm ghost" type="button" :data-biz="row.login_id" @click="view1(row.biz_file)">
            보기
          </button>
          <button
            class="btn sm ghost"
            type="button"
            :data-dl="row.login_id"
            @click="down1(row.biz_file, row.company_nm)"
          >
            내려받기
          </button></template
        ><span v-else class="muted">없음</span></template
      >
      <template #c8="{ row }"
        ><button class="btn sm" :data-ed="row.login_id" @click="edit(row)">수정</button></template
      ></AgList
    >
  </div>
  <div v-else id="gc">
    <AgList :cols="ccols" :rows="companies" pager row-key="biz_no" find-ph="회사명·사업자번호 찾기">
      <template #c2="{ row }">{{ SIZE_NM[row.company_size_cd] }}</template>
      <template #c4="{ row }"
        ><template v-if="row.file"
          ><button class="btn sm ghost" type="button" :data-cbiz="row.biz_no" @click="view1(row.file)">보기</button>
          <button class="btn sm ghost" type="button" :data-cdl="row.biz_no" @click="down1(row.file, row.company_nm)">
            내려받기
          </button>
          <small class="muted">{{ ymd(row.file.reg_dt) }}</small></template
        ><span v-else class="muted">없음</span></template
      >
      <template #c6="{ row }"
        ><button class="btn sm" type="button" :data-co="row.biz_no" @click="openCompany(row)">
          회원 보기
        </button></template
      ></AgList
    >
    <p class="muted" style="font-size: 13px">
      회사 정보는 사업자등록번호마다 하나입니다. 회원이나 관리자가 고치면 같은 회사 회원 모두에게 적용되며, 고치기 전
      내용은 감사로그에서 볼 수 있습니다.
    </p>
  </div>
  <Modal v-if="co" :title="co.company_nm + ' (' + co.biz_no + ') 소속 회원'" wide @close="co = null">
    <div class="grid-wrap">
      <table class="grid" id="co-members">
        <thead>
          <tr>
            <th>아이디</th>
            <th>이름</th>
            <th>직책</th>
            <th>휴대폰</th>
            <th>이메일</th>
            <th>가입일</th>
            <th>상태</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in co.members" :key="m.member_id">
            <td>{{ m.login_id }}</td>
            <td>{{ m.member_nm }}</td>
            <td>{{ m.position_nm || '-' }}</td>
            <td>{{ m.phone_no }}</td>
            <td>{{ m.email }}</td>
            <td>{{ ymd(m.reg_dt) }}</td>
            <td>
              <span class="tag" :class="m.status_cd === 'WITHDRAWN' ? 'no' : 'ok'">{{
                m.status_cd === 'WITHDRAWN' ? '탈퇴' : '정상'
              }}</span>
            </td>
            <td>
              <button
                class="btn sm"
                type="button"
                @click="
                  co = null;
                  edit(m);
                "
              >
                수정
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <template #foot><button class="btn ghost" @click="co = null">닫기</button></template></Modal
  >
  <Modal v-if="ed" title="회원 정보 수정" wide @close="ed = null"
    ><div class="form" id="me-form" style="grid-template-columns: 130px 1fr">
      <label>아이디</label><input :value="ed.login_id" disabled /> <label class="req">이름</label
      ><input id="me-name" v-model="ed.member_nm" /><label>직책</label
      ><input id="me-pos" v-model="ed.position_nm" /><label>휴대폰</label
      ><input v-mobile id="me-phone" v-model="ed.phone_no" /><label class="req">이메일</label
      ><input id="me-email" v-model="ed.email" />
      <div style="grid-column: 1/-1; border-top: 1px solid var(--line); margin: 6px 0 2px; padding-top: 8px">
        <b>회사 정보</b>
        <small class="muted"
          >회사 정보를 고치면 같은 회사 회원 모두에게 적용됩니다. 사업자등록번호를 바꾸면 이 회원만 그 회사로
          옮깁니다.</small
        >
      </div>
      <label class="req">사업자등록번호</label
      ><input id="me-bizno" v-bizno v-model="ed.biz_no" placeholder="000-00-00000" /><span
        v-if="found"
        id="me-move"
        class="hint"
        >이미 등록된 회사입니다. 그 회사의 정보를 불러왔습니다.</span
      ><label class="req">회사명</label><input id="me-co" v-model="ed.company_nm" /><label class="req">대표자</label
      ><input id="me-ceo" v-model="ed.ceo_nm" /> <label>기업 구분</label
      ><select id="me-size" v-model="ed.company_size_cd">
        <option v-for="(v, k) in SIZE_NM" :key="k" :value="k">{{ v }}</option>
      </select>
      <label class="req">사업장 주소</label>
      <div class="addr">
        <div class="inline">
          <input
            class="field"
            id="me-zip"
            v-model="ed.zip_cd"
            readonly
            placeholder="우편번호"
            style="max-width: 140px"
          /><button class="btn sm" type="button" @click="addr = true">주소 검색</button>
        </div>
        <input class="field" id="me-addr1" v-model="ed.addr1" readonly placeholder="도로명주소" />
        <div class="inline">
          <input class="field" id="me-addr2" v-model="ed.addr2" placeholder="상세주소" /><span
            v-if="ed.addr_ref"
            class="muted"
            style="white-space: nowrap"
            >{{ ed.addr_ref }}</span
          >
        </div>
        <AddrPreview :zip="ed.zip_cd" :road="ed.addr1" :detail="ed.addr2" :ref-text="ed.addr_ref" />
      </div>
      <label>회사 대표전화</label><input v-tel id="me-ctel" v-model="ed.company_tel_no" /><label>회사 홈페이지</label
      ><input id="me-url" v-model="ed.homepage_url" /> <label>사업자등록증</label>
      <div>
        <div style="margin-bottom: 6px; font-size: 13px">
          <template v-if="ed.biz_file"
            >현재: <a href="#" @click.prevent="view1(ed.biz_file)">{{ ed.biz_file.file_nm }}</a>
            <small class="muted">({{ ymd(ed.biz_file.reg_dt) }})</small></template
          ><span v-else class="muted">현재 없음</span>
        </div>
        <input
          type="file"
          v-file
          id="me-bizfile"
          accept=".pdf,.jpg,.png"
          @change="newFile = $event.target.files[0]"
        /><small class="muted" style="display: block"
          >새 파일을 고르면 교체됩니다. 예전 파일은 지우지 않고 보관합니다.</small
        >
      </div>
    </div>
    <div v-if="ed.status_cd !== 'WITHDRAWN'" class="subpanel" id="me-temp">
      <h3>임시 비밀번호 <small class="muted">로그인하지 못하는 회원을 돕는 비상용</small></h3>
      <p class="muted" style="font-size: 13px; margin: 0 0 8px">
        임시 비밀번호를 자동으로 만들어 회원의 등록된 이메일로 보냅니다. 잠긴 계정도 함께 풀립니다.
      </p>
      <button class="btn" type="button" id="me-temp-btn" @click="tempAsk = true">임시 비밀번호 메일 발송</button>
      <template v-if="tempDone">
        <p class="temp-ok" id="me-temp-ok" role="status">
          {{ tempDone.email }} 로 보냈습니다.{{ tempDone.unlocked ? ' 계정 잠금도 풀렸습니다.' : '' }}
        </p>
        <TestNote v-if="tempDone.test_temp"
          >메일을 실제로 보내지 않으므로 여기에 보여 드립니다. 임시 비밀번호:
          <b id="me-temp-pw">{{ tempDone.test_temp }}</b></TestNote
        >
      </template>
    </div>
    <p class="muted" style="font-size: 12px">
      아이디는 바꿀 수 없습니다. 이미 발급한 견적서·신청서와 구매건은 발급·신청 당시 정보를 그대로 둡니다.
    </p>
    <p class="err" id="me-err">{{ err }}</p>
    <template #foot
      ><button class="btn ghost" @click="ed = null">취소</button
      ><button class="btn primary" id="me-save" :disabled="busy" @click="save">저장</button></template
    ></Modal
  >
  <Modal v-if="tempAsk && ed" title="임시 비밀번호를 보낼까요?" @close="tempAsk = false"
    ><p>
      <b>{{ ed.login_id }}</b> 회원의 지금 비밀번호는 더 이상 쓸 수 없게 되고, 임시 비밀번호가 <b>{{ savedMail }}</b> 로
      갑니다.
    </p>
    <template #foot
      ><button class="btn ghost" @click="tempAsk = false">취소</button
      ><button class="btn primary" id="me-temp-ok-btn" :disabled="busy" @click="sendTemp">메일 발송</button></template
    ></Modal
  >
  <AddrPopup
    v-if="addr"
    @close="addr = false"
    @pick="
      a => {
        ed.zip_cd = a.zip;
        ed.addr1 = a.road;
        ed.addr2 = '';
        ed.addr_ref = a.ref || '';
        addr = false;
      }
    "
  />
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import AddrPopup from '@/components/AddrPopup.vue';
import AddrPreview from '@/components/AddrPreview.vue';
import TestNote from '@/components/TestNote.vue';
import { api, fileUrl } from '@/api';
import { run, toast, errMsg } from '@/composables/ui';
import { readFile, openFile, downloadFile } from '@/composables/file';
import { useCompanyForm } from '@/composables/companyForm';
import { SIZE_NM, ymd, ymdhm } from '@/domain/format';
// 회원별 보기 검색 (12-21): 회사명·회원명(일부만 넣어도 찾음, 띄어쓰기·대소문자 무시) + 상태
const has = (v, q) =>
  !q.trim() ||
  String(v || '')
    .replace(/\s/g, '')
    .toLowerCase()
    .includes(q.replace(/\s/g, '').toLowerCase());
const flt = r => (!st.value || r.status_cd === st.value) && has(r.company_nm, fco.value) && has(r.member_nm, fnm.value);
const query = computed(() => ({ is: { status_cd: st.value }, has: { company_nm: fco.value, member_nm: fnm.value } })); // 서버 목록일 때 같은 조건
const cols = [
  { key: 'company_nm', label: '회사명' },
  { key: 'biz_no', label: '사업자등록번호' },
  { key: 'login_id', label: '아이디' },
  { key: 'member_nm', label: '이름' },
  { key: 'company_size_cd', label: '기업 구분', v: r => SIZE_NM[r.company_size_cd] },
  { key: 'last_login_dt', label: '최근 로그인' },
  {
    key: 'status_cd',
    label: '상태',
    v: r => (r.status_cd === 'WITHDRAWN' ? '탈퇴' : r.status_cd === 'LOCKED' ? '잠금' : '정상')
  },
  { label: '사업자등록증', nosort: true },
  { label: '', nosort: true }
];
const ccols = [
  { key: 'company_nm', label: '회사명' },
  { key: 'biz_no', label: '사업자등록번호' },
  { key: 'company_size_cd', label: '기업 구분', v: r => SIZE_NM[r.company_size_cd] },
  { key: 'cnt', label: '회원 수(정상)' },
  { label: '사업자등록증', nosort: true },
  {
    label: '최종 갱신',
    srv: 'upd_dt',
    v: r => [ymd(r.edit.dt), r.edit.company_nm, r.edit.name].filter(Boolean).join(' ')
  },
  { label: '', nosort: true }
];
const list = ref([]),
  st = ref(''),
  fco = ref(''),
  fnm = ref(''),
  ed = ref(null),
  view = ref('member'),
  co = ref(null),
  addr = ref(false),
  tempAsk = ref(false),
  tempDone = ref(null),
  newFile = ref(null),
  err = ref(''),
  busy = ref(false);
const { found, start, changes } = useCompanyForm(() => ed.value);
// 회사별: 사업자등록번호로 묶음. 회사 정보·사업자등록증은 번호마다 하나
const companies = ref([]);
async function openCompany(row) {
  const members = await run(() => api.listCompanyMembers({ biz_no: row.biz_no }));
  co.value = { ...row, members };
}
async function load() {
  [list.value, companies.value] = await Promise.all([api.listMembers(), api.listCompanies()]);
}
function view1(f) {
  run(() => openFile(fileUrl(f), f.mime_type));
}
function down1(f, co) {
  const ext = (f.file_nm.match(/\.[^.]+$/) || [''])[0];
  run(() => downloadFile(fileUrl(f), '사업자등록증_' + (co || '') + ext));
}
function edit(row) {
  start(row);
  ed.value = { ...row };
  savedMail.value = row.email;
  tempAsk.value = false;
  tempDone.value = null;
  newFile.value = null;
  err.value = '';
}
// 임시 비밀번호 (FR-46): 아직 저장하지 않은 이메일이 아니라 등록된 이메일로 간다
const savedMail = ref('');
async function sendTemp() {
  busy.value = true;
  tempDone.value = null;
  try {
    tempDone.value = await api.issueMemberTempPassword({ member_id: ed.value.member_id });
    if (tempDone.value.unlocked) ed.value.status_cd = 'ACTIVE';
    await load();
  } catch (e) {
    toast(errMsg(e), true);
  } finally {
    tempAsk.value = false;
    busy.value = false;
  }
}
async function save() {
  err.value = '';
  busy.value = true;
  try {
    const m = ed.value;
    m.addr2 = [String(m.addr2 || '').trim(), m.addr_ref].filter(Boolean).join(' ');
    m.addr_ref = '';
    const person = Object.fromEntries(['member_nm', 'position_nm', 'phone_no', 'email'].map(k => [k, m[k]]));
    const r = await api.saveMember({
      member_id: m.member_id,
      ...person,
      ...changes(),
      biz_file: newFile.value ? await readFile(newFile.value) : null
    });
    toast(
      r.changed && r.changed.length
        ? '저장했습니다: ' + r.changed.join(', ') + (r.synced ? ' (같은 회사 회원 ' + r.synced + '명에게도 반영)' : '')
        : '바뀐 내용이 없습니다.'
    );
    ed.value = null;
    await load();
  } catch (e) {
    err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<style scoped>
#me-temp {
  margin-top: 14px;
}
.temp-ok {
  margin: 8px 0;
  color: #15803d;
  font-weight: 600;
}
</style>
