<template>
  <h1>{{ SYS ? '시스템 메일 이력' : '업무메일 이력' }}</h1>
  <p class="muted" style="margin: -8px 0 12px; font-size: 14px" id="mail-help">
    {{
      SYS
        ? 'LOAHUB 시스템이 보낸 인증코드·계정 잠금·아이디 찾기·비밀번호 재설정·임시비번발행·환율 수신 실패·백업 실패·메일 발송 실패 메일입니다. 업무 메일은 판매 관리 > 업무메일 이력에서 봅니다.'
        : '구매자 문의·날인본 업로드·접수 안내·취소·담당자 지정 때 보낸 업무 메일입니다. 인증코드 같은 시스템 메일은 시스템 관리 > 시스템 메일 이력에서 봅니다.'
    }}
  </p>
  <div id="g">
    <AgList
      :cols="cols"
      :rows="list"
      pager
      :filter="flt"
      :query="{ kind: k, status: result }"
      row-key="mail_id"
      date-key="reg_dt"
      find-ph="제목·요청자·받는 사람 찾기"
    >
      <template #tools
        ><select class="field" id="f-k" v-model="k">
          <option value="">구분 전체</option>
          <option v-for="c in kinds" :key="c" :value="c">{{ KIND[c] || c }}</option>
        </select>
        <select class="field" id="f-result" v-model="result" aria-label="결과">
          <option value="">결과 전체</option>
          <option value="SENT">보냄</option>
          <option value="FAIL">실패</option>
        </select></template
      >
      <template #c1="{ row }"
        ><span class="tag" :class="resultOf(row).cls">{{ resultOf(row).t }}</span></template
      >
      <template #c2="{ row }"
        ><span class="tag" :class="SYS ? '' : 'blue'">{{ KIND[row.mail_kind_cd] || row.mail_kind_cd }}</span></template
      >
      <template #c3="{ row }"
        ><span :class="{ muted: row.req_type_cd === 'SYSTEM' }">{{ row.req_nm }}</span></template
      >
      <template #c5="{ row }"
        ><button class="link nm1 mail-subj" :title="row.subject" @click="v = row">{{ row.subject }}</button></template
      >
      <template #c4="{ row }"
        ><span class="nm1 mail-to" :title="row.to_addr">{{ row.to_addr }}</span></template
      >
      <template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template></AgList
    >
  </div>
  <Modal v-if="v" title="메일 보기" wide @close="v = null"
    ><div class="mail-view">
      <p class="mv-subj">{{ v.subject }}</p>
      <dl class="mv-meta">
        <dt>요청자</dt>
        <dd>{{ v.req_nm }}</dd>
        <dt>받는 사람</dt>
        <dd>{{ v.to_addr }}</dd>
        <dt>보낸 일시</dt>
        <dd>{{ ymdhm(v.reg_dt) }}</dd>
        <dt>결과</dt>
        <dd id="mail-result">
          <span class="tag" :class="resultOf(v).cls">{{ resultOf(v).t }}</span><span
            v-if="v.fail_reason"
            class="err mv-reason"
            >{{ v.fail_reason }}</span
          >
        </dd>
      </dl>
      <p v-if="failed && v.mail_kind_cd === 'FX_FAIL'" class="muted mv-guide">
        이 메일은 다시 보내지 않습니다. 기준정보 관리 > 환율 설정에서 지금 환율을 확인해 주세요.
      </p>
      <p v-else-if="failed && v.mail_kind_cd === 'BACKUP_FAIL'" class="muted mv-guide">
        이 메일은 다시 보내지 않습니다. IT부문에 서버의 백업 상태를 확인해 달라고 알려 주세요.
      </p>
      <p v-else-if="failed && v.mail_kind_cd === 'MAIL_FAIL'" class="muted mv-guide">
        이 메일은 다시 보내지 않습니다. IT부문에 메일 서버를 확인해 달라고 알려 주세요.
      </p>
      <p v-else-if="failed && SYS" class="muted mv-guide">
        인증코드와 임시 비밀번호는 보안을 위해 저장하지 않으므로 다시 보낼 수 없습니다. 받는 분이 화면에서 다시 요청해야
        합니다.
      </p>
      <div class="note mv-body" v-html="linkify(v.body)"></div>
    </div>
    <template #foot
      ><button v-if="failed && !SYS" class="btn" id="mail-again" type="button" :disabled="busy" @click="resend">
        다시 보내기</button
      ><button class="btn primary" @click="v = null">닫기</button></template
    ></Modal
  >
</template>
<script setup>
import { escHtml } from '@/domain/format';
// 본문의 주소(http/https)는 눌러서 열 수 있게. 먼저 escHtml 로 글자를 안전하게 바꾼 뒤 주소만 링크로 (NFR 보안)
const linkify = t =>
  escHtml(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
// 메일 이력 (FR-50). 2026-12-21: 두 화면으로 나눔 — /admin/mails = 업무메일 이력(SCR-A-09, 판매 관리 메뉴), /admin/sys-mails = 시스템 메일(SCR-A-09-1, 시스템 관리 메뉴)
// 2026-12-20: 요청자 칸, 공통 기간 조회, 긴 제목 한 줄
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { ymdhm } from '@/domain/format';
const KIND = {
  INQUIRY: '문의',
  UPLOAD: '날인본 업로드',
  RECEIPT: '접수 안내',
  CANCEL: '취소',
  OWNER_CHANGE: '담당자 지정',
  FX_FAIL: '환율 수신 실패',
  BACKUP_FAIL: '백업 실패',
  MAIL_FAIL: '메일 발송 실패',
  AUTH_CODE: '인증코드',
  ACCOUNT_LOCK: '계정 잠금',
  FIND_ID: '아이디 찾기',
  RESET_PWD: '비밀번호 재설정',
  TEMP_PWD: '임시비번발행'
};
// 보낸 결과 (12-25)
const RESULT = {
  SENT: { t: '보냄', cls: 'ok' },
  FAIL: { t: '실패', cls: 'no' },
  WAIT: { t: '보내는 중', cls: 'blue' },
  RECORDED: { t: '기록만', cls: '' }
};
const resultOf = r => RESULT[r.send_status_cd] || RESULT.RECORDED;
const SYS = useRoute().path.endsWith('/sys-mails'); // 탭마다 화면을 따로 보관하므로 처음 열린 주소로 정함
const BIZ_K = ['INQUIRY', 'UPLOAD', 'RECEIPT', 'CANCEL', 'OWNER_CHANGE'],
  SYS_K = ['AUTH_CODE', 'ACCOUNT_LOCK', 'FIND_ID', 'RESET_PWD', 'TEMP_PWD', 'FX_FAIL', 'BACKUP_FAIL', 'MAIL_FAIL'];
// 칸 순서 (12-25): 보낸 일시, 결과, 구분, 요청자, 받는 사람, 제목
const cols = [
  { key: 'reg_dt', label: '보낸 일시' },
  { key: 'send_status_cd', label: '결과', v: r => resultOf(r).t },
  { key: 'mail_kind_cd', label: '구분', v: r => KIND[r.mail_kind_cd] || r.mail_kind_cd },
  { key: 'req_nm', label: '요청자' },
  { key: 'to_addr', label: '받는 사람' },
  { key: 'subject', label: '제목' }
];
const list = ref([]),
  k = ref(''),
  result = ref(''),
  busy = ref(false),
  v = ref(null);
const kinds = SYS ? SYS_K : BIZ_K;
const failed = computed(() => !!v.value && v.value.send_status_cd === 'FAIL');
const flt = r => (!k.value || r.mail_kind_cd === k.value) && (!result.value || r.send_status_cd === result.value);
async function load() {
  list.value = await api.listMails({ group: SYS ? 'SYS' : 'BIZ' });
}
async function resend() {
  busy.value = true;
  try {
    await run(
      () => api.resendMail({ mail_id: v.value.mail_id }),
      '다시 보내고 있습니다. 잠시 후 목록에서 결과를 확인해 주세요.'
    );
    v.value = null;
    await load();
    setTimeout(load, 4000); // 보낸 결과가 나올 즈음 한 번 더 읽는다
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<style scoped>
.mail-subj {
  display: inline-block;
  max-width: 560px;
  text-align: left;
  vertical-align: middle;
}
.mail-to {
  display: inline-block;
  max-width: 220px;
  vertical-align: middle;
}
.mail-view {
  overflow-wrap: anywhere;
}
.mv-subj {
  font-weight: 700;
  font-size: 16px;
  margin: 0 0 10px;
  line-height: 1.45;
}
.mv-meta {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: 4px 10px;
  margin: 0 0 12px;
  font-size: 13px;
}
.mv-meta dt {
  color: var(--muted);
}
.mv-meta dd {
  margin: 0;
}
.mv-reason {
  margin-left: 8px;
}
.mv-guide {
  margin: 0 0 10px;
  font-size: 13px;
}
.mv-body {
  white-space: pre-line;
  margin: 0;
}
</style>
