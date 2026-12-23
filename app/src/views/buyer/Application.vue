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
            <span class="ag-k">적용 양식</span><b id="tpl">{{ m ? tplNm + ' · 워터마크 ' + D.watermark(m) : '' }}</b>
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
            <span class="qb-k">금액 기준 견적서</span
            ><button type="button" class="qb-link" id="qb-no" title="견적서를 화면으로 봅니다" @click="viewQuote">
              {{ qinfo.quote_no }}</button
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
      <div v-if="m" class="regbar" id="reg-bar">
        <span class="regbar-k">등록 구분</span>
        <b class="regbar-v" :class="{ chg: st.reg !== 'NEW' }">{{ regFullNm(st.reg) }}</b>
        <span>{{ bandText(st) }}</span>
      </div>
      <div id="app" @change="dirty = true" @input="dirty = true">
        <div v-if="m" class="panel">
          <h2 class="app-nm">
            <span class="nm1" style="--nmw: 45%" :title="m.name">{{ m.name }}</span>
            <small class="muted"
              ><span class="nm1" style="--nmw: 40%" :title="m.en">{{ m.en }}</span> · CAS No. {{ m.cas }}</small
            >
          </h2>
          <h3 class="center" style="margin: 6px 0">&lt; 구매 동의사항 &gt;</h3>
          <p class="muted" style="font-size: 13px; margin: 0 0 8px">
            견적 카트에서 고른 값으로 미리 체크했습니다. 바꾸면 금액이 다시 계산됩니다.
            <template v-if="st.reg !== 'NEW'"
              >변경등록의 톤수는 견적서와 같아야 하므로 견적 카트에서 다시 골라 주세요.</template
            >
          </p>
          <div class="grid-wrap">
            <table class="grid agree" id="agree">
              <thead>
                <tr>
                  <th>구매항목</th>
                  <th></th>
                  <th>등록 톤수구간</th>
                  <th class="right">비용(원)</th>
                  <th class="center">구매동의</th>
                </tr>
              </thead>
              <tbody>
                <tr class="g-cu">
                  <td rowspan="2"><b>등록 조건</b></td>
                  <td class="nm">용도 수</td>
                  <td colspan="3" class="left">
                    <input
                      id="ag-uses"
                      class="field"
                      type="number"
                      min="1"
                      :max="USES_MAX"
                      v-model="st.uses"
                      aria-label="용도 수"
                    />
                    개 <small class="muted">노출평가와 별지 26호에만 곱합니다.</small>
                  </td>
                </tr>
                <tr class="g-cu">
                  <td class="nm">소비자 용도 (필수)</td>
                  <td colspan="3" class="left">
                    <span class="cu-pick"
                      ><label class="check"><input type="radio" name="ag-cu" value="O" v-model="st.cu" /> 있음</label
                      ><label class="check"
                        ><input type="radio" name="ag-cu" value="X" v-model="st.cu" /> 없음</label
                      ></span
                    >
                  </td>
                </tr>
                <tr
                  v-for="(x, i) in agree"
                  :key="x.k"
                  :class="[x.g ? 'g-con' : 'g-ref', { 'g-start': i === 0 || agree[i - 1].g !== x.g }]"
                >
                  <td v-if="i === 0 || agree[i - 1].g !== x.g" :rowspan="agree.filter(y => y.g === x.g).length">
                    {{ x.g ? '컨설팅 비용' : '참조권 비용' }}
                  </td>
                  <td v-if="x.span !== 0" class="nm" :rowspan="x.span > 1 ? x.span : null">{{ x.n }}</td>
                  <td>{{ x.t }}</td>
                  <td class="right">{{ num(x.krw) }}</td>
                  <td class="center">
                    <label v-if="x.ctl === 'band'" class="check"
                      ><input type="radio" name="ag-band" :value="x.band" v-model="st.band" /> 동의</label
                    >
                    <span v-else-if="x.ctl === 'ask'" class="muted">별도 문의</span>
                    <label v-else-if="x.ctl === 'must'" class="check" title="필수 항목은 바꿀 수 없습니다"
                      ><input type="checkbox" checked disabled /> 동의 <small class="muted">(필수)</small></label
                    >
                    <label v-else-if="x.ctl === 'opt'" class="check"
                      ><input type="checkbox" :name="'ag-' + x.k" v-model="st.opt[x.k]" :disabled="!x.can" />
                      동의</label
                    >
                    <span v-else>-</span>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th colspan="3" class="right">
                    이번 신청 금액 합계 <small class="muted">(구매 동의 항목, 부가세 별도)</small>
                  </th>
                  <th class="right" colspan="2" id="appsum">
                    {{ calc ? num(calc.krw) + '원' : '-' }}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>
          <p v-if="orderErr" class="err" id="ag-err" role="alert">{{ orderErr.msg }}</p>
          <div class="qonly" id="q-only">
            <b>견적서와 신청서 금액이 다를 수 있습니다</b>
            <p>신청서에는 정해진 양식의 항목만 들어갑니다. 아래 항목은 <b>견적서에만</b> 표시됩니다.</p>
            <ul>
              <li v-for="x in Q_ONLY" :key="x">{{ x }}</li>
            </ul>
          </div>
          <div v-if="st.reg !== 'NEW'" class="party" id="party">
            <b>구매자 구분</b>
            <label class="check"
              ><input type="radio" name="party" value="NONPARTY" v-model="st.party" /> {{ partyNm }}가 아닌
              공동제출의무자</label
            ><label class="check"
              ><input type="radio" name="party" value="PARTY" v-model="st.party" /> {{ partyNm }}</label
            >
            <small class="muted">고른 내용이 신청서의 구매자 칸에 표시되며, 금액은 같습니다.</small>
          </div>
          <table class="grid buyer" style="margin-top: 12px">
            <tr>
              <th style="width: 26%">
                <template v-if="buyerFirst">&lt;참조권 구매자&gt;<br /></template
                ><template v-if="st.party === 'PARTY'">{{ partyNm }}</template
                ><template v-else>{{ partyNm }}가 아닌<br />공동제출의무자</template
                ><template v-if="!buyerFirst"><br />&lt;참조권 구매자&gt;</template>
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
                <small class="muted">회원 정보로 미리 채웠습니다. 여기서 고친 내용은 이 신청서에만 적용됩니다.</small>
                <p v-if="coDiff" class="co-diff" id="co-diff" role="status">
                  <b>{{ coDiff }}</b> 회원 정보와 다릅니다. 회사 정보가 바뀌었다면
                  <router-link v-if="!dirty" to="/myinfo">[마이페이지] → [내 정보]</router-link
                  ><b v-else>[마이페이지] → [내 정보]</b>에서도 수정해 주세요.
                </p>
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
        ><button class="btn primary" id="save" :disabled="busy || !qok" @click="askSave">저장</button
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
            <b>{{ x.doc_no }}</b> · {{ ymdhm(x.issue_dt) }} 다운로드 · {{ D && m ? tplNm : '' }}
          </li>
        </ul>
      </div>
    </div>
  </section>
  <Modal
    v-if="preview"
    :title="'미리보기 – ' + tplNm + ' · 워터마크 ' + D.watermark(m) + ' (A4)'"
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
    ><div class="next-todo" id="next-todo">
      <p class="nt-lead">사내 품의와 날인을 마친 뒤, 스캔한 날인본을 올려 주세요.</p>
      <div class="nt-main">
        <small>올리는 곳 (로그인 후)</small>
        <p class="nt-path">
          <b>[마이페이지]</b><span aria-hidden="true">›</span><b>구매 이력</b><span aria-hidden="true">›</span
          ><b class="nt-btn">[날인본 업로드]</b>
        </p>
        <p class="nt-doc">
          문서번호 <b>{{ dlDone }}</b>
        </p>
      </div>
      <small class="muted">날인한 신청서와 문서번호가 같은 건에 올려 주세요.</small>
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
  <Modal v-if="diff" title="견적서와 내용이 다릅니다" @close="diff = null"
    ><div id="q-diff">
      <p style="margin-top: 0">견적서({{ qinfo.quote_no }})에서 고른 내용과 아래 항목이 다릅니다.</p>
      <table class="grid">
        <thead>
          <tr>
            <th>항목</th>
            <th>견적서</th>
            <th>이번 신청서</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in diff.rows" :key="x.n">
            <td>{{ x.n }}</td>
            <td>{{ x.a }}</td>
            <td>
              <b>{{ x.b }}</b>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th>금액</th>
            <th>{{ num(diff.qAmt) }}원</th>
            <th>{{ num(amt) }}원</th>
          </tr>
        </tfoot>
      </table>
      <p class="muted" style="font-size: 12.5px">정부수입인지를 뺀 금액 · 부가세 별도</p>
      <p style="margin-bottom: 0"><b>이대로 계속 진행할까요?</b></p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="diff = null">취소</button
      ><button
        class="btn primary"
        id="q-diff-ok"
        @click="
          diff = null;
          save();
        "
      >
        계속 진행
      </button></template
    ></Modal
  >
  <QuoteModal v-if="quoteView" :snapshot="quoteView" title="금액 기준 견적서" view-only @close="quoteView = null" />
  <UploadModal
    v-if="upOpen"
    :app-id="appId"
    :doc-no="upOpen"
    :name="m.name"
    :band="bandText(st)"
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
import { ref, reactive, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Modal from '@/components/Modal.vue';
import UploadModal from '@/components/UploadModal.vue';
import UploadDone from '@/components/UploadDone.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { savePdf } from '@/domain/docs';
import { orderOfSt, orderProduct, pricesOf } from '@/domain/docs-v2';
import { bandState, bandText, cuText, optAvail, orderError, regFullNm, riskDue, USES_MAX } from '@/domain/order';
import { docsFor } from '@/composables/docs';
import { BANDS, num, ymdhm, docFileName, docCompany, localYmd, localDt } from '@/domain/format';
const route = useRoute();
const qinfo = ref(null),
  newQuote = ref(null);
const qok = computed(() => !!(qinfo.value && !qinfo.value.none && !qinfo.value.expired));
// 신청서 금액 = 유효기간 안의 최근 견적서 금액 (FR-24). 화면을 열 때·미리보기·견적서를 받은 뒤 서버에서 다시 읽음
async function loadData(pid) {
  const r = await api.loadApplicationData({ product_id: pid, reg: st.reg, from: st.from, band: st.band });
  qinfo.value = r.quote;
  D.value = await docsFor(r.data);
  me.value = r.data.ME;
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
        items: [{ product_id: m.value.id, ...order.value, opt: { ...order.value.opt, stamp: stamp.value } }]
      })
    );
    await loadData(m.value.id);
    newQuote.value = r.snapshot;
    toast('견적서 ' + r.quote_no + '를 받았습니다. 이 금액으로 신청서를 작성합니다.');
  } finally {
    busy.value = false;
  }
}
const m = ref(null),
  D = ref(null),
  st = reactive({
    reg: 'NEW',
    from: null,
    band: 0,
    uses: 1,
    cu: 'X',
    party: 'NONPARTY',
    opt: { doc: false, exp: false, f26: false, risk: true },
    b: { co: '', no: '', addr: '', ceo: '', date: localYmd(new Date()) }
  });
const router = useRouter(),
  canceled = ref(false);
const stamp = ref(true), // 정부수입인지: 견적서에만 넣고 신청서 금액에는 넣지 않음 (FR-87)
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
const previewHtml = computed(() => (preview.value ? D.value.fullApp(m.value, docSt(), '') : ''));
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
// 양식에 없어 견적서에만 나오는 항목 (FR-87)
const Q_ONLY = ['별지 26호 서식 작성', '정부수입인지', '정부생산자료 참조권', '별도 시험 비용', '노출평가 계산 금액'];
const me = ref(null),
  diff = ref(null),
  quoteView = ref(null);
// 업체명·대표이사가 회원 정보와 다르면 안내만 (주소는 비교하지 않음, 저장은 그대로 됨, 12-23)
const coDiff = computed(() => {
  const d = (a, b) => String(a || '').trim() !== String(b || '').trim();
  if (!me.value) return '';
  const l = [d(st.b.co, me.value.company) && '업체명', d(st.b.ceo, me.value.ceo) && '대표이사'].filter(Boolean);
  return l.length ? l.join('·') + (l.length === 1 && l[0] === '업체명' ? '이' : '가') : '';
});
async function viewQuote() {
  quoteView.value = (await run(() => api.getQuote({ quote_no: qinfo.value.quote_no }))).snapshot;
}
// 견적서에서 고른 조건과 비교: 다르면 두 금액을 보여 주고 물어본 뒤 저장 (FR-24, 12-23)
function quoteDiff() {
  const yn = v => (v ? '선택' : '선택 안 함'),
    now = { ...order.value, opt: docSt().opt },
    due = riskDue(orderProduct(m.value), now);
  const one = c => {
    const F = [
      ['등록 톤수', bandText(c), bandText(now)],
      ['용도 수', c.uses + '개', now.uses + '개'],
      ['소비자 용도', cuText(c.cu), cuText(now.cu)],
      ['유해성 파트', yn(due), yn(due && now.opt.risk)],
      ['노출평가', yn(c.opt.exp), yn(now.opt.exp)],
      ['서류 작성 대행', yn(c.opt.doc), yn(now.opt.doc)],
      ['별지 26호', yn(c.opt.f26), yn(now.opt.f26)]
    ];
    const o = { ...c, opt: { ...c.opt, stamp: false } };
    return {
      rows: F.filter(x => x[1] !== x[2]).map(([n, a, b]) => ({ n, a, b })),
      qAmt: D.value.calcOrder(m.value, o).krw
    };
  };
  // 같은 물질이 견적서에 여러 줄이면 가장 비슷한 줄과 비교
  const l = (qinfo.value.conds || []).map(one).sort((a, b) => a.rows.length - b.rows.length);
  return l.length && (l[0].rows.length || l[0].qAmt !== amt.value) ? l[0] : null;
}
function askSave() {
  if (!check()) return;
  diff.value = quoteDiff();
  if (!diff.value) save();
}
const partyNm = computed(() => (m.value && m.value.kcia ? '규약당사자' : '협약당사자'));
const buyerFirst = computed(() => !!m.value && !m.value.kcia && st.reg !== 'NEW'); // 원본: 티오이십일 변경등록만 <참조권 구매자>가 위
const tplNm = computed(() => D.value.template(m.value) + (st.reg === 'NEW' ? '' : '(변경등록)'));
const order = computed(() => orderOfSt({ ...st, uses: st.uses === '' ? NaN : Number(st.uses) }));
const orderErr = computed(() =>
  m.value ? orderError(orderProduct(m.value), pricesOf(m.value), { ...order.value, uses: Number(st.uses) }) : null
);
const calc = computed(() => (m.value && !orderErr.value ? D.value.calcOrder(m.value, order.value) : null));
const amt = computed(() => (calc.value ? calc.value.krw : null)); // 업로드 완료 창의 비용(참고, FR-82)
// 문서에 넣을 값: 고를 수 없는 선택 항목은 뺀다
const docSt = () => {
  const a = can.value;
  return JSON.parse(
    JSON.stringify({
      ...st,
      uses: Number(st.uses),
      opt: { doc: st.opt.doc && a.doc, exp: st.opt.exp && a.exp, f26: st.opt.f26 && a.f26, risk: st.opt.risk }
    })
  );
};
const can = computed(() => (m.value ? optAvail(orderProduct(m.value), pricesOf(m.value), order.value) : {}));
// 구매 동의 표: 금액은 견적서와 같은 계산(FR-84)
const agree = computed(() => {
  if (!m.value) return [];
  const p = orderProduct(m.value),
    pr = pricesOf(m.value),
    o = order.value,
    line = (cd, x = o) => D.value.calcOrder(m.value, x).lines.find(l => l.item_cd === cd).krw;
  const due = riskDue(p, o),
    hide = (m.value.app && m.value.app.hide) || [];
  const R = [];
  if (o.reg === 'NEW')
    [0, 1, 2, 3].forEach(b => {
      const s = bandState(p, pr, b);
      if (s !== 'OFF')
        R.push({
          k: 't' + b,
          g: 0,
          n: '협의체 참조권 (구간 1개 선택)',
          span: 0,
          t: BANDS[b],
          krw: s === 'OK' ? line('REF', { ...o, band: b }) : null,
          ctl: s === 'OK' ? 'band' : 'ask',
          band: b
        });
    });
  else
    R.push({ k: 'ref', g: 0, n: '협의체 참조권', t: bandText(o), krw: line('REF'), ctl: o.reg === 'UP' ? 'must' : '' });
  const adm = line('ADM'),
    etc = line('ETC');
  R.push({ k: 'adm', g: 0, n: '협의체 참조권 판매 행정비용', t: '-', krw: adm, ctl: adm ? 'must' : '' });
  R.push({
    k: 'risk',
    g: 0,
    n: '위해성에 관한 자료(유해성 파트)',
    t: '10톤 이상',
    krw: due ? line('RISK', { ...o, opt: { ...o.opt, risk: true } }) : null,
    ctl: due ? 'opt' : '',
    can: due
  });
  if (etc) R.push({ k: 'etc', g: 0, n: '별도 시험 비용', t: '-', krw: etc, ctl: 'must' });
  const opt = (k, cd, n, t) => {
    const ok = can.value[k] && !(k === 'exp' && hide.includes('exp'));
    R.push({
      k,
      g: 1,
      n,
      t,
      krw: ok ? line(cd, { ...o, opt: { ...o.opt, [k]: true } }) : null,
      ctl: ok ? 'opt' : '',
      can: ok
    });
  };
  opt('exp', 'EXP', '위해성에 관한 자료(노출평가) (선택)', '10톤 이상');
  opt('doc', 'DOC', o.reg === 'NEW' ? '개별등록서류 작성 대행(선택)' : '변경등록 서류 작성 대행(선택)', '-');
  opt('f26', 'F26', '별지 26호 서식 작성(화학물질안전정보(위해성정보) 자료) (선택)', '-');
  // 톤수 구간 줄은 이름 칸 하나로 묶고, 해당 없는 줄은 뺀다 (12-23)
  const bandN = R.filter(x => x.span === 0).length;
  if (bandN) R[0].span = bandN;
  return R.filter(x => x.ctl || x.krw != null);
});
watch(
  () => [st.band, st.uses, st.cu, st.party, { ...st.opt }],
  () => ready && (dirty.value = true)
);
let ready = false;
onMounted(async () => {
  let pid,
    opt = {};
  let appQ = route.query.app;
  if (route.query.cart) {
    const c = (await api.listCart()).find(x => x.cart_item_id === +route.query.cart);
    if (c) {
      cartId.value = c.cart_item_id;
      pid = c.product_id;
      const o = c.order;
      Object.assign(st, { reg: o.reg, from: o.from, band: o.band, uses: o.uses, cu: o.cu ? 'O' : 'X' });
      opt = o.opt;
      stamp.value = o.opt.stamp;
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
    Object.assign(st, {
      reg: a.reg_cd || 'NEW',
      from: a.from_band_no ?? null,
      band: a.band_no,
      uses: a.use_cnt || 1,
      cu: a.cu_cd,
      party: a.buyer_type_cd || 'NONPARTY'
    });
    opt = a.opt;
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
  st.opt = { doc: !!opt.doc, exp: !!opt.exp, f26: !!opt.f26, risk: st.band < 1 || opt.risk !== false };
  if (!appQ) {
    // 새 신청서만 회원 정보로 처음 채움. 그 뒤에는 신청서에 저장한 값 (12-23)
    st.b.co = data.ME.company;
    st.b.addr = data.ME.addr;
    st.b.ceo = data.ME.ceo;
  }
  await nextTick();
  ready = true; // 이제부터 바뀐 것은 다시 저장해야 함
});
function check() {
  tried.value = true;
  const bad = ['co', 'addr', 'ceo', 'date'].filter(k => !String(st.b[k] || '').trim()).length;
  msg.value =
    (bad ? '필수 항목 ' + bad + '개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요. ' : '') +
    (orderErr.value ? orderErr.value.msg : '');
  return !bad && !orderErr.value;
}
async function save() {
  if (!check()) return;
  busy.value = true;
  try {
    const r = await run(
      () =>
        api.saveApplication({
          app_id: appId.value,
          cart_item_id: cartId.value,
          product_id: m.value.id,
          reg: st.reg,
          from: st.from,
          band: st.band,
          uses: Number(st.uses),
          opt: docSt().opt,
          cu: st.cu,
          party: st.party,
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
      issued.value.unshift({ doc_no: r.doc_no, issue_dt: localDt(new Date()) });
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
.qb-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 700;
  color: var(--navy);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.regbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin-bottom: 12px;
  padding: 10px 16px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
}
.regbar-k {
  color: var(--muted);
  font-size: 13.5px;
}
.regbar-v {
  padding: 3px 12px;
  border-radius: 999px;
  background: #e0ecff;
  color: #1e3a8a;
}
.regbar-v.chg {
  background: #fff1e0;
  color: #b45309;
}
.qonly {
  margin-top: 12px;
  padding: 12px 16px;
  border-left: 4px solid #f59e0b;
  border-radius: 6px;
  background: #fffbeb;
  font-size: 14px;
}
.qonly p {
  margin: 4px 0 8px;
}
.qonly ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.qonly li {
  padding: 2px 10px;
  border: 1px solid #fcd34d;
  border-radius: 999px;
  background: #fff;
  font-size: 13px;
}
.co-diff {
  margin: 8px 0 0;
  padding: 8px 12px;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
  font-size: 13.5px;
}
.nt-lead {
  margin: 0 0 12px;
}
.nt-main {
  padding: 16px;
  border: 2px solid var(--navy);
  border-radius: 10px;
  background: #fff;
  text-align: center;
}
.nt-path {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 4px 10px;
  margin: 6px 0;
  font-size: 18px;
}
.nt-btn {
  color: #1d4ed8;
}
.nt-doc {
  margin: 0;
  font-size: 15px;
}
.nt-main + small {
  display: block;
  margin-top: 10px;
}
#agree td.nm,
#agree td.left {
  text-align: left;
}
#ag-uses {
  width: 72px;
  height: 32px;
  min-height: 0;
  padding: 2px 8px;
  text-align: right;
}
.cu-pick {
  display: inline-flex;
  gap: 16px;
}
.party {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin-top: 14px;
}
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
  /* 휴대폰: 구매자 정보는 이름표 아랫줄에 입력칸 — 옆으로 넘치거나 겹치지 않게 */
  .buyer,
  .buyer tbody,
  .buyer tr,
  .buyer th,
  .buyer td {
    display: block;
    width: auto !important;
    white-space: normal !important;
  }
  .buyer .bline {
    display: flex !important;
    flex-wrap: wrap;
    gap: 2px 8px;
  }
  .buyer .bline .field,
  .buyer .bline .field.wide {
    flex: 1 1 calc(100% - 48px) !important;
    width: auto !important;
    min-width: 0;
    max-width: none !important;
  }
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
