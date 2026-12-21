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
            ><input id="mi-email" v-model="me.email" /><label>회사 대표전화</label
            ><input v-tel id="mi-ctel" v-model="me.company_tel_no" placeholder="선택" /><label>회사 홈페이지</label
            ><input id="mi-url" v-model="me.homepage_url" placeholder="선택" />
          </div>
          <p class="muted" style="font-size: 12px; margin: 8px 0 0">
            직책·대표전화·홈페이지는 견적서 공급받는자 칸에 들어갑니다. 비워 두면 '-'로 표시됩니다.
          </p>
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
      <div v-if="me" class="panel">
        <h2>기업 정보</h2>
        <dl class="kv">
          <dt>업체명</dt>
          <dd>{{ me.company_nm }}</dd>
          <dt>사업자등록번호</dt>
          <dd>{{ me.biz_no }}</dd>
          <dt>대표자</dt>
          <dd>{{ me.ceo_nm }}</dd>
          <dt>기업 구분</dt>
          <dd>{{ SIZE_NM[me.company_size_cd] }}</dd>
          <dt>사업장 주소</dt>
          <dd>{{ me.zip_cd }} {{ me.addr1 }} {{ me.addr2 }}</dd>
          <dt>사업자등록증</dt>
          <dd>
            <a v-if="biz" :href="fileUrl(biz)" target="_blank">{{ biz.file_nm }}</a><span v-else class="muted"
              >없음</span
            >
          </dd>
        </dl>
        <p class="muted" style="font-size: 13px">기업 정보 변경은 담당자에게 요청해 주세요.</p>
      </div>
      <div class="btns end">
        <button class="btn danger" id="withdraw" type="button" @click="wd = true">회원 탈퇴</button>
      </div>
    </div>
  </section>
  <Modal v-if="wd" title="회원 탈퇴" @close="wd = false"
    ><p>탈퇴하면 로그인할 수 없으며 이름·이메일·휴대폰 번호가 바로 삭제됩니다. 신청 기록은 법령에 따라 보관됩니다.</p>
    <label class="check"><input type="checkbox" id="wd-ok" v-model="wdOk" /> 위 내용을 확인했습니다.</label>
    <template #foot
      ><button class="btn ghost" @click="wd = false">취소</button
      ><button class="btn danger" data-ok @click="withdraw">탈퇴하기</button></template
    ></Modal
  >
</template>
<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import Modal from '@/components/Modal.vue';
import PwRules from '@/components/PwRules.vue';
import { api, fileUrl } from '@/api';
import { pwRules } from '@/api/service/member';
import { run, toast, errMsg } from '@/composables/ui';
import { refreshSession } from '@/composables/session';
import { SIZE_NM } from '@/domain/format';
const router = useRouter();
const me = ref(null),
  biz = ref(null),
  pw0 = ref(''),
  pw1 = ref(''),
  pw2 = ref(''),
  pwerr = ref(''),
  wd = ref(false),
  wdOk = ref(false);
onMounted(async () => {
  me.value = await api.getMyInfo();
  if (me.value.biz_file_id) biz.value = await api.getFile({ file_id: me.value.biz_file_id });
});
async function save() {
  await run(
    () =>
      api.updateMyInfo({
        member_nm: me.value.member_nm,
        position_nm: me.value.position_nm || '',
        phone_no: me.value.phone_no,
        email: me.value.email,
        company_tel_no: me.value.company_tel_no || '',
        homepage_url: me.value.homepage_url || ''
      }),
    '저장했습니다.'
  );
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
async function withdraw() {
  if (!wdOk.value) {
    toast('안내 사항을 확인하고 확인란에 체크해 주세요.');
    return;
  }
  await run(() => api.withdraw({}));
  await refreshSession();
  router.push('/');
}
</script>
