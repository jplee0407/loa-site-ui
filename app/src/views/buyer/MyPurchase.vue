<template>
  <section class="page">
    <div class="wrap">
      <h1>구매건 자세히 보기</h1>
      <div v-if="a" class="two">
        <div class="panel">
          <h2>구매 정보</h2>
          <div id="pinfo">
            <dl class="kv">
              <dt>구매건 ID</dt>
              <dd>{{ a.app_id }}</dd>
              <dt>문서번호</dt>
              <dd>{{ lastDoc ? lastDoc.doc_no : '(PDF 발급 전)' }}</dd>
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
              <dt>용도</dt>
              <dd>{{ a.use_cnt || 1 }}개 · 소비자 용도 {{ cuText(a.cu_cd === 'O') }}</dd>
              <dt>신청서 금액</dt>
              <dd>{{ num(a.amount_krw) }}원 <small class="muted">부가세·정부수입인지 별도</small></dd>
              <dt>합계 금액</dt>
              <dd id="bill">
                {{ num(withVat(a.quote.bill_krw)) }}원 <small class="muted">정부수입인지·부가세 포함</small>
              </dd>
              <dt>기준 견적서</dt>
              <dd><QuoteBasis :quote="a.quote" /></dd>
              <dt>상태</dt>
              <dd>
                <span class="tag" :class="stCls(a.status_cd)">{{ ST[a.status_cd] }}</span>
              </dd>
              <dt>올린 날인본</dt>
              <dd id="fname">
                <a
                  v-if="curUp"
                  :href="fileUrl(curUp.file)"
                  :download="curUp.file.file_nm"
                  target="_blank"
                  id="fdown"
                  title="내려받기"
                  >⬇ {{ curUp.file.file_nm }}</a
                ><span v-else class="muted">아직 올리지 않음</span>
              </dd>
            </dl>
          </div>
          <div class="btns">
            <button
              v-if="a.status_cd !== 'CANCELED'"
              class="btn danger"
              id="cancel"
              type="button"
              @click="cancelAsk = true"
            >
              구매신청 취소</button
            ><router-link v-if="a.status_cd !== 'RECEIVED'" class="btn ghost" :to="'/application?app=' + a.app_id">{{
              a.status_cd === 'CANCELED' ? '새 구매건으로 다시 작성' : '신청서 보기·다시 내려받기'
            }}</router-link>
          </div>
        </div>
        <div>
          <div v-if="a.status_cd !== 'CANCELED' && !curUp" class="panel" id="upload-area">
            <h2>날인본 업로드</h2>
            <p class="muted" style="font-size: 14px">
              신청서를 출력·날인한 뒤 스캔본(PDF·JPG)을 올려 주세요. 이후 절차는 담당자가 안내해 드립니다.
            </p>
            <form id="upform" class="inline" @submit.prevent="upload">
              <input
                type="file"
                v-file
                name="file"
                accept=".pdf,.jpg,.png"
                @change="file = $event.target.files[0]"
              /><button class="btn primary" :disabled="busy">업로드</button>
            </form>
            <p id="upmsg" class="err">{{ upmsg }}</p>
          </div>
          <div v-if="a.status_cd === 'RECEIVED'" class="panel" id="after-panel">
            <h2>이후 절차</h2>
            <AfterSteps :amount="a.quote.bill_krw" />
          </div>
          <div class="panel">
            <h2>이력</h2>
            <ul class="timeline" id="hist">
              <li v-for="(h, i) in hist" :key="i">{{ h }}</li>
            </ul>
          </div>
        </div>
      </div>
      <p class="btn-row"><router-link class="btn" to="/mypage">구매목록</router-link></p>
    </div>
  </section>
  <UploadDone v-if="done" :amount="a ? a.quote.bill_krw : null" @close="done = false" />
  <Modal v-if="cancelAsk" title="구매신청을 취소할까요?" @close="cancelAsk = false"
    ><p v-if="curUp">담당자에게 취소 메일이 가며, 다시 작성하면 새 구매건이 됩니다.</p>
    <p v-else>접수 전이라 담당자에게는 알리지 않으며, 다시 작성하면 새 구매건이 됩니다.</p>
    <template #foot
      ><button class="btn ghost" @click="cancelAsk = false">아니요</button
      ><button class="btn danger" data-ok @click="cancel">취소하기</button></template
    ></Modal
  >
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import Modal from '@/components/Modal.vue';
import UploadDone from '@/components/UploadDone.vue';
import AfterSteps from '@/components/AfterSteps.vue';
import QuoteBasis from '@/components/QuoteBasis.vue';
import { api, fileUrl } from '@/api';
import { run, errMsg } from '@/composables/ui';
import { readFile } from '@/composables/file';
import { bandText, cuText, regFullNm } from '@/domain/order';
import { num, withVat, ymdhm, BUY_ST_NM as ST, buyStCls as stCls } from '@/domain/format';
const route = useRoute();
const a = ref(null),
  file = ref(null),
  upmsg = ref(''),
  busy = ref(false),
  done = ref(false),
  cancelAsk = ref(false);
const lastDoc = computed(() => (a.value ? a.value.docs[a.value.docs.length - 1] : null));
const curUp = computed(() => (a.value ? a.value.uploads.filter(u => u.cancel_yn === 'N').pop() : null));
const hist = computed(() => {
  if (!a.value) return [];
  const h = [ymdhm(a.value.reg_dt) + ' 참조권 구매신청서 저장'];
  a.value.docs.forEach(d => h.push(ymdhm(d.issue_dt) + ' 참조권 구매신청서 PDF 발급 (' + d.doc_no + ')'));
  a.value.uploads.forEach(u => {
    h.push(ymdhm(u.reg_dt) + ' 날인본 업로드 (' + u.file.file_nm + ') · K-REACH 대표 메일로 알림');
    if (u.cancel_yn === 'Y') h.push(ymdhm(u.cancel_dt) + ' 구매자 취소 · 취소 메일 발송');
  });
  if (
    a.value.status_cd === 'CANCELED' &&
    a.value.cancel_dt &&
    !a.value.uploads.some(u => u.cancel_dt && Math.abs(new Date(u.cancel_dt) - new Date(a.value.cancel_dt)) < 60000)
  )
    h.push(ymdhm(a.value.cancel_dt) + ' 구매자 취소 (날인본 업로드 전)');
  return h.sort().reverse();
});
async function load() {
  a.value = await api.getApplication({ app_id: route.params.id });
}
async function upload() {
  if (!file.value) {
    upmsg.value = '날인한 스캔본 파일을 선택해 주세요.';
    return;
  }
  busy.value = true;
  try {
    await api.uploadSigned({ app_id: a.value.app_id, file: await readFile(file.value) });
    upmsg.value = '';
    done.value = true;
    await load();
  } catch (e) {
    upmsg.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
async function cancel() {
  cancelAsk.value = false;
  await run(
    () => api.cancelApplication({ app_id: a.value.app_id }),
    '신청이 취소되었습니다. 다시 신청하려면 [새 구매건으로 다시 작성]을 눌러 주세요.'
  );
  await load();
}
onMounted(load);
</script>
