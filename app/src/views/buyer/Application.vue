<template>
  <section class="page">
    <div class="wrap">
      <h1>참조권 구매신청서 작성 <small>물질마다 한 장</small></h1>
      <div class="note app-guide">
        <ul>
          <li><span class="ag-k">안내</span><b class="ag-strong">구매자 정보만 수정할 수 있습니다.</b></li>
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
            ><button v-if="!received" type="button" class="btn sm" id="qb-remake" :disabled="busy" @click="openRemake">
              견적서 재작성
            </button>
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
        <b class="regbar-v" :class="{ chg: st.reg !== 'NEW' }">{{ regFullNm(st.reg, st.use_kind) }}</b>
        <span>{{ bandText(st) }}</span>
        <span class="regbar-more"
          >간소화 대상 <b>{{ m.simple ? '대상' : '비대상' }}</b></span
        ><span class="regbar-more"
          >발암 여부 <b>{{ hazardText({ carc_yn: yn(m.carc), noncarc_yn: yn(m.noncarc) }) }}</b></span
        >
      </div>
      <div id="app" @change="dirty = true" @input="dirty = true">
        <div v-if="m" class="panel focus">
          <h2 class="app-nm">
            <span class="nm1" style="--nmw: 45%" :title="m.name">{{ m.name }}</span>
            <small class="muted"
              ><span class="nm1" style="--nmw: 40%" :title="m.en">{{ m.en }}</span> · CAS No. {{ m.cas }}</small
            >
          </h2>
          <h3 class="step-h agree-title">
            구매 동의사항 <small class="muted">구매신청서에 표시되는 항목 · 확인용</small>
          </h3>
          <p class="agree-help">구매 항목, 톤수, 용도를 바꾸려면 <b>[견적서 재작성]</b>을 눌러 주세요.</p>
          <table class="sheet" id="agree">
            <thead>
              <tr>
                <th>구매항목</th>
                <th>등록 톤수구간</th>
                <th class="center">구매동의</th>
              </tr>
            </thead>
            <tbody v-for="g in agree" :key="g.key">
              <tr class="group" :class="{ extra: g.note }">
                <td colspan="3">
                  {{ g.name }} <small v-if="g.note">{{ g.note }}</small>
                </td>
              </tr>
              <tr v-for="x in g.rows" :key="x.key">
                <td v-if="x.rowspan !== 0" :rowspan="x.rowspan">
                  {{ x.name }} <small v-if="x.note && x.control !== 'band'">{{ x.note }}</small>
                  <span class="ag-tag" :class="{ must: x.required }">{{ x.required ? '필수' : '선택' }}</span>
                </td>
                <td>{{ x.bandName }}</td>
                <td class="center">
                  <span v-if="x.control === 'ask'" class="muted">-</span
                  ><label v-else class="check agree-fixed" :class="{ on: agreed(x) }"
                    ><input type="checkbox" :checked="agreed(x)" disabled /> 동의</label
                  >
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="orderErr" class="err" id="ag-err" role="alert">{{ orderErr.msg }}</p>
          <QuoteChange
            v-else-if="needQuote"
            :quote-no="qinfo.quote_no"
            :material="m"
            :base="requote.base.value"
            :order="nowOrder"
            :next="requote.next.value"
            :busy="busy"
            @requote="getQuote"
            @view="viewQuote"
          />
          <h3 class="step-h">구매자 정보</h3>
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
                  <span><span class="req">업체명</span> :</span>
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
                  <span><span class="req">주 소</span> :</span>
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
                  <span><span class="req">대표이사</span> :</span>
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
                  <span><span class="req">계약일</span> :</span>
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
        취소한 신청입니다. 내용을 확인하고 아래 확인란에 체크하면 <b>새 구매건</b>으로 접수되고, 취소한 예전 건은
        마이페이지 구매목록에 '취소'로 남습니다.
      </div>
      <label v-if="m && !needQuote" class="check confirm"
        ><input
          type="checkbox"
          id="save"
          :checked="!dirty"
          :disabled="!ready || busy || !qok"
          @change="confirm($event.target)"
        />
        <span><b>구매 동의사항과 구매자 정보를 확인했습니다.</b> <em class="must">(필수)</em></span></label
      >
      <p id="app-msg" class="err" style="margin-top: 10px">{{ msg }}</p>
      <div class="btns end" style="margin-top: 10px">
        <router-link class="btn ghost" to="/cart">견적 카트</router-link
        ><button
          v-if="needQuote"
          class="btn primary"
          id="requote"
          :disabled="busy || !requote.next.value"
          @click="getQuote"
        >
          변경한 내용으로 견적서 다시 받기</button
        ><button
          v-else-if="m && qok && !received"
          type="button"
          class="btn"
          id="remake-bottom"
          :disabled="busy"
          @click="openRemake"
        >
          견적서 재작성</button
        ><button class="btn primary" id="pdf" :disabled="dirty || needQuote || busy || !qok" @click="openPreview">
          신청서 다운로드
        </button>
      </div>
      <p class="muted right" id="savemsg" style="font-size: 13px; margin: 6px 0 0">
        {{
          needQuote
            ? '견적서와 조건이 달라졌습니다. 견적서를 다시 받은 뒤 저장해 주세요.'
            : dirty
              ? appId
                ? '바뀐 내용이 있습니다. 확인란에 다시 체크해야 신청서를 내려받을 수 있습니다.'
                : '확인란에 체크하면 [신청서 다운로드]를 누를 수 있습니다.'
              : justSaved
                ? '확인했습니다. [신청서 다운로드]를 눌러 PDF로 받으세요.'
                : ''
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
  <Modal v-if="preview" title="신청서 확인 (A4)" wide a4 @close="preview = false"
    ><div v-html="previewHtml"></div>
    <template #foot
      ><button class="btn ghost" @click="preview = false">닫기</button
      ><button
        class="btn primary"
        id="pdf-ok"
        @click="
          preview = false;
          download();
        "
      >
        PDF 다운로드
      </button></template
    ></Modal
  >
  <Modal v-if="dlDone" title="신청서 업로드 안내" @close="dlDone = null"
    ><div class="next-todo" id="next-todo">
      <p class="nt-lead">스캔한 날인본을 올려 주세요.</p>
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
  <QuoteModal v-if="quoteView" :snapshot="quoteView" title="금액 기준 견적서" view-only @close="quoteView = null" />
  <UploadModal
    v-if="upOpen"
    :app-id="appId"
    :doc-no="upOpen"
    :name="m.name"
    :cas="m.cas"
    :band="bandText(st)"
    @close="upOpen = null"
    @done="
      upOpen = null;
      upDone = true;
    "
  />
  <UploadDone
    v-if="upDone"
    :amount="requote.matched.value ? requote.matched.value.krw : null"
    @close="upDone = false"
  />
  <QuoteModal v-if="newQuote" :snapshot="newQuote" title="견적서 (신청서 금액 기준)" @close="newQuote = null" />
  <ProductDetail
    v-if="remake"
    :product-id="m.id"
    :remake="remake"
    :issuing="busy"
    @close="remake = null"
    @issue="issueRemake"
  />
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Modal from '@/components/Modal.vue';
import ProductDetail from '@/components/ProductDetail.vue';
import UploadModal from '@/components/UploadModal.vue';
import UploadDone from '@/components/UploadDone.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import QuoteChange from '@/components/QuoteChange.vue';
import { api } from '@/api';
import { run, toast } from '@/composables/ui';
import { useRequote } from '@/composables/requote';
import { savePdf } from '@/domain/docs';
import { saveServerPdf } from '@/composables/file';
import { usesServer } from '@/config';
import { orderOfSt, orderProduct, pricesOf } from '@/domain/docs-v2';
import { AGREE_GROUPS, agreeRows } from '@/domain/applicationTable';
import { bandText, hazardText, optAvail, orderError, regFullNm } from '@/domain/order';
import { closestOrder } from '@/domain/quoteChange';
import { docsFor } from '@/composables/docs';
import { ymdhm, docFileName, docCompany, localYmd, localDt } from '@/domain/format';
const route = useRoute();
const yn = value => (value ? 'Y' : 'N');
const qinfo = ref(null),
  newQuote = ref(null);
const qok = computed(() => !!(qinfo.value && !qinfo.value.none && !qinfo.value.expired));
// 신청서 금액 = 유효기간 안의 최근 견적서 금액 (FR-24). 화면을 열 때·미리보기·견적서를 받은 뒤 서버에서 다시 읽음
async function loadData(pid) {
  return showBasis(
    await api.loadApplicationData({
      product_id: pid,
      reg: st.reg,
      use_kind: st.use_kind,
      from: st.from,
      band: st.band,
      uses: Number(st.uses) || 1,
      cu: st.cu === 'O',
      con: st.con,
      opt: st.opt
    }),
    pid
  );
}
// 기준 견적서와 그 단가를 화면에 넣음
async function showBasis(r, pid = m.value.id) {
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
      api.reissueQuote({
        product_id: m.value.id,
        cart_item_id: cartId.value,
        prev_quote_no: qinfo.value.quote_no || '',
        ...requote.request()
      })
    );
    dirty.value = true; // 새 견적서를 기준으로 다시 저장해야 함
    await loadData(m.value.id);
    newQuote.value = r.snapshot;
    toast('견적서 ' + r.quote_no + '를 받았습니다. 내용을 확인한 뒤 신청서를 저장해 주세요.');
  } catch (e) {
    // 그 사이 관리자가 가격을 바꿨으면 새 금액을 다시 보여 주고, 확인한 뒤 누르게 함
    if (e.code === 'PRICE_CHANGED') await requote.refresh();
  } finally {
    busy.value = false;
  }
}
const remake = ref(null);
// 견적서 재작성 (FR-24, 12-29): 기존 견적서 금액과 오늘 금액을 나란히 보여 주고, 새 번호로 발급한다
function openRemake() {
  remake.value = { quote_no: qinfo.value.quote_no, order: nowOrder.value, krw: requote.base.value.krw };
}
/** 카트와 견적서의 조건(order)을 신청서 모양으로 */
const conditionsOf = o => ({
  reg: o.reg,
  use_kind: o.use_kind ?? null,
  from: o.from,
  band: o.band,
  uses: o.uses,
  cu: o.cu ? 'O' : 'X',
  con: o.con ?? null
});
/** 신청서를 새 견적서의 조건으로 바꾼다 */
function followOrder(o) {
  Object.assign(st, conditionsOf(o));
  st.opt = { ...o.opt, risk: true };
  if (o.reg === 'NEW') st.party = 'NONPARTY';
}
async function issueRemake({ order: picked, amount }) {
  busy.value = true;
  try {
    const r = await run(() =>
      api.reissueQuote({
        product_id: m.value.id,
        cart_item_id: cartId.value,
        prev_quote_no: qinfo.value.quote_no,
        ...picked,
        expect: amount.expect,
        shown_krw: amount.krw
      })
    );
    followOrder(picked);
    dirty.value = true; // 새 견적서를 기준으로 다시 확인해야 함
    remake.value = null;
    await loadData(m.value.id);
    newQuote.value = r.snapshot;
    toast('새 견적서 ' + r.quote_no + '를 발급했습니다. 신청서도 새 견적서를 따릅니다.');
  } catch (e) {
    if (e.code === 'PRICE_CHANGED') remake.value = null; // 다시 열면 바뀐 금액으로 계산한다
  } finally {
    busy.value = false;
  }
}
const m = ref(null),
  D = ref(null),
  st = reactive({
    reg: 'NEW',
    use_kind: null, // 톤수 상향의 용도. 고르기 전(12-30)의 자료는 비어 있음
    from: null,
    band: 0,
    uses: 1,
    cu: 'X',
    con: null, // 소비자 용도 수. 두 칸으로 나누기 전(12-29)의 자료는 비어 있음
    party: 'NONPARTY',
    opt: { doc: false, exp: false, f26: false, risk: true, stamp: true },
    b: { co: '', no: '', addr: '', ceo: '', date: localYmd(new Date()) }
  });
const router = useRouter(),
  canceled = ref(false),
  received = ref(false); // 접수된 신청서는 견적서를 재작성할 수 없음
const msg = ref(''),
  tried = ref(false),
  dirty = ref(true), // 저장할 것이 있음: 고쳤거나 아직 저장한 적이 없음
  justSaved = ref(false), // 이 화면에서 확인란에 체크해 저장함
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
const me = ref(null),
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
const partyNm = computed(() => (m.value && m.value.kcia ? '규약당사자' : '협약당사자'));
const buyerFirst = computed(() => !!m.value && !m.value.kcia && st.reg !== 'NEW'); // 원본: 티오이십일 변경등록만 <참조권 구매자>가 위
const tplNm = computed(() => D.value.template(m.value) + (st.reg === 'NEW' ? '' : '(변경등록)'));
const order = computed(() => orderOfSt({ ...st, uses: st.uses === '' ? NaN : Number(st.uses) }));
const orderErr = computed(() =>
  m.value ? orderError(orderProduct(m.value), pricesOf(m.value), { ...order.value, uses: Number(st.uses) }) : null
);
// 문서에 넣을 값: 고를 수 없는 선택 항목은 뺀다
const docSt = () => {
  const a = can.value;
  return JSON.parse(
    JSON.stringify({
      ...st,
      uses: Number(st.uses),
      opt: {
        doc: st.opt.doc && a.doc,
        exp: st.opt.exp && a.exp,
        cu: st.opt.cu == null ? undefined : st.opt.cu && a.cu,
        f26: st.opt.f26 && a.f26,
        risk: st.opt.risk,
        stamp: st.opt.stamp
      }
    })
  );
};
// 신청서의 지금 조건: 고를 수 없는 선택 항목은 뺌 (FR-24 견적서와 비교)
const nowOrder = computed(() => ({ ...order.value, opt: docSt().opt }));
const requote = useRequote({
  material: m,
  quoteInfo: qinfo,
  order: nowOrder,
  blocked: computed(() => !qok.value || !!orderErr.value),
  useBasis: showBasis
});
const needQuote = requote.needed;
const can = computed(() => (m.value ? optAvail(orderProduct(m.value), pricesOf(m.value), order.value) : {}));
const costRows = computed(() => D.value.costRows(m.value, docSt()));
// ① 구매 동의사항: 묶음마다 해당하는 줄만
const agree = computed(() => {
  if (!m.value) return [];
  const all = D.value.calcOrder(m.value, { ...order.value, opt: { ...order.value.opt, stamp: true } }).lines;
  const rows = agreeRows({
    product: orderProduct(m.value),
    prices: pricesOf(m.value),
    order: order.value,
    formKeys: costRows.value.map(r => r.k),
    hasAmount: item_cd => all.some(l => l.item_cd === item_cd && l.krw != null)
  });
  return AGREE_GROUPS.map(g => ({ ...g, rows: rows.filter(r => r.group === g.key) })).filter(g => g.rows.length);
});
watch(
  () => [st.band, st.uses, st.cu, st.con, st.party, { ...st.opt }],
  () => ready.value && (dirty.value = true)
);
const ready = ref(false); // 회원 정보까지 다 채움. 그 전에 확인란에 체크하면 빈 칸으로 보고 저장되지 않는다
/** 저장된 신청서를 화면에 채운다 */
function showSaved(a) {
  canceled.value = a.status_cd === 'CANCELED';
  received.value = a.status_cd === 'RECEIVED';
  appId.value = a.app_id;
  Object.assign(st, {
    reg: a.reg_cd || 'NEW',
    use_kind: a.use_kind_cd ?? null,
    from: a.from_band_no ?? null,
    band: a.band_no,
    uses: a.use_cnt || 1,
    cu: a.cu_cd,
    con: a.cu_cnt ?? null,
    party: a.buyer_type_cd || 'NONPARTY'
  });
  cartId.value = a.cart_item_id;
  Object.assign(st.b, a.buyer);
  issued.value = a.docs.slice().reverse();
  dirty.value = canceled.value;
}
onMounted(async () => {
  let pid,
    savedQuote = null, // 저장할 때의 기준 견적번호
    opt = {};
  let appQ = route.query.app;
  if (route.query.cart) {
    const c = (await api.listCart()).find(x => x.cart_item_id === +route.query.cart);
    if (c) {
      cartId.value = c.cart_item_id;
      pid = c.product_id;
      Object.assign(st, conditionsOf(c.order));
      opt = c.order.opt;
      if (c.open_app_id) {
        appQ = c.open_app_id;
        router.replace({ query: { app: c.open_app_id } });
        toast('작성 중이던 신청서를 불러왔습니다.');
      }
    }
  } // 작성 중인 신청서가 있으면 새로 만들지 않음 (12-20)
  if (appQ) {
    const a = await api.getApplication({ app_id: appQ });
    showSaved(a);
    pid = a.product_id;
    opt = a.opt;
    if (!canceled.value && !received.value) savedQuote = a.quote?.quote_no;
  }
  if (!pid) {
    msg.value = '견적 카트에서 신청서를 작성할 물질을 선택해 주세요.';
    return;
  }
  // stamp 가 없으면 정부수입인지를 저장하지 않던 때(v0.80 전)의 신청서 → 기준 견적서의 선택을 따름
  st.opt = {
    doc: !!opt.doc,
    exp: !!opt.exp,
    cu: opt.cu,
    f26: !!opt.f26,
    risk: st.band < 1 || opt.risk !== false,
    stamp: opt.stamp
  };
  const data = await loadData(pid);
  if (savedQuote && savedQuote !== qinfo.value.quote_no) dirty.value = true; // 저장한 뒤 견적서를 새로 받았으면 다시 확인
  if (!m.value) {
    msg.value = '선택한 물질 정보를 찾을 수 없습니다. 견적 카트에서 다시 선택해 주세요.';
    return;
  }
  if (st.opt.stamp == null) {
    const quoted = closestOrder(orderProduct(m.value), (qinfo.value && qinfo.value.conds) || [], nowOrder.value);
    st.opt.stamp = quoted ? quoted.opt.stamp : true;
  }
  if (!appQ) {
    // 새 신청서만 회원 정보로 처음 채움. 그 뒤에는 신청서에 저장한 값 (12-23)
    st.b.co = data.ME.company;
    st.b.addr = data.ME.addr;
    st.b.ceo = data.ME.ceo;
  }
  await nextTick();
  ready.value = true; // 이제부터 바뀐 것은 다시 저장해야 함
});
function check() {
  tried.value = true;
  const bad = ['co', 'addr', 'ceo', 'date'].filter(k => !String(st.b[k] || '').trim()).length;
  msg.value =
    (bad ? '필수 항목 ' + bad + '개가 비어 있습니다. 붉게 표시된 칸을 채워 주세요. ' : '') +
    (orderErr.value ? orderErr.value.msg : '');
  return !bad && !orderErr.value;
}
// 견적서에서 동의한 줄인지: 고른 톤수구간, 필수, 고른 선택 항목
const agreed = row =>
  row.control === 'must' ||
  (row.control === 'band' ? row.band === st.band : row.control === 'option' && !!nowOrder.value.opt[row.key]);
/** 확인란: 체크하면 저장하고, 풀면 내려받기를 막는다 (FR-24) */
async function confirm(box) {
  if (box.checked) await save();
  else dirty.value = true;
  box.checked = !dirty.value; // 필수 칸이 비어 저장하지 못했으면 체크를 되돌린다
}
async function save() {
  if (!check()) return;
  busy.value = true;
  justSaved.value = false;
  dirty.value = false; // 저장하는 동안 또 고치면 다시 켜진다
  try {
    const r = await run(
      () =>
        api.saveApplication({
          app_id: appId.value,
          cart_item_id: cartId.value,
          product_id: m.value.id,
          reg: st.reg,
          use_kind: st.use_kind,
          from: st.from,
          band: st.band,
          uses: Number(st.uses),
          opt: docSt().opt,
          cu: st.cu,
          con: st.con,
          party: st.party,
          buyer: st.b
        }),
      '확인했습니다.'
    );
    if (r.from_app_id) {
      issued.value = [];
      canceled.value = false;
      router.replace({ query: { app: r.app_id } });
      toast('새 구매건으로 저장했습니다. 취소한 예전 건은 마이페이지에 그대로 남습니다.');
    }
    appId.value = r.app_id;
    justSaved.value = true;
  } catch (e) {
    dirty.value = true;
    if (String(e.code).startsWith('QUOTE')) await loadData(m.value.id);
  } finally {
    busy.value = false;
  }
}
/** 브라우저에서 신청서를 그려 PDF로 저장 (테스트 버전) */
async function saveSnapshotPdf(r) {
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
}
async function download() {
  busy.value = true;
  try {
    const r = await run(() => api.issueApplicationDoc({ app_id: appId.value }));
    if (usesServer()) await run(() => saveServerPdf('/application-docs/' + r.doc_no + '/pdf'));
    else await saveSnapshotPdf(r);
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
.step-h {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 20px 0 8px;
  font-size: 17px;
}
.step-h small {
  font-size: 13px;
  font-weight: 400;
}
.step-h.agree-title {
  flex-direction: column;
  gap: 0;
  margin: 14px 0 10px;
  color: #1e3a8a;
  font-size: 24px;
  font-weight: 800;
  text-align: center;
}
#qb-remake {
  margin-left: auto;
}
.agree-fixed {
  color: #94a3b8;
  cursor: default;
}
.agree-fixed.on {
  color: #475569;
  font-weight: 700;
}
.agree-fixed input {
  appearance: none;
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1.5px solid #cbd5e1;
  border-radius: 4px;
  background: #f8fafc;
}
.agree-fixed input:checked {
  border-color: #94a3b8;
  background: #94a3b8;
}
.agree-fixed input:checked::after {
  content: '✓';
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
}
.agree-help {
  margin: 0 0 8px;
  padding: 6px 12px;
  border-radius: 6px;
  background: #fff7ed;
  color: #9a3412;
  font-size: 14px;
}
.ag-tag {
  display: inline-block;
  margin-left: 4px;
  padding: 0 7px;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  background: #fff;
  color: #64748b;
  font-size: 12px;
  line-height: 18px;
}
.ag-tag.must {
  border-color: #fda4af;
  color: #be123c;
  font-weight: 700;
}
.req::after {
  content: ' *';
  color: #e11d48;
  font-weight: 700;
}
.ag-strong {
  color: #1e3a8a;
}
.panel.focus {
  border: 2px solid #1e3a8a;
  box-shadow: 0 4px 18px rgba(30, 58, 138, 0.14);
}
.confirm {
  margin-top: 12px;
  padding: 13px 16px;
  border: 1.5px solid #1e3a8a;
  border-radius: 8px;
  background: var(--tint);
  font-size: 15px;
}
#ag-uses {
  width: 72px;
  height: 32px;
  min-height: 0;
  padding: 2px 8px;
  text-align: right;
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
.regbar-more {
  color: var(--muted);
  font-size: 13.5px;
}
.regbar-more b {
  margin-left: 4px;
  color: var(--ink);
}
/* PC: 물질 상세처럼 위아래 간격을 줄여 스크롤을 짧게 (12-31) */
@media screen and (min-width: 801px) {
  .page :deep(h1) {
    margin-bottom: 8px;
  }
  .app-guide {
    padding: 6px 14px;
    margin-bottom: 6px;
  }
  .app-guide ul {
    grid-template-columns: auto auto;
    justify-content: start;
    gap: 2px 28px;
  }
  .regbar {
    margin-bottom: 6px;
    padding: 5px 14px;
  }
  .panel {
    padding: 10px 14px;
  }
  #quote-basis {
    padding: 7px 14px;
    margin-bottom: 6px !important;
  }
  #quote-basis .qb-sub {
    margin-top: 0;
  }
  .app-nm {
    margin: 0 0 4px;
  }
  .step-h {
    margin: 10px 0 4px;
  }
  .agree-help {
    margin-bottom: 4px;
  }
  .sheet th,
  .sheet td {
    padding: 3px 12px;
  }
  .sheet .group td {
    padding: 2px 12px;
  }
  .sheet tbody tr:not(.group) td small {
    display: inline;
  }
  .party {
    margin-top: 4px;
  }
  .grid.buyer {
    margin-top: 6px !important;
  }
  .grid.buyer th,
  .grid.buyer td {
    padding: 4px 12px;
  }
  .buyer .bline {
    margin: 2px 0;
  }
  .buyer .bline .field {
    height: 32px;
    min-height: 0;
    padding: 3px 10px;
  }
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
