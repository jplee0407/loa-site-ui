<template>
  <section class="page">
    <div class="wrap">
      <h1>회원가입</h1>
      <ol class="stepper">
        <li
          v-for="(t, i) in ['약관 동의', '기업 정보', '담당자 정보', '완료']"
          :key="i"
          :class="i < step ? 'done' : i === step ? 'on' : ''"
        >
          {{ t }}
        </li>
      </ol>
      <section v-show="step === 0" class="step panel">
        <h2>약관 동의</h2>
        <label class="check agree-all"
          ><input type="checkbox" id="agree-all" :checked="a1 && a2" @change="a1 = a2 = $event.target.checked" />
          <b>아래 약관에 모두 동의합니다.</b></label
        >
        <div class="agree">
          <div class="agree-h">
            <label class="check"
              ><input type="checkbox" class="agree-c" v-model="a1" :class="{ invalid: tried[0] && !a1 }" />
              <span><b>이용약관 동의</b> <em class="must">(필수)</em></span></label
            ><router-link to="/terms" target="_blank">전문 보기</router-link>
          </div>
          <div class="terms-box legal-box" tabindex="0" aria-label="이용약관 내용" v-html="T1"></div>
        </div>
        <div class="agree">
          <div class="agree-h">
            <label class="check"
              ><input type="checkbox" class="agree-c" v-model="a2" :class="{ invalid: tried[0] && !a2 }" />
              <span><b>개인정보 수집·이용 동의</b> <em class="must">(필수)</em></span></label
            ><router-link to="/privacy" target="_blank">개인정보처리방침</router-link>
          </div>
          <div class="terms-box legal-box" tabindex="0" aria-label="개인정보 수집·이용 동의 내용" v-html="T2"></div>
        </div>
        <p class="muted" style="font-size: 13px">두 항목 모두 동의해야 가입할 수 있습니다.</p>
        <p class="err">{{ err[0] }}</p>
        <div class="btns end"><button class="btn primary" type="button" @click="next(0)">다음</button></div>
      </section>
      <section v-show="step === 1" class="step panel">
        <h2>기업 정보 <small class="muted">참조권 구매신청서에 들어갑니다</small></h2>
        <div class="form">
          <label class="req" for="bizno">사업자등록번호</label>
          <div class="inline">
            <input
              class="field"
              id="bizno"
              v-bizno
              v-model="f.biz_no"
              :class="inv(1, f.biz_no)"
              placeholder="000-00-00000"
              @input="resetBiz"
            /><button class="btn sm" id="biz-check" type="button" @click="checkBiz">가입 확인</button>
          </div>
          <TestNote id="biz-test" style="grid-column: 1/-1"
            >사업자등록번호는 마지막 자리(확인 숫자)까지 맞아야 가입됩니다. 시험할 때는
            <button class="btn sm" type="button" id="biz-sample" @click="sampleBiz">시험용 번호 넣기</button>를
            누르세요(누를 때마다 새 번호). 예: 119-81-34254(티오이십일)</TestNote
          >
          <span class="hint" id="biz-msg"
            ><span v-if="bizErr" class="err">{{ bizErr }}</span
            ><template v-else-if="!chk"
              >같은 회사에서 담당자마다 각자 아이디로 가입할 수 있습니다. 먼저 [가입 확인]을 눌러 우리 회사가 이미
              가입되어 있는지 확인해 주세요.</template
            ><template v-else-if="!chk.exists"
              ><b style="color: #16a34a">처음 가입하는 회사입니다.</b> 사업자등록증을 올리고 아래 기업 정보를 입력해
              주세요.</template
            ><template v-else
              ><b style="color: #1d4ed8">이미 가입된 회사입니다.</b> 아래 기존 정보를 확인해 주세요.</template
            ></span
          >
          <div
            v-if="chk && chk.exists"
            id="biz-exist"
            class="panel"
            style="grid-column: 1/-1; background: #f8fafc; margin: 4px 0"
          >
            <h3 style="margin: 0 0 8px; font-size: 15px">
              기존 회사 정보 <small class="muted">이미 가입한 담당자가 등록한 정보입니다</small>
            </h3>
            <p id="biz-last" class="muted" style="margin: 0 0 10px; font-size: 13px">
              최종 갱신일 <b>{{ ymd(chk.last.dt) }}</b> · 수정한 사람
              <b>{{ chk.last.company_nm }} {{ chk.last.name }}</b>
            </p>
            <dl class="kv">
              <dt>업체명</dt>
              <dd>{{ chk.company.company_nm }}</dd>
              <dt>대표자</dt>
              <dd>{{ chk.company.ceo_nm }}</dd>
              <dt>기업 구분</dt>
              <dd>{{ SIZE_NM[chk.company.company_size_cd] }}</dd>
              <dt>사업장 주소</dt>
              <dd>
                {{
                  [chk.company.zip_cd && '(' + chk.company.zip_cd + ')', chk.company.addr1, chk.company.addr2]
                    .filter(Boolean)
                    .join(' ')
                }}
              </dd>
              <dt>회사 대표전화</dt>
              <dd>{{ chk.company.company_tel_no || '-' }}</dd>
              <dt>회사 홈페이지</dt>
              <dd>{{ chk.company.homepage_url || '-' }}</dd>
              <dt>사업자등록증</dt>
              <dd>{{ chk.biz_file ? '등록됨 (' + chk.biz_file.reg_dt.slice(0, 10) + ')' : '없음' }}</dd>
            </dl>
            <div class="choice" style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px">
              <label class="check"
                ><input type="radio" name="biz-mode" id="biz-ok" value="ok" v-model="bizMode" @change="useExisting" />
                <span><b>위 회사 정보가 맞습니다.</b> 이 정보와 등록된 사업자등록증으로 가입합니다.</span></label
              >
              <label class="check"
                ><input type="radio" name="biz-mode" id="biz-edit" value="edit" v-model="bizMode" />
                <span><b>회사 정보가 바뀌었습니다.</b> 아래에서 직접 고칩니다.</span></label
              >
            </div>
            <p v-if="bizMode === 'edit'" class="muted" style="font-size: 13px; margin: 6px 0 0; color: #b45309">
              고친 회사 정보와 새 사업자등록증은 <b>같은 회사의 모든 담당자에게 적용</b>되며, 고친 사람과 내용이
              기록됩니다.
            </p>
          </div>
          <template v-if="showCo">
            <label :class="{ req: !editMode }">사업자등록증</label>
            <div>
              <input
                type="file"
                v-file
                id="bizfile"
                accept=".pdf,.jpg,.png"
                :class="{ invalid: tried[1] && !editMode && !bizFile }"
                @change="bizFile = $event.target.files[0]"
              /><small v-if="editMode" class="muted" style="display: block"
                >새 파일을 고르면 본인의 사업자등록증으로 등록됩니다. 고르지 않으면 등록된 파일을 그대로 씁니다.</small
              >
            </div>
            <label class="req">업체명</label
            ><input id="company" v-model="f.company_nm" :class="inv(1, f.company_nm)" /><label class="req"
              >대표자명</label
            ><input id="ceo" v-model="f.ceo_nm" :class="inv(1, f.ceo_nm)" />
            <label class="req" for="csize">기업 구분</label
            ><select id="csize" v-model="f.company_size_cd" :class="inv(1, f.company_size_cd)">
              <option value="">선택해 주세요</option>
              <option v-for="c in sizes" :key="c.code" :value="c.code">{{ c.code_nm }}</option>
            </select>
            <span class="hint"
              >견적서의 <b>정부수입인지(행정수수료)</b> 금액을 정하는 기준입니다. 사업자등록증의 회사에 맞게 선택해
              주세요.</span
            >
            <label class="req">사업장 주소</label>
            <div class="addr">
              <div class="inline">
                <input
                  class="field"
                  id="zip"
                  v-model="f.zip_cd"
                  :class="inv(1, f.zip_cd)"
                  readonly
                  placeholder="우편번호"
                  style="max-width: 140px"
                  @click="addr = true"
                /><button class="btn sm" id="addr-btn" type="button" @click="addr = true">주소 검색</button>
              </div>
              <input
                class="field"
                id="addr1"
                v-model="f.addr1"
                :class="inv(1, f.addr1)"
                readonly
                placeholder="도로명주소 (주소 검색으로 자동 입력)"
                @click="addr = true"
              />
              <div class="inline">
                <input class="field" id="addr2" v-model="f.addr2" placeholder="상세주소 (동·층·호)" /><span
                  v-if="addrRef"
                  class="muted"
                  id="addr-ref"
                  style="white-space: nowrap"
                  >{{ addrRef }}</span
                >
              </div>
              <AddrPreview :zip="f.zip_cd" :road="f.addr1" :detail="f.addr2" :ref-text="addrRef" />
            </div>
            <span class="hint">주소를 검색한 뒤 상세주소(동·층·호)만 입력해 주세요.</span>
            <div
              class="optsep"
              style="
                grid-column: 1/-1;
                border-top: 1px dashed var(--line);
                margin: 8px 0 0;
                padding-top: 8px;
                font-size: 13px;
                color: #64748b;
              "
            >
              <b>선택 입력</b> · 견적서의 공급받는자 칸에 들어가며, 비워 두면 '-'로 표시됩니다.
            </div>
            <label for="ctel">회사 대표전화</label
            ><input v-tel id="ctel" v-model="f.company_tel_no" placeholder="02-000-0000" /><label for="curl"
              >회사 홈페이지</label
            ><input id="curl" v-model="f.homepage_url" placeholder="www.company.co.kr"
          /></template>
        </div>
        <p class="err">{{ err[1] }}</p>
        <div class="btns end">
          <button class="btn ghost" type="button" @click="step = 0">이전</button
          ><button class="btn primary" type="button" @click="next(1)">다음</button>
        </div>
      </section>
      <section v-show="step === 2" class="step panel">
        <h2>담당자 정보</h2>
        <div class="form">
          <label class="req" for="uid">아이디</label>
          <div class="inline">
            <input
              class="field"
              id="uid"
              v-model="f.login_id"
              :class="inv(2, f.login_id)"
              autocomplete="username"
              placeholder="영문·숫자 4~20자"
              @input="
                idOk = false;
                idMsg = '';
              "
            /><button class="btn sm" id="idcheck" type="button" @click="checkId">중복 확인</button>
          </div>
          <span class="hint" id="idmsg"
            ><span v-if="idMsg" :class="idOk ? '' : 'err'" :style="idOk ? 'color:#16a34a' : ''">{{ idMsg }}</span
            ><template v-else>아이디만 다르면 같은 회사도 가입할 수 있습니다.</template></span
          >
          <label class="req" for="pw1">비밀번호</label
          ><input
            id="pw1"
            type="password"
            v-model="pw1"
            :class="{ invalid: tried[2] && !pwOk }"
            autocomplete="new-password"
          />
          <div class="hint"><PwRules :pw="pw1" :uid="f.login_id" /></div>
          <label class="req" for="pw2">비밀번호 확인</label
          ><input
            id="pw2"
            type="password"
            v-model="pw2"
            :class="{ invalid: tried[2] && pw1 !== pw2 }"
            autocomplete="new-password"
          /><span class="hint" id="pw2msg"
            ><span v-if="pw2 && pw1 === pw2" style="color: #16a34a">비밀번호가 일치합니다.</span
            ><span v-else-if="pw2" class="err">비밀번호가 일치하지 않습니다.</span></span
          >
          <label class="req">이름</label><input id="mname" v-model="f.member_nm" :class="inv(2, f.member_nm)" /><label
            class="req"
            >휴대폰</label
          ><input v-mobile id="phone" v-model="f.phone_no" :class="inv(2, f.phone_no)" placeholder="010-0000-0000" />
          <label class="req" for="email">회사 이메일</label>
          <div class="inline">
            <input
              class="field"
              id="email"
              type="email"
              v-model="f.email"
              :class="inv(2, f.email)"
              placeholder="name@company.co.kr"
              @input="
                mailOk = false;
                codeOn = false;
              "
            /><button class="btn sm" id="code-send" type="button" :disabled="mailOk || cool > 0" @click="sendCode">
              {{ cool > 0 ? '다시 받기 (' + cool + '초)' : sentCnt ? '다시 받기' : '인증코드 받기' }}
            </button>
          </div>
          <span class="hint"
            >회사 도메인 이메일을 입력해 주세요. 가입 인증과 알림, 아이디·비밀번호 찾기에 쓰입니다.</span
          >
          <label class="req" for="ecode">인증코드</label>
          <div class="inline">
            <input
              class="field"
              id="ecode"
              v-model="code"
              inputmode="numeric"
              maxlength="6"
              placeholder="메일로 받은 6자리"
              :disabled="!codeOn || mailOk"
              style="max-width: 180px"
            /><button class="btn sm" id="code-ok" type="button" :disabled="!codeOn || mailOk" @click="verify">
              확인</button
            ><span class="timer muted" id="ecode-timer">{{ timerTxt }}</span>
          </div>
          <span class="hint" id="ecode-msg" v-html="codeMsg"></span
          ><TestNote v-if="testCode" id="ecode-test" style="grid-column: 1/-1"
            >메일은 실제로 보내지 않습니다. 인증코드: <b class="tcode">{{ testCode }}</b></TestNote
          >
          <div
            class="optsep"
            style="
              grid-column: 1/-1;
              border-top: 1px dashed var(--line);
              margin: 8px 0 0;
              padding-top: 8px;
              font-size: 13px;
              color: #64748b;
            "
          >
            <b>선택 입력</b> · 견적서의 공급받는자 칸에 이름 옆에 표시됩니다.
          </div>
          <label for="mpos">직책</label><input id="mpos" v-model="f.position_nm" placeholder="예: 과장" />
        </div>
        <p class="err">{{ err[2] }}</p>
        <div class="btns end">
          <button class="btn ghost" type="button" @click="step = 1">이전</button
          ><button class="btn primary" type="button" :disabled="busy" @click="submit">가입하기</button>
        </div>
      </section>
      <section v-show="step === 3" class="step panel">
        <div class="center-msg">
          <div class="big">🎉</div>
          <h2>회원가입이 완료되었습니다</h2>
          <p>로그인하면 물질 상세, 금액 확인, 견적서 발급을 이용할 수 있습니다.</p>
          <div class="btns center"><router-link class="btn primary" to="/login">로그인</router-link></div>
        </div>
      </section>
    </div>
  </section>
  <AddrPopup v-if="addr" @close="addr = false" @pick="pick" />
</template>
<script setup>
import { errMsg } from '@/composables/ui';
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import T1 from '@/views/static/signup-terms.html?raw';
import T2 from '@/views/static/signup-privacy.html?raw';
import PwRules from '@/components/PwRules.vue';
import { bizNoWithCheck } from '@/domain/bizno';
import { randomInt } from '@/api/secure/crypto';
import TestNote from '@/components/TestNote.vue';
import AddrPopup from '@/components/AddrPopup.vue';
import AddrPreview from '@/components/AddrPreview.vue';
import { api } from '@/api';
import { pwRules } from '@/api/service/member';
import { readFile } from '@/composables/file';
import { SIZE_NM, escHtml, ymd } from '@/domain/format';
import { COMPANY_KEYS, changedFields } from '@/domain/company';
const step = ref(0),
  a1 = ref(false),
  a2 = ref(false),
  tried = reactive({}),
  err = reactive({}),
  addr = ref(false),
  bizFile = ref(null),
  busy = ref(false);
const f = reactive({
  biz_no: '',
  company_nm: '',
  ceo_nm: '',
  company_size_cd: '',
  zip_cd: '',
  addr1: '',
  addr2: '',
  company_tel_no: '',
  homepage_url: '',
  login_id: '',
  member_nm: '',
  position_nm: '',
  phone_no: '',
  email: ''
});
const pw1 = ref(''),
  pw2 = ref(''),
  idOk = ref(false),
  idMsg = ref(''),
  code = ref(''),
  codeOn = ref(false),
  mailOk = ref(false),
  codeMsg = ref('안전한 가입을 위해 이메일 인증이 필요합니다. [인증코드 받기]를 눌러 주세요.'),
  testCode = ref(''),
  sentCnt = ref(0),
  cool = ref(0),
  expire = ref(0),
  nowT = ref(Date.now());
const sizes = ref([]);
const chk = ref(null),
  bizMode = ref(''),
  bizErr = ref(''),
  addrRef = ref('');
const editMode = computed(() => !!(chk.value && chk.value.exists && bizMode.value === 'edit'));
const showCo = computed(() => !!(chk.value && (!chk.value.exists || editMode.value)));
function useExisting() {
  if (chk.value && chk.value.exists) {
    COMPANY_KEYS.forEach(k => {
      f[k] = chk.value.company[k] || '';
    });
    addrRef.value = '';
    bizFile.value = null;
  }
} // 같은 회사 가입 확인 (FR-10)
function resetBiz() {
  if (chk.value && chk.value.exists)
    COMPANY_KEYS.forEach(k => {
      f[k] = '';
    });
  chk.value = null;
  bizMode.value = '';
  bizErr.value = '';
  addrRef.value = '';
}
// 테스트 버전: 확인 숫자가 맞는 새 번호(보안 난수 9자리 + 확인 숫자) — 운영에서는 TestNote 와 함께 숨김
function sampleBiz() {
  f.biz_no = bizNoWithCheck(String(100000000 + randomInt(900000000)));
  resetBiz();
}
async function checkBiz() {
  bizErr.value = '';
  try {
    const r = await api.checkBizNo({ biz_no: f.biz_no.trim() });
    chk.value = r;
    bizMode.value = '';
    addrRef.value = '';
    if (r.exists)
      COMPANY_KEYS.forEach(k => {
        f[k] = r.company[k] || '';
      });
  } catch (e) {
    chk.value = null;
    bizErr.value = errMsg(e);
  }
}
const pwOk = computed(() => Object.values(pwRules(pw1.value, f.login_id)).every(Boolean));
const inv = (s, v) => ({ invalid: tried[s] && !String(v || '').trim() });
const timerTxt = computed(() => {
  if (mailOk.value || !expire.value) return '';
  const l = Math.max(0, Math.round((expire.value - nowT.value) / 1000));
  return l
    ? '남은 시간 ' + String(Math.floor(l / 60)).padStart(2, '0') + ':' + String(l % 60).padStart(2, '0')
    : '만료됨';
});
let tm;
onMounted(async () => {
  tm = setInterval(() => {
    nowT.value = Date.now();
    cool.value = Math.max(0, Math.round((coolUntil - Date.now()) / 1000));
  }, 1000);
  sizes.value = await api.getCodes('COMPANY_SIZE');
});
onUnmounted(() => clearInterval(tm));
let coolUntil = 0;
function next(s) {
  tried[s] = true;
  err[s] = '';
  if (s === 0 && !(a1.value && a2.value)) {
    err[0] = '필수 항목(*)을 모두 입력하거나 동의해 주세요.';
    return;
  }
  if (s === 1) {
    if (!chk.value) {
      err[1] = '사업자등록번호를 넣고 [가입 확인]을 눌러 주세요.';
      return;
    }
    if (chk.value.exists && !bizMode.value) {
      err[1] = '기존 회사 정보가 맞는지, 변경되었는지 선택해 주세요.';
      return;
    }
    if (
      showCo.value &&
      (['biz_no', 'company_nm', 'ceo_nm', 'company_size_cd', 'zip_cd', 'addr1'].some(k => !String(f[k] || '').trim()) ||
        (!editMode.value && !bizFile.value))
    ) {
      err[1] = '필수 항목(*)을 모두 입력하거나 동의해 주세요.';
      return;
    }
  }
  step.value = s + 1;
  window.scrollTo(0, 0);
}
function pick(a) {
  f.zip_cd = a.zip;
  f.addr1 = a.road;
  f.addr2 = '';
  addrRef.value = a.ref || '';
  addr.value = false;
  setTimeout(() => document.getElementById('addr2').focus(), 0);
}
async function checkId() {
  try {
    const r = await api.checkLoginId({ login_id: f.login_id.trim() });
    idOk.value = r.available;
    idMsg.value = r.available
      ? '사용할 수 있는 아이디입니다.'
      : '이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.';
  } catch (e) {
    idOk.value = false;
    idMsg.value = errMsg(e);
  }
}
async function sendCode() {
  try {
    const r = await api.sendSignupCode({ email: f.email.trim() });
    sentCnt.value = r.count;
    codeOn.value = true;
    code.value = '';
    expire.value = Date.now() + 300000;
    coolUntil = Date.now() + 60000;
    codeMsg.value =
      '<b>' +
      escHtml(f.email) +
      '</b>로 6자리 인증코드를 보내 드렸습니다. 5분 안에 입력해 주세요. (오늘 ' +
      r.count +
      '/5회) 메일이 보이지 않으면 스팸함도 확인해 주세요.';
    testCode.value = r.test_code || '';
  } catch (e) {
    codeMsg.value = '<span class="err">' + escHtml(errMsg(e)) + '</span>';
  }
}
let fails = 0;
async function verify() {
  try {
    await api.verifyCode({ email: f.email.trim(), code: code.value });
    mailOk.value = true;
    codeMsg.value = '<span style="color:#16a34a">✔ 이메일 인증이 완료되었습니다.</span>';
    err[2] = '';
  } catch (e) {
    fails++;
    if (fails >= 5) {
      codeOn.value = false;
      expire.value = 0;
      fails = 0;
      codeMsg.value = '<span class="err">인증코드를 5번 틀렸습니다. 새 인증코드를 받아 주세요.</span>';
    } else codeMsg.value = '<span class="err">' + escHtml(errMsg(e)) + ' (' + fails + '/5회)</span>';
  }
}
async function submit() {
  tried[2] = true;
  err[2] = '';
  if (['login_id', 'member_nm', 'phone_no', 'email'].some(k => !f[k].trim())) {
    err[2] = '필수 항목(*)을 모두 입력하거나 동의해 주세요.';
    return;
  }
  if (!idOk.value) {
    err[2] = '아이디 중복 확인을 해 주세요.';
    return;
  }
  if (!pwOk.value || pw1.value !== pw2.value) {
    err[2] = '비밀번호 규칙을 모두 지키고, 확인 칸에 같은 비밀번호를 입력해 주세요.';
    return;
  }
  if (!mailOk.value) {
    err[2] = '회사 이메일 인증코드를 확인해 주세요.';
    return;
  }
  busy.value = true;
  try {
    const addr2 = [String(f.addr2 || '').trim(), addrRef.value].filter(Boolean).join(' ');
    await api.signup({
      ...f,
      company: changedFields({ ...f, addr2 }, chk.value.company || {}), // 이미 가입된 회사면 고친 항목만
      password: pw1.value,
      code: code.value,
      agree_terms: a1.value,
      agree_privacy: a2.value,
      biz_file: showCo.value && bizFile.value ? await readFile(bizFile.value) : null
    });
    step.value = 3;
    window.scrollTo(0, 0);
  } catch (e) {
    err[2] = errMsg(e);
  } finally {
    busy.value = false;
  }
}
</script>
