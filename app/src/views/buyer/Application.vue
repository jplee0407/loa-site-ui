<template>
  <section class="page"><div class="wrap">
    <h1>참조권 구매신청서 작성 <small>물질마다 한 장</small></h1>
    <div class="note">파란 밑줄 칸과 체크 항목만 입력할 수 있고 나머지 문구는 고칠 수 없습니다. 회원 정보로 미리 채웠습니다. <b>*필수</b> 칸이 비어 있으면 PDF가 발급되지 않습니다. 적용 양식: <b id="tpl">{{ m ? D.template(m) + ' · 워터마크 ' + D.watermark(m) : '' }}</b></div>
    <div id="app" ref="appEl" @change="read(true)" @input="read(true)">
      <div v-if="m" class="panel"><h2>{{ m.name }} <small class="muted">{{ m.en }} · CAS No. {{ m.cas }}</small></h2>
        <h3 class="center" style="margin:6px 0">&lt; 구매 동의사항 &gt;</h3><p class="muted" style="font-size:13px;margin:0 0 8px">견적 카트에서 고른 값으로 미리 체크했습니다. 바꾸면 금액이 다시 계산됩니다. 시험자료 참조권은 1개 구간만 고릅니다.</p>
        <div class="grid-wrap"><table class="grid agree" id="agree"><thead><tr><th>구매항목</th><th></th><th>등록 톤수구간</th><th class="right">비용</th><th class="center">구매동의</th></tr></thead><tbody v-html="rowsHtml"></tbody><tfoot><tr><th colspan="3" class="right">이번 신청 금액 합계 <small class="muted">(구매 동의 항목, 부가세 별도)</small></th><th class="right" colspan="2" id="appsum" v-html="sum"></th></tr></tfoot></table></div>
        <table class="grid buyer" style="margin-top:12px"><tr><th style="width:26%">{{ m.kcia ? '규약당사자' : '협약당사자' }}가 아닌<br>공동제출의무자<br>&lt;참조권 구매자&gt;</th><td>
          <div class="bline">업체명 : <input class="field" data-req data-k="co" v-model="st.b.co" :class="{ invalid: tried && !st.b.co.trim() }" aria-label="업체명"></div>
          <div class="bline">선임번호(해당 시) : <input class="field" data-k="no" v-model="st.b.no" placeholder="선택" aria-label="선임번호"></div>
          <div class="bline">주 소 : <input class="field wide" data-req data-k="addr" v-model="st.b.addr" :class="{ invalid: tried && !st.b.addr.trim() }" aria-label="주소"></div>
          <div class="bline">대표이사 : <input class="field" data-req data-k="ceo" v-model="st.b.ceo" :class="{ invalid: tried && !st.b.ceo.trim() }" aria-label="대표이사"> (인)</div>
          <div class="bline">계약일 : <input class="field" type="date" data-req data-k="date" v-model="st.b.date" aria-label="계약일"></div><small class="muted">회원가입 정보로 미리 채웠고 고칠 수 있습니다.</small></td></tr></table></div>
    </div>
    <p id="app-msg" class="err" style="margin-top:10px">{{ msg }}</p>
    <div class="btns end" style="margin-top:10px"><router-link class="btn ghost" to="/cart">견적 카트</router-link><button class="btn primary" id="save" :disabled="busy" @click="save">저장</button><button class="btn" id="preview" :disabled="dirty" @click="preview = true">미리보기</button><button class="btn" id="pdf" :disabled="dirty || busy" @click="download">PDF 다운로드</button></div>
    <p class="muted right" id="savemsg" style="font-size:13px;margin:6px 0 0">{{ dirty ? (appId ? '바뀐 내용이 있습니다. 다시 저장해야 미리보기와 PDF 다운로드를 할 수 있습니다.' : '저장하면 미리보기와 PDF 다운로드를 할 수 있습니다.') : '저장했습니다. 미리보기로 확인하고 PDF로 내려받을 수 있습니다.' }}</p>
    <div class="panel" style="margin-top:16px"><h2>발급 이력 <small class="muted">다운로드할 때마다 새 문서번호</small></h2><ul class="timeline" id="issued"><li v-if="!issued.length" class="muted">아직 내려받은 신청서가 없습니다.</li><li v-for="x in issued" :key="x.doc_no"><b>{{ x.doc_no }}</b> · {{ ymdhm(x.issue_dt) }} 다운로드 · {{ D && m ? D.template(m) : '' }}</li></ul></div>
  </div></section>
  <Modal v-if="preview" :title="'미리보기 – ' + D.template(m) + ' · 워터마크 ' + D.watermark(m) + ' (A4)'" wide a4 @close="preview = false"><div v-html="previewHtml"></div>
    <template #foot><button class="btn ghost" @click="preview = false">닫기</button><button class="btn primary" @click="preview = false; download()">PDF 다운로드</button></template></Modal>
  <Modal v-if="dlDone" title="PDF를 내려받았습니다" @close="dlDone = null"><p>문서번호 <b>{{ dlDone }}</b>로 A4 참조권 구매신청서 PDF를 만들었습니다. 양식: <b>{{ D.template(m) }}</b>, 워터마크: <b>{{ D.watermark(m) }}</b></p><p>출력해 날인한 뒤 <b>[날인본 업로드]</b>로 올리거나, 나중에 <b>마이페이지 구매목록</b>에서 올릴 수 있습니다. 다시 내려받으면 새 문서번호가 붙습니다.</p>
    <template #foot><button class="btn ghost" @click="dlDone = null">나중에 올리기</button><button class="btn primary" @click="upOpen = dlDone; dlDone = null">날인본 업로드</button></template></Modal>
  <UploadModal v-if="upOpen" :app-id="appId" :doc-no="upOpen" :name="m.name" :band="BANDS[st.band]" @close="upOpen = null" @done="upOpen = null; upDone = true" />
  <UploadDone v-if="upDone" @close="upDone = false" />
</template>
<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'; import { useRoute } from 'vue-router';
import Modal from '@/components/Modal.vue'; import UploadModal from '@/components/UploadModal.vue'; import UploadDone from '@/components/UploadDone.vue';
import { api } from '@/api'; import { run, toast } from '@/composables/ui'; import { docs, savePdf } from '@/domain/docs'; import { docsFor } from '@/composables/docs'; import { BANDS, num, ymdhm } from '@/domain/format';
const route = useRoute();
const appEl = ref(null), m = ref(null), D = ref(null), st = reactive({ band: 0, cu: '', opt: { doc: false, exp: false, risk: false }, b: { co: '', no: '', addr: '', ceo: '', date: new Date().toISOString().slice(0, 10) } });
const rowsHtml = ref(''), sum = ref(''), msg = ref(''), tried = ref(false), dirty = ref(true), busy = ref(false), appId = ref(null), cartId = ref(null), issued = ref([]), preview = ref(false), dlDone = ref(null), upOpen = ref(null), upDone = ref(false);
const previewHtml = computed(() => (preview.value ? D.value.fullApp(m.value, JSON.parse(JSON.stringify(st)), '') : ''));
function draw() { rowsHtml.value = D.value.agreeRows(m.value, st, true); }
function read(markDirty) {
  const el = appEl.value; if (!el || !m.value) return;
  const r = el.querySelector('input[name=ag-band]:checked'); const nb = r ? +r.value : st.band; const bandChanged = nb !== st.band; st.band = nb;
  const risk = el.querySelector('input[name=ag-risk]'); if (risk) { if (st.band >= 1 && risk.disabled) risk.checked = true; risk.disabled = st.band < 1; if (st.band < 1) risk.checked = false; }
  st.opt = { doc: !!(el.querySelector('input[name=ag-doc]') || {}).checked, exp: !!(el.querySelector('input[name=ag-exp]') || {}).checked, risk: st.band >= 1 && !!(risk && risk.checked) };
  const cu = el.querySelector('input[name=ag-cu]:checked'); st.cu = cu ? cu.value : '';
  const c = D.value.calc(m.value, st.band, { ...st.opt, noStamp: true });
  sum.value = (c.eur ? '약 ' : '') + num(c.krw) + '원' + (c.alpha ? ' + α' : '') + (c.eur ? '<br><small class="muted">고정 환율 환산(테스트)</small>' : '');
  if (markDirty) dirty.value = true;
}
onMounted(async () => {
  const data = await api.loadDocData({}); D.value = await docsFor(data);
  let pid, opt = {};
  if (route.query.cart) { const c = (await api.listCart()).find(x => x.cart_item_id === +route.query.cart); if (c) { cartId.value = c.cart_item_id; pid = c.product_id; st.band = c.band_no; opt = { doc: c.opt_doc_yn === 'Y', exp: c.opt_exp_yn === 'Y' }; } }
  if (route.query.app) { const a = await api.getApplication({ app_id: route.query.app }); appId.value = a.app_id; pid = a.product_id; st.band = a.band_no; opt = a.opt; st.cu = a.cu_cd; Object.assign(st.b, a.buyer); issued.value = a.docs.slice().reverse(); dirty.value = a.status_cd === 'CANCELED'; }
  if (!pid) { msg.value = '견적 카트에서 신청서를 작성할 물질을 골라 주세요.'; return; }
  m.value = data.products.find(p => p.id === pid);
  st.opt = { doc: !!opt.doc, exp: !!opt.exp, risk: st.band >= 1 && opt.risk !== false };
  if (!route.query.app) { const me = data.ME; st.b.co = me.company; st.b.addr = me.addr; st.b.ceo = me.ceo; }
  draw(); await nextTick(); read(false);
});
function check() { tried.value = true; const bad = ['co', 'addr', 'ceo', 'date'].filter(k => !String(st.b[k] || '').trim()).length; const cp = appEl.value.querySelector('.cu-pick'); if (cp) cp.classList.toggle('invalid', !st.cu);
  msg.value = (bad ? '필수 항목 ' + bad + '개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요. ' : '') + (!st.cu ? '소비자용도 유무(O/X)를 골라 주세요.' : ''); return !bad && !!st.cu; }
async function save() { read(false); if (!check()) return; busy.value = true; try { const r = await run(() => api.saveApplication({ app_id: appId.value, cart_item_id: cartId.value, product_id: m.value.id, band: st.band, opt: st.opt, cu: st.cu, buyer: st.b }), '저장했습니다.'); appId.value = r.app_id; dirty.value = false; } finally { busy.value = false; } }
async function download() {
  busy.value = true;
  try { const r = await run(() => api.issueApplicationDoc({ app_id: appId.value })); const DD = await docsFor(r.snapshot); const mm = r.snapshot.products[0];
    const box = document.createElement('div'); box.className = 'pdf-stage'; box.innerHTML = DD.fullApp(mm, r.snapshot.st, r.doc_no); document.body.appendChild(box);
    await savePdf(box.firstChild, '참조권 구매신청서_' + mm.cas + '_' + r.doc_no + '.pdf', true); setTimeout(() => box.remove(), 3000);
    issued.value.unshift({ doc_no: r.doc_no, issue_dt: new Date().toISOString() }); dlDone.value = r.doc_no;
  } finally { busy.value = false; }
}
</script>
