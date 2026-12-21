<template>
  <section class="page">
    <div class="wrap">
      <h1>참조권 구매신청서 작성 <small>물질마다 한 장</small></h1>
      <div class="note app-guide">
        <ul>
          <li><span class="ag-k">입력</span><span>파란 밑줄 칸·체크 항목만 입력 (회원 정보로 미리 채움)</span></li>
          <li>
            <span class="ag-k">필수</span><span><b>*필수</b> 칸이 비면 PDF 발급 불가</span>
          </li>
          <li>
            <span class="ag-k">적용 양식</span
            ><b id="tpl">{{ m ? D.template(m) + ' · 워터마크 ' + D.watermark(m) : '' }}</b>
          </li>
        </ul>
      </div>
      <div
        v-if="m && qinfo"
        id="quote-basis"
        class="panel"
        :style="qok ? 'background:#f0f9ff;border-color:#bae6fd' : 'background:#fff7ed;border-color:#fdba74'"
        style="margin-bottom: 12px"
      >
        <template v-if="qok"
          ><div class="qb-line">
            <span class="qb-k">금액 기준 견적서</span><b id="qb-no">{{ qinfo.quote_no }}</b
            ><span class="qb-sep">발급 {{ qinfo.issue_dt.slice(0, 10) }}</span
            ><span class="qb-sep"
              >견적유효기간 <b>{{ qinfo.until }}까지</b></span
            >
          </div>
          <div class="qb-sub">유효기간 안에는 가격이 바뀌어도 이 견적서 금액으로 신청합니다.</div></template
        >
        <template v-else
          ><b style="color: #c2410c">{{
            qinfo.none
              ? '이 물질의 견적서를 아직 받지 않았습니다.'
              : '견적유효기간(' + qinfo.until + '까지)이 지났습니다.'
          }}</b>
          신청서 금액은 견적서 금액을 따르므로, 견적서를 {{ qinfo.none ? '먼저' : '다시' }} 받아야 저장·미리보기·PDF
          다운로드를 할 수 있습니다.
          <div class="btns" style="margin-top: 8px">
            <button class="btn primary" id="get-quote" type="button" :disabled="busy" @click="getQuote">
              현재 금액으로 견적서 받기</button
            ><router-link class="btn ghost" to="/cart">견적 카트로</router-link>
          </div></template
        >
      </div>
      <div id="app" ref="appEl" @change="read(true)" @input="read(true)">
        <div v-if="m" class="panel">
          <h2 class="app-nm">
            <span class="nm1" style="--nmw: 45%" :title="m.name">{{ m.name }}</span>
            <small class="muted"
              ><span class="nm1" style="--nmw: 40%" :title="m.en">{{ m.en }}</span> · CAS No. {{ m.cas }}</small
            >
          </h2>
          <h3 class="center" style="margin: 6px 0">&lt; 구매 동의사항 &gt;</h3>
          <p class="muted" style="font-size: 13px; margin: 0 0 8px">
            견적 카트에서 고른 값으로 미리 체크했습니다. 바꾸면 금액이 다시 계산됩니다. 시험자료 참조권은 1개 구간만
            고릅니다.
          </p>
          <div class="grid-wrap">
            <table class="grid agree" id="agree">
              <thead>
                <tr>
                  <th>구매항목</th>
                  <th></th>
                  <th>등록 톤수구간</th>
                  <th class="right">비용</th>
                  <th class="center">구매동의</th>
                </tr>
              </thead>
              <tbody v-html="rowsHtml"></tbody>
              <tfoot>
                <tr>
                  <th colspan="3" class="right">
                    이번 신청 금액 합계 <small class="muted">(구매 동의 항목, 부가세 별도)</small>
                  </th>
                  <th class="right" colspan="2" id="appsum" v-html="sum"></th>
                </tr>
              </tfoot>
            </table>
          </div>
          <table class="grid buyer" style="margin-top: 12px">
            <tr>
              <th style="width: 26%">
                {{ m.kcia ? '규약당사자' : '협약당사자' }}가 아닌<br />공동제출의무자<br />&lt;참조권 구매자&gt;
              </th>
              <td>
                <div class="bline">
                  업체명 :
                  <input
                    class="field"
                    data-req
                    data-k="co"
                    v-model="st.b.co"
                    :class="{ invalid: tried && !st.b.co.trim() }"
                    aria-label="업체명"
                  />
                </div>
                <div class="bline">
                  선임번호(해당 시) :
                  <input class="field" data-k="no" v-model="st.b.no" placeholder="선택" aria-label="선임번호" />
                </div>
                <div class="bline">
                  주 소 :
                  <input
                    class="field wide"
                    data-req
                    data-k="addr"
                    v-model="st.b.addr"
                    :class="{ invalid: tried && !st.b.addr.trim() }"
                    aria-label="주소"
                  />
                </div>
                <div class="bline">
                  대표이사 :
                  <input
                    class="field"
                    data-req
                    data-k="ceo"
                    v-model="st.b.ceo"
                    :class="{ invalid: tried && !st.b.ceo.trim() }"
                    aria-label="대표이사"
                  />
                  (인)
                </div>
                <div class="bline">
                  계약일 :
                  <input class="field" type="date" data-req data-k="date" v-model="st.b.date" aria-label="계약일" />
                </div>
                <small class="muted">회원가입 정보로 미리 채워져 있으며 수정할 수 있습니다.</small>
              </td>
            </tr>
          </table>
        </div>
      </div>
      <div v-if="canceled" class="note" id="canceled-note" style="margin-top: 10px">
        취소한 신청입니다. 내용을 확인하고 <b>[저장]</b>하면 <b>새 구매건</b>으로 접수되고, 취소한 예전 건은 마이페이지
        구매목록에 '취소'로 남습니다.
      </div>
      <p id="app-msg" class="err" style="margin-top: 10px">{{ msg }}</p>
      <div class="btns end" style="margin-top: 10px">
        <router-link class="btn ghost" to="/cart">견적 카트</router-link
        ><button class="btn primary" id="save" :disabled="busy || !qok" @click="save">저장</button
        ><button class="btn" id="preview" :disabled="dirty || !qok" @click="openPreview">미리보기</button
        ><button class="btn" id="pdf" :disabled="dirty || busy || !qok" @click="download">PDF 다운로드</button>
      </div>
      <p class="muted right" id="savemsg" style="font-size: 13px; margin: 6px 0 0">
        {{
          dirty
            ? appId
              ? '바뀐 내용이 있습니다. 다시 저장해야 미리보기와 PDF 다운로드를 할 수 있습니다.'
              : '저장하면 미리보기와 PDF 다운로드를 할 수 있습니다.'
            : '저장했습니다. 미리보기로 확인하고 PDF로 내려받을 수 있습니다.'
        }}
      </p>
      <div class="panel" style="margin-top: 16px">
        <h2>발급 이력 <small class="muted">다운로드할 때마다 새 문서번호</small></h2>
        <ul class="timeline" id="issued">
          <li v-if="!issued.length" class="muted">아직 내려받은 신청서가 없습니다.</li>
          <li v-for="x in issued" :key="x.doc_no">
            <b>{{ x.doc_no }}</b> · {{ ymdhm(x.issue_dt) }} 다운로드 · {{ D && m ? D.template(m) : '' }}
          </li>
        </ul>
      </div>
    </div>
  </section>
  <Modal
    v-if="preview"
    :title="'미리보기 – ' + D.template(m) + ' · 워터마크 ' + D.watermark(m) + ' (A4)'"
    wide
    a4
    @close="preview = false"
    ><div v-html="previewHtml"></div>
    <template #foot
      ><button class="btn ghost" @click="preview = false">닫기</button
      ><button
        class="btn primary"
        @click="
          preview = false;
          download();
        "
      >
        PDF 다운로드
      </button></template
    ></Modal
  >
  <Modal v-if="dlDone" title="신청서가 준비되었습니다" @close="dlDone = null"
    ><p>
      참조권 구매신청서(문서번호 <b>{{ dlDone }}</b>)를 내려받았습니다.
      <span class="muted">양식: {{ D.template(m) }}, 워터마크: {{ D.watermark(m) }}</span>
    </p>
    <div class="next-todo" id="next-todo">
      <b>다음 할 일</b>
      <ol>
        <li>사내 품의(결재)를 받습니다.</li>
        <li>신청서를 출력해 날인(도장)합니다.</li>
        <li>
          날인본을 스캔해 <b>LOAHUB 로그인 → [마이페이지] → 구매 이력</b>에서 이 건(문서번호 {{ dlDone }})의
          <b>[날인본 업로드]</b>로 올립니다.
        </li>
      </ol>
      <small
        >올릴 때까지 화면 위쪽 [마이페이지] 옆에 '업로드 대기'로 표시됩니다. 같은 신청서를 다시 내려받으면 새 문서번호가
        붙으니, 품의·날인한 문서번호 그대로 올려 주세요.</small
      >
      <p class="upnow">
        날인본이 이미 준비되었다면
        <a
          href="#"
          data-act="upnow"
          @click.prevent="
            upOpen = dlDone;
            dlDone = null;
          "
          >지금 올리기</a
        >
      </p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="dlDone = null">확인</button
      ><router-link class="btn primary" to="/mypage">마이페이지 구매 이력</router-link></template
    ></Modal
  >
  <UploadModal
    v-if="upOpen"
    :app-id="appId"
    :doc-no="upOpen"
    :name="m.name"
    :band="BANDS[st.band]"
    @close="upOpen = null"
    @done="
      upOpen = null;
      upDone = true;
    "
  />
  <UploadDone v-if="upDone" :amount="amt" @close="upDone = false" />
  <QuoteModal v-if="newQuote" :snapshot="newQuote" title="견적서 (신청서 금액 기준)" @close="newQuote = null" />
</template>
<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
const amt = ref(null);
import Modal from '@/components/Modal.vue';
import UploadModal from '@/components/UploadModal.vue';
import UploadDone from '@/components/UploadDone.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { docs, savePdf } from '@/domain/docs';
import { docsFor } from '@/composables/docs';
import { BANDS, num, ymdhm, docFileName, docCompany } from '@/domain/format';
const route = useRoute();
const qinfo = ref(null),
  newQuote = ref(null);
const qok = computed(() => !!(qinfo.value && !qinfo.value.none && !qinfo.value.expired));
// 신청서 금액 = 유효기간 안의 최근 견적서 금액 (FR-24). 화면을 열 때·미리보기·견적서를 받은 뒤 서버에서 다시 읽음
async function loadData(pid) {
  const r = await api.loadApplicationData({ product_id: pid });
  qinfo.value = r.quote;
  D.value = await docsFor(r.data);
  const f = r.data.products.find(p => p.id === pid);
  if (f) m.value = f;
  return r.data;
}
async function getQuote() {
  busy.value = true;
  try {
    const r = await run(() =>
      api.issueQuote({
        kind: 'SINGLE',
        items: [{ product_id: m.value.id, band: st.band, opt: { doc: st.opt.doc, exp: st.opt.exp } }]
      })
    );
    await loadData(m.value.id);
    draw();
    await nextTick();
    read(false);
    newQuote.value = r.snapshot;
    toast('견적서 ' + r.quote_no + '를 받았습니다. 이 금액으로 신청서를 작성합니다.');
  } finally {
    busy.value = false;
  }
}
const appEl = ref(null),
  m = ref(null),
  D = ref(null),
  st = reactive({
    band: 0,
    cu: '',
    opt: { doc: false, exp: false, risk: false },
    b: { co: '', no: '', addr: '', ceo: '', date: new Date().toISOString().slice(0, 10) }
  });
const router = useRouter(),
  canceled = ref(false);
const rowsHtml = ref(''),
  sum = ref(''),
  msg = ref(''),
  tried = ref(false),
  dirty = ref(true),
  busy = ref(false),
  appId = ref(null),
  cartId = ref(null),
  issued = ref([]),
  preview = ref(false),
  dlDone = ref(null),
  upOpen = ref(null),
  upDone = ref(false);
const previewHtml = computed(() => (preview.value ? D.value.fullApp(m.value, JSON.parse(JSON.stringify(st)), '') : ''));
// 미리보기는 누르는 시점에 서버에서 최신 관리자 설정(양식·가격·판매자·문구)을 다시 읽어 그린다 (NFR-09). PDF는 발급 시점에 서비스가 다시 읽는다.
async function openPreview() {
  busy.value = true;
  try {
    await loadData(m.value.id);
    if (!qok.value) {
      toast('견적유효기간이 지났습니다. 견적서를 다시 받아 주세요.', true);
      return;
    }
    preview.value = true;
  } finally {
    busy.value = false;
  }
}
function draw() {
  rowsHtml.value = D.value.agreeRows(m.value, st, true);
}
function read(markDirty) {
  const el = appEl.value;
  if (!el || !m.value) return;
  const r = el.querySelector('input[name=ag-band]:checked');
  const nb = r ? +r.value : st.band;
  const bandChanged = nb !== st.band;
  st.band = nb;
  const risk = el.querySelector('input[name=ag-risk]');
  if (risk) {
    if (st.band >= 1 && risk.disabled) risk.checked = true;
    risk.disabled = st.band < 1;
    if (st.band < 1) risk.checked = false;
  }
  st.opt = {
    doc: !!(el.querySelector('input[name=ag-doc]') || {}).checked,
    exp: !!(el.querySelector('input[name=ag-exp]') || {}).checked,
    risk: st.band >= 1 && !!(risk && risk.checked)
  };
  const cu = el.querySelector('input[name=ag-cu]:checked');
  st.cu = cu ? cu.value : '';
  const c = D.value.calc(m.value, st.band, { ...st.opt, noStamp: true });
  amt.value = c.krw; // 업로드 완료 창의 비용(참고, FR-82)
  sum.value =
    (c.eur ? '약 ' : '') +
    num(c.krw) +
    '원' +
    (c.alpha ? ' + α' : '') +
    (c.eur ? '<br><small class="muted">고시 환율 기준 원화 환산 금액(참고용)</small>' : '');
  if (markDirty) dirty.value = true;
}
onMounted(async () => {
  let pid,
    opt = {};
  let appQ = route.query.app;
  if (route.query.cart) {
    const c = (await api.listCart()).find(x => x.cart_item_id === +route.query.cart);
    if (c) {
      cartId.value = c.cart_item_id;
      pid = c.product_id;
      st.band = c.band_no;
      opt = { doc: c.opt_doc_yn === 'Y', exp: c.opt_exp_yn === 'Y' };
      if (c.open_app_id) {
        appQ = c.open_app_id;
        router.replace({ query: { app: c.open_app_id } });
        toast('작성 중이던 신청서를 불러왔습니다.');
      }
    }
  } // 작성 중인 신청서가 있으면 새로 만들지 않음 (12-20)
  if (appQ) {
    const a = await api.getApplication({ app_id: appQ });
    canceled.value = a.status_cd === 'CANCELED';
    appId.value = a.app_id;
    pid = a.product_id;
    st.band = a.band_no;
    opt = a.opt;
    st.cu = a.cu_cd;
    Object.assign(st.b, a.buyer);
    issued.value = a.docs.slice().reverse();
    dirty.value = a.status_cd === 'CANCELED';
  }
  if (!pid) {
    msg.value = '견적 카트에서 신청서를 작성할 물질을 선택해 주세요.';
    return;
  }
  const data = await loadData(pid);
  if (!m.value) {
    msg.value = '선택한 물질 정보를 찾을 수 없습니다. 견적 카트에서 다시 선택해 주세요.';
    return;
  }
  st.opt = { doc: !!opt.doc, exp: !!opt.exp, risk: st.band >= 1 && opt.risk !== false };
  if (!route.query.app) {
    const me = data.ME;
    st.b.co = me.company;
    st.b.addr = me.addr;
    st.b.ceo = me.ceo;
  }
  draw();
  await nextTick();
  read(false);
});
function check() {
  tried.value = true;
  const bad = ['co', 'addr', 'ceo', 'date'].filter(k => !String(st.b[k] || '').trim()).length;
  const cp = appEl.value.querySelector('.cu-pick');
  if (cp) cp.classList.toggle('invalid', !st.cu);
  msg.value =
    (bad ? '필수 항목 ' + bad + '개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요. ' : '') +
    (!st.cu ? '소비자용도 유무(O/X)를 선택해 주세요.' : '');
  return !bad && !!st.cu;
}
async function save() {
  read(false);
  if (!check()) return;
  busy.value = true;
  try {
    const r = await run(
      () =>
        api.saveApplication({
          app_id: appId.value,
          cart_item_id: cartId.value,
          product_id: m.value.id,
          band: st.band,
          opt: st.opt,
          cu: st.cu,
          buyer: st.b
        }),
      '저장했습니다.'
    );
    if (r.from_app_id) {
      issued.value = [];
      canceled.value = false;
      router.replace({ query: { app: r.app_id } });
      toast('새 구매건으로 저장했습니다. 취소한 예전 건은 마이페이지에 그대로 남습니다.');
    }
    appId.value = r.app_id;
    dirty.value = false;
  } catch (e) {
    if (String(e.code).startsWith('QUOTE')) await loadData(m.value.id);
  } finally {
    busy.value = false;
  }
}
async function download() {
  busy.value = true;
  try {
    const r = await run(() => api.issueApplicationDoc({ app_id: appId.value }));
    const DD = await docsFor(r.snapshot);
    const mm = r.snapshot.products[0];
    const box = document.createElement('div');
    box.className = 'pdf-stage';
    box.innerHTML = DD.fullApp(mm, r.snapshot.st, r.doc_no);
    document.body.appendChild(box);
    await savePdf(
      box.firstChild,
      docFileName('참조권 구매신청서', { co: docCompany(r.snapshot), cas: mm.cas }, r.doc_no),
      true
    );
    setTimeout(() => box.remove(), 3000);
    if (!issued.value.some(x => x.doc_no === r.doc_no))
      issued.value.unshift({ doc_no: r.doc_no, issue_dt: new Date().toISOString() });
    dlDone.value = r.doc_no;
    window.dispatchEvent(new Event('apps-changed')); // 내용이 같으면 같은 번호 · 머리글 업로드 대기 다시 셈라 목록에 다시 넣지 않음
  } catch (e) {
    if (String(e.code).startsWith('QUOTE')) await loadData(m.value.id);
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.app-guide ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 5px;
}
.app-guide li {
  display: flex;
  gap: 10px;
  align-items: baseline;
  line-height: 1.5;
}
.ag-k {
  flex: none;
  min-width: 72px;
  padding: 1px 8px;
  border-radius: 4px;
  background: rgba(30, 58, 138, 0.08);
  color: var(--navy, #1e3a8a);
  font-size: 12.5px;
  font-weight: 700;
  text-align: center;
}
#quote-basis .qb-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 0;
  font-size: 15px;
}
#quote-basis .qb-k {
  margin-right: 10px;
  color: #0369a1;
  font-weight: 700;
}
#quote-basis .qb-sep::before {
  content: '·';
  margin: 0 10px;
  color: #94a3b8;
}
#quote-basis .qb-sub {
  margin-top: 4px;
  color: var(--muted, #64748b);
  font-size: 13px;
}
@media (max-width: 600px) {
  .app-guide li {
    gap: 8px;
    font-size: 14px;
  }
  .ag-k {
    min-width: 64px;
    padding: 1px 4px;
    font-size: 12px;
  }
  #quote-basis .qb-line {
    font-size: 14px;
  }
  #quote-basis .qb-k {
    flex-basis: 100%;
  }
  #quote-basis .qb-sep {
    flex-basis: 100%;
  }
  #quote-basis .qb-sep::before {
    content: none;
  }
}
.next-todo {
  background: var(--tint);
  border-radius: 8px;
  padding: 12px 14px;
  margin-top: 10px;
  font-size: 14px;
}
.next-todo ol {
  margin: 6px 0 6px;
  padding-left: 20px;
}
.next-todo li {
  margin: 3px 0;
}
.next-todo small {
  display: block;
  color: #64748b;
}
.next-todo .upnow {
  margin: 8px 0 0;
  font-size: 13px;
  color: #64748b;
}
</style>
