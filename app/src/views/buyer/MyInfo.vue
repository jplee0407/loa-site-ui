<template>
  <section class="page">
    <div class="wrap">
      <h1>마이페이지</h1>
      <div class="tabs" style="margin-top: -6px">
        <router-link to="/mypage">구매목록</router-link><router-link to="/myinquiries">문의 목록</router-link
        ><router-link class="on" to="/myinfo">내 정보</router-link>
      </div>
      <div v-if="me" class="two">
        <form class="panel save" @submit.prevent="save">
          <h2>담당자 정보</h2>
          <div class="form" style="grid-template-columns: 110px 1fr">
            <label>아이디</label><input :value="me.login_id" disabled /><label>이름</label
            ><input id="mi-name" v-model="me.member_nm" /><label>직책</label
            ><input id="mi-pos" v-model="me.position_nm" placeholder="선택" /><label>휴대폰</label
            ><input v-mobile id="mi-phone" v-model="me.phone_no" /><label>이메일</label
            ><input id="mi-email" v-model="me.email" />
            <template v-if="emailChanged">
              <label for="mi-pw">현재 비밀번호</label
              ><input id="mi-pw" v-model="emailPw" type="password" autocomplete="current-password" />
              <span class="hint">이메일을 바꾸려면 현재 비밀번호를 입력해 주세요.</span>
            </template>
          </div>
          <p class="muted" style="font-size: 12px; margin: 8px 0 0">
            직책은 견적서 공급받는자 칸에 들어갑니다. 비워 두면 '-'로 표시됩니다.
          </p>
          <p id="mi-err" class="err" role="alert">{{ meErr }}</p>
          <div class="btns end" style="margin-top: 12px"><button class="btn primary">저장</button></div>
        </form>
        <form class="panel" id="pwform" @submit.prevent="changePw">
          <h2>비밀번호 변경</h2>
          <div class="form" style="grid-template-columns: 120px 1fr">
            <label>현재 비밀번호</label
            ><input type="password" id="pw0" v-model="pw0" autocomplete="current-password" /><label>새 비밀번호</label
            ><input type="password" id="pw1" v-model="pw1" autocomplete="new-password" />
            <div class="hint"><PwRules :pw="pw1" :uid="me.login_id" /></div>
            <label>새 비밀번호 확인</label
            ><input type="password" id="pw2" v-model="pw2" autocomplete="new-password" /><span class="hint" id="pw2msg"
              ><span v-if="pw2 && pw1 === pw2" style="color: #16a34a">비밀번호가 일치합니다.</span
              ><span v-else-if="pw2" class="err">비밀번호가 일치하지 않습니다.</span></span
            >
          </div>
          <p class="err" id="pwerr">{{ pwerr }}</p>
          <div class="btns end" style="margin-top: 12px"><button class="btn primary">변경</button></div>
        </form>
      </div>
      <form v-if="me" class="panel save" id="coform" @submit.prevent="saveCo">
        <h2>기업 정보</h2>
        <div class="form" style="grid-template-columns: 130px 1fr">
          <label class="req" for="mc-bizno">사업자등록번호</label
          ><input v-bizno id="mc-bizno" v-model="co.biz_no" :disabled="busy" />
          <span v-if="bizChanged" class="hint" id="mc-move">{{
            found
              ? '이미 등록된 회사입니다. 그 회사의 정보를 불러왔으며, 저장하면 이 회사 소속으로 바뀝니다.'
              : '저장하면 새 회사로 등록됩니다. 아래 정보를 새 회사에 맞게 고쳐 주세요. 예전 회사 정보는 그대로 남습니다.'
          }}</span>
          <label class="req" for="mc-name">업체명</label><input id="mc-name" v-model="co.company_nm" /><label
            class="req"
            for="mc-ceo"
            >대표자</label
          ><input id="mc-ceo" v-model="co.ceo_nm" /><label class="req" for="mc-size">기업 구분</label>
          <select id="mc-size" v-model="co.company_size_cd">
            <option v-for="(nm, cd) in SIZE_NM" :key="cd" :value="cd">{{ nm }}</option>
          </select>
          <span class="hint">견적서의 정부수입인지(행정수수료) 금액을 정하는 기준입니다.</span>
          <label class="req" for="mc-addr1">사업장 주소</label>
          <div class="addr">
            <div class="inline">
              <input
                class="field"
                id="mc-zip"
                :value="co.zip_cd"
                readonly
                aria-label="우편번호"
                style="max-width: 140px"
                @click="addr = true"
              /><button class="btn sm" id="mc-addr-btn" type="button" @click="addr = true">주소 검색</button>
            </div>
            <input class="field" id="mc-addr1" :value="co.addr1" readonly @click="addr = true" />
            <div class="inline">
              <input
                class="field"
                id="mc-addr2"
                v-model="co.addr2"
                placeholder="상세주소 (동·층·호)"
                aria-label="상세주소"
              /><span v-if="co.addr_ref" class="muted" id="mc-addr-ref" style="white-space: nowrap">{{
                co.addr_ref
              }}</span>
            </div>
            <AddrPreview :zip="co.zip_cd" :road="co.addr1" :detail="co.addr2" :ref-text="co.addr_ref" />
          </div>
          <label for="mc-ctel">회사 대표전화</label
          ><input v-tel id="mc-ctel" v-model="co.company_tel_no" placeholder="선택" /><label for="mc-url"
            >회사 홈페이지</label
          ><input id="mc-url" v-model="co.homepage_url" placeholder="선택" />
          <label :class="{ req: needFile }" for="mc-file">사업자등록증</label>
          <div>
            <p style="margin: 0 0 6px">
              <span v-if="bizChanged" class="muted">{{
                found && found.biz_file ? '그 회사에 등록된 파일을 그대로 씁니다.' : '새 회사의 파일을 올려 주세요.'
              }}</span><FileLink v-else-if="biz" :file="biz">{{ biz.file_nm }}</FileLink
              ><span v-else-if="me.biz_file_reg_dt" id="mc-file-reg"
                >등록됨 <span class="muted">({{ me.biz_file_reg_dt.slice(0, 10) }})</span></span
              ><span v-else class="muted">등록된 파일 없음</span>
            </p>
            <input
              :key="fileKey"
              type="file"
              v-file
              id="mc-file"
              accept=".pdf,.jpg,.png"
              @change="bizFile = $event.target.files[0]"
            /><small class="muted" style="display: block">{{
              needFile
                ? '사업자등록번호를 바꾸면 새 사업자등록증이 필요합니다.'
                : '새 파일을 고르면 교체됩니다. 고르지 않으면 지금 파일을 그대로 씁니다. 등록된 파일은 올린 사람만 열어 볼 수 있습니다.'
            }}</small>
          </div>
        </div>
        <p class="muted" style="font-size: 13px; margin: 10px 0 0">
          회사 정보는 사업자등록번호마다 하나로 관리합니다. 고치면 <b>같은 회사의 모든 담당자에게 적용</b>되고, 고친
          사람과 내용이 기록됩니다. 다음에 받는 견적서와 새로 작성하는 신청서부터 적용됩니다.
        </p>
        <p class="err" id="coerr" role="alert">{{ coErr }}</p>
        <div class="btns end"><button class="btn primary" id="mc-save" :disabled="busy">기업 정보 저장</button></div>
      </form>
      <div class="btns end">
        <button class="btn danger" id="withdraw" type="button" @click="wd = true">회원 탈퇴</button>
      </div>
    </div>
  </section>
  <AddrPopup v-if="addr" @close="addr = false" @pick="pick" />
  <Modal v-if="wd" title="회원 탈퇴" @close="closeWithdraw"
    ><p>탈퇴하면 로그인할 수 없으며 이름·이메일·휴대폰 번호가 바로 삭제됩니다. 신청 기록은 법령에 따라 보관됩니다.</p>
    <label class="check"><input type="checkbox" id="wd-ok" v-model="wdOk" /> 위 내용을 확인했습니다.</label>
    <form class="form" style="margin-top: 14px" @submit.prevent="withdraw">
      <label class="req" for="wd-pw">현재 비밀번호</label
      ><input id="wd-pw" v-model="wdPw" type="password" autocomplete="current-password" />
    </form>
    <p class="err" id="wd-err" role="alert">{{ wdErr }}</p>
    <template #foot
      ><button class="btn ghost" @click="closeWithdraw">취소</button
      ><button class="btn danger" data-ok @click="withdraw">탈퇴하기</button></template
    ></Modal
  >
</template>
<script setup>
import FileLink from '@/components/FileLink.vue';
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import Modal from '@/components/Modal.vue';
import AddrPopup from '@/components/AddrPopup.vue';
import AddrPreview from '@/components/AddrPreview.vue';
import PwRules from '@/components/PwRules.vue';
import { api } from '@/api';
import { pwRules } from '@/domain/password';
import { toast, errMsg } from '@/composables/ui';
import { readFile } from '@/composables/file';
import { refreshSession } from '@/composables/session';
import { useCompanyForm } from '@/composables/companyForm';
import { COMPANY_KEYS } from '@/domain/company';
import { SIZE_NM } from '@/domain/format';
const router = useRouter();
const me = ref(null),
  biz = ref(null),
  pw0 = ref(''),
  pw1 = ref(''),
  pw2 = ref(''),
  pwerr = ref(''),
  wd = ref(false),
  wdOk = ref(false),
  wdPw = ref(''),
  wdErr = ref('');
// 기업 정보: 같은 회사가 함께 쓰는 정보라 고친 칸만 저장 (FR-88)
const CO = ['biz_no', ...COMPANY_KEYS];
const co = reactive({}),
  bizFile = ref(null),
  fileKey = ref(0),
  addr = ref(false),
  coErr = ref(''),
  busy = ref(false);
const bizChanged = computed(() => !!me.value && String(co.biz_no || '').trim() !== me.value.biz_no);
const { found, start, changes } = useCompanyForm(() => co);
const needFile = computed(() => bizChanged.value && !(found.value && found.value.biz_file));
const savedEmail = ref(''),
  emailPw = ref(''),
  meErr = ref('');
const emailChanged = computed(() => !!me.value && String(me.value.email || '').trim() !== savedEmail.value);
async function loadCo() {
  const m = await api.getMyInfo();
  if (!me.value) {
    me.value = m;
    savedEmail.value = m.email;
  } else CO.concat('biz_file_id', 'biz_file_reg_dt').forEach(k => (me.value[k] = m[k])); // 위 담당자 정보에 입력 중인 값은 그대로
  start(m);
  CO.forEach(k => (co[k] = m[k] || ''));
  biz.value = m.biz_file_id ? await api.getFile({ file_id: m.biz_file_id }) : null;
}
onMounted(loadCo);
function pick(a) {
  Object.assign(co, { zip_cd: a.zip, addr1: a.road, addr2: '', addr_ref: a.ref || '' });
  addr.value = false;
  setTimeout(() => document.getElementById('mc-addr2').focus(), 0);
}
async function saveCo() {
  coErr.value = '';
  busy.value = true;
  co.addr2 = [String(co.addr2 || '').trim(), co.addr_ref].filter(Boolean).join(' ');
  co.addr_ref = '';
  try {
    await api.updateMyInfo({ ...changes(), biz_file: bizFile.value ? await readFile(bizFile.value) : null });
    bizFile.value = null;
    fileKey.value++;
    await loadCo();
    refreshSession();
    toast('기업 정보를 저장했습니다.');
  } catch (e) {
    coErr.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
async function save() {
  meErr.value = '';
  try {
    await api.updateMyInfo({
      member_nm: me.value.member_nm,
      position_nm: me.value.position_nm || '',
      phone_no: me.value.phone_no,
      email: me.value.email,
      ...(emailChanged.value && { current: emailPw.value })
    });
  } catch (e) {
    meErr.value = errMsg(e);
    return;
  }
  toast('저장했습니다.');
  savedEmail.value = me.value.email.trim();
  emailPw.value = '';
  refreshSession();
}
async function changePw() {
  pwerr.value = '';
  if (!pw0.value) {
    pwerr.value = '현재 비밀번호를 입력해 주세요.';
    return;
  }
  if (!Object.values(pwRules(pw1.value, me.value.login_id)).every(Boolean) || pw1.value !== pw2.value) {
    pwerr.value = '새 비밀번호 규칙을 모두 지키고, 확인 칸에 같은 비밀번호를 입력해 주세요.';
    return;
  }
  if (pw0.value === pw1.value) {
    pwerr.value = '현재 비밀번호와 다른 비밀번호를 입력해 주세요.';
    return;
  }
  try {
    await api.changePassword({ current: pw0.value, password: pw1.value });
    pw0.value = pw1.value = pw2.value = '';
    toast('비밀번호를 변경했습니다.');
  } catch (e) {
    pwerr.value = errMsg(e);
  }
}
function closeWithdraw() {
  wd.value = wdOk.value = false;
  wdPw.value = wdErr.value = '';
}
async function withdraw() {
  wdErr.value = '';
  if (!wdOk.value) {
    wdErr.value = '안내 사항을 확인하고 확인란에 체크해 주세요.';
    return;
  }
  try {
    await api.withdraw({ current: wdPw.value });
  } catch (e) {
    wdErr.value = errMsg(e);
    return;
  }
  await refreshSession();
  router.push('/');
}
</script>
