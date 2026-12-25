<template>
  <h1>
    구매요청 상세 <span class="tag blue" id="doc">{{ docNo }}</span>
  </h1>
  <template v-if="a">
    <div class="two">
      <div class="panel">
        <h2>발행한 참조권 구매신청서</h2>
        <div class="preview">
          <template v-if="docNo"
            >{{ docNo }}<br /><button class="btn sm" @click="viewDoc">신청서 보기</button>
            <button class="btn sm ghost" @click="pdfDoc">PDF</button></template
          >
        </div>
      </div>
      <div class="panel">
        <h2>고객이 올린 날인본</h2>
        <div class="preview">
          <template v-if="lastUp && a.status_cd !== 'UPLOAD_WAIT'"
            >{{ lastUp.file.file_nm }}<br /><a
              class="btn sm"
              :href="fileUrl(lastUp.file)"
              target="_blank"
              :download="lastUp.file.file_nm"
              >내려받기</a
            ></template
          ><span v-else class="muted" id="no-up">아직 올리지 않았습니다(날인본 대기)</span>
        </div>
      </div>
    </div>
    <div class="two">
      <div class="panel">
        <h2>구매 정보</h2>
        <div id="info">
          <dl class="kv">
            <dt>문서번호</dt>
            <dd>{{ docNo }}</dd>
            <dt>물질</dt>
            <dd>
              <span class="nm1" style="--nmw: 70%" :title="a.product.name_ko">{{ a.product.name_ko }}</span> ({{
                a.product.cas_no
              }})
            </dd>
            <dt>등록 톤수</dt>
            <dd>
              {{ regFullNm(a.reg_cd) }} · {{ bandText({ reg: a.reg_cd, from: a.from_band_no, band: a.band_no }) }}
            </dd>
            <dt>신청서 금액</dt>
            <dd>
              {{ num(a.amount_krw) }}원
              <small class="muted">({{ FORM_NM[a.form_cd] || a.form_cd }} v{{ a.form_version_no }})</small>
            </dd>
            <dt>합계 금액</dt>
            <dd id="bill">
              {{ num(withVat(a.quote.bill_krw)) }}원 <small class="muted">정부수입인지·부가세 포함</small>
            </dd>
            <dt>기준 견적서</dt>
            <dd><QuoteBasis :quote="a.quote" /></dd>
            <dt>업로드일</dt>
            <dd>{{ lastUp && a.status_cd !== 'UPLOAD_WAIT' ? ymdhm(lastUp.reg_dt) : '-' }}</dd>
            <dt>상태</dt>
            <dd>{{ ST[a.status_cd] }}</dd>
            <dt>용도</dt>
            <dd id="use-info">{{ a.use_cnt || 1 }}개 · 소비자 용도 {{ cuText(a.cu_cd === 'O') }}</dd>
            <template v-if="a.reg_cd && a.reg_cd !== 'NEW'"
              ><dt>구매자 구분</dt>
              <dd>{{ a.buyer_type_cd === 'PARTY' ? '당사자' : '당사자가 아닌 공동제출의무자' }}</dd></template
            >
          </dl>
        </div>
      </div>
      <div class="panel">
        <h2>구매자 정보 <small class="muted">(신청 시점)</small></h2>
        <div id="buyer">
          <dl class="kv">
            <dt>상호</dt>
            <dd>{{ a.buyer.co }}</dd>
            <dt>대표자</dt>
            <dd>{{ a.buyer.ceo }}</dd>
            <dt>주소</dt>
            <dd>{{ a.buyer.addr }}</dd>
            <dt>선임번호</dt>
            <dd>{{ a.buyer.no || '-' }}</dd>
            <dt>담당자</dt>
            <dd>{{ a.member && a.member.member_nm }}</dd>
            <dt>연락처</dt>
            <dd>{{ a.member && a.member.phone_no }}</dd>
            <dt>이메일</dt>
            <dd>{{ a.member && a.member.email }}</dd>
          </dl>
          <p class="muted" style="font-size: 12px">신청 시점 정보로 따로 저장되어 회원이 탈퇴해도 남습니다.</p>
        </div>
      </div>
    </div>
    <div class="panel">
      <h2>실무 담당자 <small class="muted">(물질별로 같은 담당자)</small></h2>
      <div class="inline" style="max-width: 420px">
        <select class="field" id="owner" v-model="owner" :disabled="!lead">
          <option v-if="!a.owner_admin_id" :value="null">지정 안 됨</option>
          <option v-for="x in admins" :key="x.admin_id" :value="x.admin_id">{{ x.admin_nm }}</option></select
        ><button class="btn primary" id="owner-save" :disabled="!lead" @click="save">변경 저장</button>
      </div>
      <p class="muted" id="owner-note" style="font-size: 13px">
        {{
          lead
            ? '바꾸면 이 물질의 담당자가 바뀌고, 이 물질의 다른 구매요청에도 함께 적용됩니다.'
            : '물질에 지정된 담당자입니다. 변경은 본부장·팀장 권한이 필요한 기능입니다.'
        }}
      </p>
    </div>
  </template>
  <div class="btns"><router-link class="btn" to="/admin/requests">목록</router-link></div>
  <Modal v-if="docHtml" title="발행한 참조권 구매신청서 (A4)" wide a4 @close="docHtml = ''"
    ><div v-html="docHtml"></div
  ></Modal>
  <OwnerConfirm v-if="ownerChange" :change="ownerChange" @close="ownerChange = null" @done="ownerChanged" />
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useTabTitle } from '@/composables/adminTabs';
import Modal from '@/components/Modal.vue';
import OwnerConfirm from '@/components/OwnerConfirm.vue';
import QuoteBasis from '@/components/QuoteBasis.vue';
import { api, fileUrl } from '@/api';
import { run, toast } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { docsFor } from '@/composables/docs';
import { savePdf } from '@/domain/docs';
import { saveServerPdf } from '@/composables/file';
import { usesServer } from '@/config';
import { FORM_NM } from '@/composables/admin';
import { bandText, cuText, regFullNm } from '@/domain/order';
import { num, withVat, ymdhm, docFileName, docCompany, REQ_ST_NM as ST } from '@/domain/format';
const { lead } = useAdmin();
const route = useRoute();
const setTab = useTabTitle();
/* 탭 이름 뒤에 문서번호 (FR-77) */ const a = ref(null),
  admins = ref([]),
  owner = ref(null),
  ownerChange = ref(null),
  docHtml = ref('');
const lastUp = computed(() => (a.value ? a.value.uploads[a.value.uploads.length - 1] : null));
// 보여 줄 신청서: 날인본 대기면 최근 발행본, 그 밖에는 날인본을 올릴 때의 문서 (12-20)
const docNo = computed(() => {
  if (!a.value) return '';
  const d = a.value.docs[a.value.docs.length - 1];
  return a.value.status_cd === 'UPLOAD_WAIT' || !lastUp.value ? (d ? d.doc_no : '') : lastUp.value.doc_no;
});
async function load() {
  a.value = await api.getApplication({ app_id: route.params.id });
  admins.value = await api.listAdmins();
  owner.value = a.value.owner_admin_id || null;
  setTab(docNo.value);
}
async function save() {
  const admin = admins.value.find(x => x.admin_id === owner.value);
  if (!admin || owner.value === a.value.owner_admin_id) {
    toast(admin ? '이미 이 물질의 담당자로 지정되어 있습니다.' : '담당자를 선택해 주세요.');
    return;
  }
  const info = await run(() => api.getRequestOwner({ app_id: a.value.app_id }));
  ownerChange.value = { ...info, app_id: a.value.app_id, admin_id: admin.admin_id, new_nm: admin.admin_nm };
}
async function ownerChanged() {
  ownerChange.value = null;
  await load();
}
async function render() {
  const d = await api.getApplicationDoc({ doc_no: docNo.value });
  const D = await docsFor(d.snapshot);
  return { html: D.fullApp(d.snapshot.products[0], d.snapshot.st, d.doc_no), d };
}
/** 서버가 만든 PDF의 쪽 그림 (구매자가 받은 것과 같은 모양) */
async function serverPages() {
  const { pages } = await run(() => api.getDocPages({ doc_no: docNo.value }));
  return pages.map(png => '<img class="doc-page" alt="" src="data:image/png;base64,' + png + '">').join('');
}
async function viewDoc() {
  if (usesServer()) {
    docHtml.value = await serverPages();
    return;
  }
  docHtml.value = (await render()).html;
}
async function pdfDoc() {
  if (usesServer()) {
    await run(() => saveServerPdf('/application-docs/' + docNo.value + '/pdf'));
    return;
  }
  const { html, d } = await render();
  const box = document.createElement('div');
  box.className = 'pdf-stage';
  box.innerHTML = html;
  document.body.appendChild(box);
  await savePdf(
    box.firstChild,
    docFileName('참조권 구매신청서', { co: docCompany(d.snapshot), cas: d.snapshot.products[0].cas }, d.doc_no),
    true
  );
  box.remove();
}
onMounted(load);
</script>
<style scoped>
/* 위쪽 신청서·날인본 상자: 파일 이름과 버튼만 있으니 낮게 */
.preview {
  min-height: 0;
  padding: 6px 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 8px;
}
.preview br {
  display: none;
} /* 이름과 버튼을 한 줄로 */
:deep(.doc-page) {
  display: block;
  width: 100%;
  margin-bottom: 12px;
  border: 1px solid var(--line);
}
</style>
