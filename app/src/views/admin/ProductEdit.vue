<template>
  <div class="pe-head">
    <h1 id="ttl">{{ pid ? '상품 수정' : '상품 등록' }}</h1>
    <SectionNav v-if="ready" :items="SECS" />
  </div>
  <div v-if="ready" class="pe-main">
    <form id="pform" @submit.prevent="save('ALL')">
      <section class="panel cat" id="c-prod">
        <h2>
          <span class="catno">1</span>상품 <small class="muted">물질 기본 정보와 판매 구분</small
          ><button class="btn primary sec-save" type="button" data-sec="상품" @click="save('PRODUCT')">
            상품 저장
          </button>
        </h2>
        <div class="form pe-two">
          <h3 class="pe-g">물질 정보</h3>
          <label class="req">물질명</label><input id="p-name" v-model="p.name_ko" /> <label>영문명</label
          ><input id="p-en" v-model="p.name_en" @input="compareSoon" /> <label class="req">CAS No.</label>
          <div>
            <input id="p-cas" v-model="p.cas_no" @blur="checkCas" /><span v-if="dup" class="hint err" id="dup">{{
              dup
            }}</span>
          </div>
          <label class="req">KE 번호</label>
          <div>
            <input id="p-ke" v-model="p.ke_no" @input="compareSoon" /><span
              v-if="listed.text"
              class="hint"
              :class="listed.kind"
              id="p-listed"
              >{{ listed.text }}</span
            >
          </div>
          <h3 class="pe-g">판매 설정</h3>
          <label>판매 구분</label
          ><select id="p-sale" v-model="p.sale_yn">
            <option value="Y">판매</option>
            <option value="N">비판매</option>
          </select>
          <label>최대 톤수</label
          ><select id="p-max" v-model.number="p.max_band">
            <option v-for="(b, i) in BANDS" :key="i" :value="i">{{ b }}</option>
          </select>
          <label>화산협 구분</label>
          <div>
            <select id="p-kcia" v-model="p.kcia_yn">
              <option value="Y">화산협 (한국화학산업협회, KCIA)</option>
              <option value="N">비화산협</option></select
            ><span class="hint">신청서 양식과 워터마크가 정해집니다.</span>
          </div>
          <label>판매 상태</label>
          <div v-if="pid" id="p-state" class="pe-state">
            <span id="p-st" class="tag" :class="p.status_cd === 'ON_SALE' ? 'ok' : 'no'">{{
              p.status_cd === 'ON_SALE' ? '판매중' : '판매중지'
            }}</span>
            <div class="btns">
              <button class="btn" type="button" id="p-toggle" @click="toggle">
                {{ p.status_cd === 'ON_SALE' ? '판매중지' : '판매 재개' }}</button><button
                class="btn danger"
                type="button"
                id="p-del"
                @click="delAsk = true"
              >
                상품 삭제
              </button>
            </div>
          </div>
          <span v-else class="muted">저장하면 판매중이 됩니다.</span>
          <h3 class="pe-g">담당자</h3>
          <label>실무 담당자</label>
          <div class="pe-full">
            <div class="owner-row">
              <select
                id="p-owner"
                class="field"
                style="max-width: 200px"
                v-model.number="p.owner_admin_id"
                :disabled="!lead"
              >
                <option v-if="!p.owner_admin_id" :value="null">지정 안 됨</option>
                <option v-for="a in admins" :key="a.admin_id" :value="a.admin_id">{{ a.admin_nm }}</option>
              </select>
              <span id="p-team"
                >담당팀 <b>{{ team || '-' }}</b></span
              >
              <button v-if="pid" class="btn sm" type="button" id="p-owner-hist" @click="ownerHist = true">
                담당자 이력
              </button>
              <span class="muted" id="owner-hint" style="font-size: 13px">{{
                lead ? '구매요청을 처리하고 알림 메일을 받는 사람입니다.' : '본부장·팀장만 바꿀 수 있습니다'
              }}</span>
            </div>
          </div>
          <label class="req">견적 담당자</label>
          <div class="pe-full">
            <div class="inline" style="flex-wrap: wrap">
              <select class="field" id="q-name" style="max-width: 240px" v-model.number="p.quote_admin_id">
                <option v-for="a in admins" :key="a.admin_id" :value="a.admin_id">
                  {{ a.admin_nm }} ({{ a.position_nm }}, {{ a.dept_nm }})
                </option></select
              ><input
                class="field ro"
                id="q-title"
                tabindex="-1"
                readonly
                :value="qa.position_nm"
                placeholder="직책"
                style="max-width: 90px"
              /><input
                class="field ro"
                id="q-tel"
                tabindex="-1"
                readonly
                :value="qa.tel_no"
                placeholder="회사 전화번호"
                style="max-width: 150px"
              /><input
                class="field ro"
                id="q-mail"
                tabindex="-1"
                readonly
                :value="qa.email"
                placeholder="이메일"
                style="max-width: 200px"
              />
            </div>
            <span class="hint"
              >견적서에 이름·전화·이메일이 표시됩니다. 전화와 이메일은 [관리자 계정]에서 고칩니다.</span
            >
          </div>
        </div>
      </section>
      <section class="panel cat" id="c-price">
        <h2>
          <span class="catno">2</span>가격
          <small class="muted">견적서와 참조권 구매신청서에 쓰는 항목별 금액 · 판매물질만</small>
          <button class="btn primary sec-save" type="button" data-sec="가격" @click="save('PRICE')">가격 저장</button>
        </h2>
        <div id="prices">
          <div class="flags">
            <label class="check"
              ><input
                type="checkbox"
                id="p-noncarc"
                true-value="Y"
                false-value="N"
                v-model="p.noncarc_yn"
                :disabled="!lead"
              />
              비발암물질</label
            ><label class="check"
              ><input
                type="checkbox"
                id="p-carc"
                true-value="Y"
                false-value="N"
                v-model="p.carc_yn"
                :disabled="!lead"
              />
              발암물질 <small class="muted">둘 다 고르면 견적은 발암 금액</small></label
            >
            <label class="check"
              ><input
                type="checkbox"
                id="p-simple"
                true-value="Y"
                false-value="N"
                v-model="p.simple_yn"
                :disabled="!lead"
              />
              간소화 등록
              <small class="muted"
                >위해성 비용은 10톤 이상이고 전문가/소비자 용도가 있을 때만, 노출평가는 신규 1개 금액</small
              ></label
            >
          </div>
          <p v-if="!lead" class="muted" id="price-lock" style="font-size: 13px; margin: 0 0 6px">
            잠긴 금액은 본부장·팀장만 고칠 수 있습니다.
          </p>
          <h3 class="pe-g pg-top">{{ PRICE_TOPS[0] }}</h3>
          <div class="pe-ref">
            <ReferencePrice v-slot="{ item, label }" :price="price" :max-band="Number(p.max_band)" :fx="data.FX">
              <PriceInput
                v-if="price[item]"
                v-bind="inputOf(item)"
                v-model:cur="price[item].currency_cd"
                v-model:amt="price[item].price_amt"
                :label="label"
              />
            </ReferencePrice>
            <PriceGroupBox v-slot="{ item, label }" :group="groupOf('ref2')">
              <PriceInput
                v-if="price[item]"
                v-bind="inputOf(item)"
                v-model:cur="price[item].currency_cd"
                v-model:amt="price[item].price_amt"
                :label="label"
              />
            </PriceGroupBox>
          </div>
          <div class="pe-low">
            <ul class="pe-help">
              <li>금액이 없거나 0이면 '-'로 보입니다.</li>
              <li>시험자료 참조권이 '-'인 톤수는 구매자가 고를 수 없고 [구매 문의]가 나옵니다.</li>
            </ul>
            <h3 class="pe-g pg-top">{{ STAMP_TOP }}</h3>
            <div class="pg" id="stamp-ro">
              <h4>
                {{ LINE_NM.STAMP }}
                <small class="muted"
                  >모든 물질 공통 · <router-link to="/admin/quote-setting">양식 관리에서 고치기</router-link></small
                >
              </h4>
              <table>
                <thead>
                  <tr>
                    <th></th>
                    <th>후발등록</th>
                    <th>변경등록</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="f in stamps" :key="f.company_size_cd">
                    <th>{{ SIZE_NM[f.company_size_cd] }}</th>
                    <td>{{ comma(f.fee_amt) }}원</td>
                    <td>{{ comma(f.chg_fee_amt) }}원</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <h3 class="pe-g pg-top">{{ PRICE_TOPS[2] }}</h3>
          <div class="pe-consult">
            <div v-for="keys in CONSULTING" :key="keys[0]" class="pe-stack">
              <PriceGroupBox v-for="k in keys" :key="k" v-slot="{ item, label }" :group="groupOf(k)">
                <PriceInput
                  v-if="price[item]"
                  v-bind="inputOf(item)"
                  v-model:cur="price[item].currency_cd"
                  v-model:amt="price[item].price_amt"
                  :label="label"
                />
              </PriceGroupBox>
            </div>
          </div>
        </div>
      </section>
      <section class="panel cat" id="c-quote">
        <h2>
          <span class="catno">3</span>견적 <small class="muted">견적서에 들어가는 정보</small
          ><button class="btn primary sec-save" type="button" data-sec="견적" @click="save('QUOTE')">견적 저장</button>
        </h2>
        <div class="form">
          <h3 class="pe-g">견적서 비고</h3>
          <div class="tri-grid pe-pair pe-all">
            <QuoteNoteBox
              v-for="n in QUOTE_NOTES"
              :key="n.field"
              v-model:mode="p[n.modeKey]"
              v-model:text="p[n.textKey]"
              :field="n.field"
              :title="n.title"
              :common="commonNote(n.isChange)"
            />
          </div>
          <h3 class="pe-g">한국환경공단 안내 문구</h3>
          <div class="pe-all">
            <textarea
              id="p-keco"
              v-model="p.keco_note"
              :disabled="!hasGov"
              style="min-height: 58px; width: 100%"
            ></textarea>
            <span class="hint">{{
              hasGov
                ? '정부생산자료 가격이 있어 견적서와 신청서의 비고에 들어갑니다. 비우고 저장하면 넣지 않습니다.'
                : '② 가격에 정부생산자료 금액을 넣으면 쓸 수 있습니다.'
            }}</span>
          </div>
        </div>
        <div class="btns" style="margin-top: 12px">
          <button class="btn" type="button" id="q-prev" @click="previewQuote">📄 견적서 미리보기</button
          ><PreviewCase id="q-reg" v-model="quoteCase" :max="p.max_band" /><span class="muted" style="font-size: 12px"
            >저장 전 입력 내용으로, 이 물질의 비고와 환경공단 안내까지 견적서에 나오는 그대로 보여 줍니다.</span
          >
        </div>
      </section>
      <section class="panel cat" id="c-app">
        <h2>
          <span class="catno">4</span>참조권 구매신청서
          <small class="muted">물질마다 다른 부분만 넣습니다 · 비워 두면(공통 따름) 공통 양식 내용이 들어갑니다</small>
          <button class="btn primary sec-save" type="button" data-sec="참조권 구매신청서" @click="save('APP')">
            신청서 저장
          </button>
        </h2>
        <div class="tri-grid">
          <div class="tri" :class="{ 'is-cus': A.foot.m === 'cus', 'is-hide': A.foot.m === 'hide' }" data-f="foot">
            <div class="tri-h">
              <b>[별지 2] 판매 범위 각주</b
              ><small class="muted"> 이 물질에만 들어갑니다 · 비워 두면 각주를 넣지 않습니다</small>
            </div>
            <textarea
              class="field"
              id="a-foot"
              v-model="A.foot.t"
              @input="A.foot.m = A.foot.t.trim() ? 'cus' : 'inh'"
              placeholder="예) * 협의체의 최대 등록 톤수구간은 100톤 이상 1,000톤 미만으로 등록함에 따라 본 협의체는 1,000톤 미만 참조권만 판매"
            ></textarea>
          </div>
          <NoteModeBox
            v-model:mode="A.notes.m"
            v-model:text="notesTxt"
            field="a-notes"
            title="[별지 2] 비고 항목 · 후발등록"
            :common="(base.notes || []).join('\n')"
            common-from="공통 문구 · 참조권 신청서 양식에서 고칩니다 (여기서는 수정할 수 없음)"
            hidden-text="이 상품 신청서에는 비고 항목을 넣지 않습니다."
            help="한 줄에 한 항목, 번호도 직접 입력 (예: 1. …)"
          />
          <NoteModeBox
            v-model:mode="A.notesChg.m"
            v-model:text="notesChgTxt"
            field="a-notes-chg"
            title="[별지 2] 비고 항목 · 변경등록"
            :common="(baseChg.notes || []).join('\n')"
            common-from="공통 문구 · 참조권 신청서 양식에서 고칩니다 (여기서는 수정할 수 없음)"
            hidden-text="이 상품 신청서에는 비고 항목을 넣지 않습니다."
            help="한 줄에 한 항목, 번호도 직접 입력 (예: 1. …)"
          />
          <div class="tri" :class="{ 'is-hide': p.alpha_yn === 'N' }" data-f="alpha">
            <div class="tri-h">
              <b>α(노출 시나리오) 안내 박스</b>
              <small class="alpha-where">비고에 (α)가 포함된 문장의 하단에 들어갑니다 · 여기서는 보기만 합니다.</small
              ><span class="seg3"
                ><label v-for="[v, name] in ALPHA_MODES" :key="v"
                  ><input type="radio" name="a-alpha" :value="v" v-model="p.alpha_yn" /> {{ name }}</label
                ></span
              >
            </div>
            <template v-if="p.alpha_yn !== 'N' && alphaText.length">
              <p id="a-alpha" class="alpha-kind">
                <small>② 가격에서 고른 구분</small><b>{{ alphaKindName }}</b>
              </p>
              <AlphaPreview id="a-alpha-text" :lines="alphaText" :inherited="true" />
            </template>
            <div class="inh" id="i-alpha">{{ alphaHint }}</div>
          </div>
        </div>
        <div class="btns" style="margin-top: 12px">
          <button class="btn" type="button" id="a-prev" @click="preview">📄 신청서 미리보기</button
          ><PreviewCase id="a-reg" v-model="prevCase" :max="p.max_band" /><span class="muted" style="font-size: 12px"
            >저장 전 입력 내용으로 공통 양식과 합쳐 보여 줍니다. 노란색은 이 상품에서 넣은 부분입니다.</span
          >
        </div>
        <p class="muted" style="font-size: 12px; margin: 8px 0 0">
          약관·별지 1·별지 3과 '공통 따름'에 들어가는 [별지 2] 공통 문구(비고)는 '참조권 신청서 양식'에서 고칩니다.
        </p>
      </section>
      <div class="btns end savebar">
        <router-link class="btn ghost" to="/admin/products">목록</router-link
        ><button class="btn primary">전체저장</button>
      </div>
    </form>
    <div v-if="pid" class="panel cat" id="c-hist">
      <h2>
        <span class="catno">5</span>현재 가격
        <button class="btn sm" type="button" id="ph-open" style="margin-left: auto" @click="histOpen = !histOpen">
          {{ histOpen ? '접기' : '펼치기' }}</button><button
          v-if="histOpen"
          class="btn sm"
          type="button"
          id="ph-more"
          @click="histAll = !histAll"
        >
          {{ histAll ? '현재 가격만 보기' : '세부 변경이력 보기' }}
        </button>
      </h2>
      <div v-if="histOpen" id="ph">
        <PriceHistView :data="hist" :brief="!histAll" :stamps="histAll ? [] : stamps" />
      </div>
    </div>
  </div>
  <Modal v-if="prev" title="신청서 미리보기 (A4)" wide a4 @close="prev = ''"
    ><p class="muted" style="font-size: 13px; margin: 0 0 8px">
      노란색: 이 상품에서 직접 넣은 부분 · 회색 줄: 표시 안 함으로 뺀 부분 (구매자 PDF에는 색이 없습니다)
    </p>
    <div v-html="prev"></div>
    <template #foot
      ><button class="btn ghost" @click="prev = ''">닫기</button
      ><button class="btn primary" data-apdf @click="prevPdf">PDF 다운로드 (구매자 양식과 동일)</button></template
    ></Modal
  >
  <Modal v-if="delAsk" title="상품 삭제" compact @close="delAsk = false"
    ><p>
      <span class="nm1" style="--nmw: 60%" :title="p.name_ko">{{ p.name_ko }}</span>
      <span class="muted"> CAS No. {{ p.cas_no }}</span>
    </p>
    <p>이 상품을 삭제할까요?</p>
    <p class="cm-sub">발급한 견적과 구매 기록은 남습니다.</p>
    <template #foot
      ><button class="btn ghost" @click="delAsk = false">취소</button
      ><button class="btn danger" data-ok @click="del">삭제</button></template
    ></Modal
  >
  <QuoteModal
    v-if="shownQuote"
    :snapshot="shownQuote"
    title="견적서 미리보기 · 저장 전 내용"
    view-only
    @close="shownQuote = null"
  />
  <OwnerHistory v-if="ownerHist" :product-id="pid" @close="ownerHist = false" />
</template>
<script setup>
import { parseCas, normCas, CAS_ERR } from '@/domain/search';
import { fillFrom, substanceBook, substanceErrors, substanceWarnings } from '@/domain/substance';
import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTabTitle } from '@/composables/adminTabs';
import Modal from '@/components/Modal.vue';
import OwnerHistory from '@/components/OwnerHistory.vue';
import PriceHistView from '@/components/PriceHistView.vue';
import PriceGroupBox from '@/components/PriceGroupBox.vue';
import PriceInput from '@/components/PriceInput.vue';
import ReferencePrice from '@/components/ReferencePrice.vue';
import SectionNav from '@/components/SectionNav.vue';
import { PRICE_GROUPS, PRICE_TOPS, STAMP_TOP, isWonOnly } from '@/domain/priceGroups';
import { api } from '@/api';
import { casName, short } from '@/domain/format';
import { run, toast } from '@/composables/ui';
import { docsFor } from '@/composables/docs';
import { mockAdmin } from '@/domain/docs';
import { savePdf } from '@/domain/docs';
import { BANDS, SIZE_NM, localYmd } from '@/domain/format';
import { LINE_NM } from '@/domain/order';
import { NOTE_MODE_CD, NOTE_MODE_OF, quoteNotesOf } from '@/domain/noteMode';
import { caseValue, previewCase } from '@/domain/previewCase';
import { productQuote } from '@/domain/sampleQuote';
import PreviewCase from '@/components/PreviewCase.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import QuoteNoteBox from '@/components/QuoteNoteBox.vue';
import NoteModeBox from '@/components/NoteModeBox.vue';
import { ALPHA_KINDS, alphaKindOf, commonAlphaLines, hasAlphaMark } from '@/domain/alphaBox';
import { pricesOf, KECO_NOTE } from '@/domain/docShared';
import AlphaPreview from '@/components/AlphaPreview.vue';
import { canEditPrice } from '@/domain/permission';
import { formKey } from '@/domain/docs-v2';
import { useAdmin } from '@/composables/admin';
const { me, lead } = useAdmin();
const role = computed(() => (me.value ? me.value.role : ''));
// 가격 묶음(FR-43): 순서·이름은 domain/priceGroups.js, 고칠 수 있는 사람은 항목의 edit_cd (FR-86)
const editCd = computed(() => Object.fromEntries(items.value.map(x => [x.item_cd, x.edit_cd])));
const groupOf = key => PRICE_GROUPS.find(g => g.key === key);
const CONSULTING = [['exp'], ['cu', 'doc']]; // 3. 컨설팅 비용의 왼쪽과 오른쪽 상자
const inputOf = item => ({
  item,
  format: comma,
  disabled: !canEditPrice(role.value, editCd.value[item]),
  wonOnly: isWonOnly(item)
});
// 견적서 비고 (FR-85)
const QUOTE_NOTES = [
  { field: 'p-memo', title: '후발등록', modeKey: 'quote_note_mode', textKey: 'quote_note', isChange: false },
  { field: 'p-memo-chg', title: '변경등록', modeKey: 'quote_note_chg_mode', textKey: 'quote_note_chg', isChange: true }
];
const commonNote = isChange => (data.value && data.value.QSET[isChange ? 'notes_chg' : 'notes']) || '';
const route = useRoute(),
  router = useRouter();
const setTab = useTabTitle(); // 탭 이름은 '상품 + CAS 번호', 전체 물질명은 마우스를 올리면 (FR-77)
const pid = ref(route.params.id ? +route.params.id : null),
  ready = ref(false),
  items = ref([]),
  admins = ref([]),
  data = ref(null),
  hist = ref(null),
  dup = ref(''),
  prev = ref(''),
  delAsk = ref(false),
  ownerHist = ref(false),
  stamps = ref([]); // 정부수입인지(기업 구분별): 보기만
// 제목 줄의 바로가기 (FR-41)
const SECS = [
  { id: 'c-prod', t: '상품' },
  { id: 'c-price', t: '가격' },
  { id: 'c-quote', t: '견적' },
  { id: 'c-app', t: '구매신청서' },
  ...(pid.value ? [{ id: 'c-hist', t: '현재 가격' }] : [])
];
const DEFAULT_KECO = KECO_NOTE.join('\n');
const p = reactive({
  product_id: null,
  name_ko: '',
  name_en: '',
  cas_no: '',
  ke_no: '',
  sale_yn: 'Y',
  kcia_yn: 'Y',
  max_band: 3,
  owner_admin_id: null,
  quote_admin_id: 1,
  quote_note: '',
  quote_note_chg: '',
  quote_note_mode: 'inh',
  quote_note_chg_mode: 'inh',
  carc_yn: 'N',
  noncarc_yn: 'Y',
  keco_note: DEFAULT_KECO,
  simple_yn: 'N',
  alpha_yn: 'Y',
  status_cd: 'ON_SALE'
});
const price = reactive({});
const A = reactive({
  foot: { m: 'inh', t: '' },
  notes: { m: 'inh', list: [] },
  notesChg: { m: 'inh', list: [] }
});
const notesTxt = ref('');
const notesChgTxt = ref('');
const baseChg = computed(() => (data.value && data.value.COMMONAPP[formKey(p.kcia_yn === 'Y', 'UP')]) || {});

const team = computed(() => (admins.value.find(a => a.admin_id === p.owner_admin_id) || {}).dept_nm); // 실무 담당자의 부서 (FR-41)
const qa = computed(() => admins.value.find(a => a.admin_id === p.quote_admin_id) || {});
const base = computed(() =>
  data.value ? data.value.COMMONAPP[formKey(p.kcia_yn === 'Y', 'NEW')] : { foot: '', notes: [] }
);
// α 안내 문구: 입력 중인 가격을 후발등록 기준으로 넣어 보여 준다. 비발암·발암 가운데 고른 것만 나온다 (FR-63)
const notesNow = computed(() =>
  A.notes.m === 'cus' ? notesTxt.value : A.notes.m === 'inh' ? (base.value.notes || []).join() : ''
);
const hasGov = computed(() =>
  [0, 1, 2, 3].some(b => +String((price['G' + b] || {}).price_amt || 0).replace(/,/g, '') > 0)
);
const ALPHA_MODES = [
  ['Y', '공통 사용'],
  ['N', '표시 안 함']
];
const alphaText = computed(() => {
  if (!data.value) return [];
  const m = draftMock();
  return commonAlphaLines(data.value.ALPHA, m, pricesOf(m), { reg: 'NEW' });
});
const alphaKindName = computed(() => ALPHA_KINDS.find(k => k[0] === alphaKindOf(draftMock()))[1]);
const alphaHint = computed(() => {
  if (p.alpha_yn === 'N') return '이 상품 신청서에는 α 안내 박스를 넣지 않습니다.';
  if (p.simple_yn === 'Y') return '간소화 등록 물질이라 α 안내 박스를 넣지 않습니다.';
  if (!alphaText.value.length) return '② 가격에 노출평가 금액이 없어 α 안내 박스를 넣지 않습니다.';
  const amount = '금액은 ② 가격에서 자동으로 들어갑니다(후발등록 기준). 문구는 참조권 신청서 양식에서 고칩니다.';
  return hasAlphaMark(notesNow.value)
    ? amount
    : '후발등록 비고에 (α)가 없어 후발등록 신청서에는 나오지 않습니다. ' + amount;
});
// 금액: 숫자만, 3자리마다 쉼표 (저장할 때 쉼표를 뺀다)
function comma(v) {
  const d = String(v ?? '')
    .replace(/[^0-9]/g, '')
    .replace(/^0+(?=\d)/, '');
  return d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
}
async function load() {
  [items.value, admins.value, data.value, stamps.value] = await Promise.all([
    api.getPriceItems({}),
    api.listAdmins(),
    api.adminDocData(),
    api.getStampFees({})
  ]);
  items.value.sort((a, b) => a.sort_ord - b.sort_ord);
  items.value.forEach(x => {
    price[x.item_cd] = { currency_cd: 'KRW', price_amt: '' };
  });
  if (pid.value) {
    const d = await api.getProductAdmin({ product_id: pid.value });
    Object.keys(p).forEach(k => {
      if (k in d) p[k] = d[k];
    });
    Object.assign(p, quoteNotesOf(d));
    p.keco_note = p.keco_note ?? DEFAULT_KECO; // 저장한 적이 없으면 기본 문구
    p.alpha_yn = p.alpha_yn || 'Y';
    d.prices.forEach(r => {
      price[r.item_cd] = { currency_cd: r.currency_cd, price_amt: r.price_amt == null ? '' : comma(r.price_amt) };
    });
    d.app_texts.forEach(t => {
      const v = t.content_json ? JSON.parse(t.content_json) : null;
      if (t.field_cd === 'FOOT') {
        A.foot.t = (t.mode_cd === 'CUSTOM' && v) || '';
        A.foot.m = A.foot.t ? 'cus' : 'inh';
      }
      if (t.field_cd === 'NOTES') {
        A.notes.m = NOTE_MODE_OF[t.mode_cd];
        A.notes.list = v || [];
      }
      if (t.field_cd === 'NOTES_CHG') {
        A.notesChg.m = NOTE_MODE_OF[t.mode_cd];
        A.notesChg.list = v || [];
      }
    });
    notesTxt.value = A.notes.list.join('\n');
    notesChgTxt.value = A.notesChg.list.join('\n');
    hist.value = await api.getPriceHistory({ product_id: pid.value });
    setTab(p.cas_no, { title: '상품', tip: `상품 등록·수정 ${p.name_ko} (${p.cas_no})` });
    await compare();
  } else {
    if (lead.value) p.owner_admin_id = (admins.value.find(a => a.role_cd === 'STAFF') || admins.value[0]).admin_id;
    p.quote_admin_id = (admins.value.find(a => a.role_cd === 'LEAD') || admins.value[0]).admin_id;
  }
  ready.value = true;
}
function dupCheck() {
  // CAS 번호: 표준 모양으로 바꾸고 확인 숫자 검사 (FR-40)
  if (!p.cas_no.trim()) {
    dup.value = '';
    return;
  }
  const c = parseCas(p.cas_no);
  if (!c.ok) {
    dup.value = CAS_ERR;
    return;
  }
  p.cas_no = c.std;
  const d = data.value.products.find(x => normCas(x.cas) === c.std && x.id !== pid.value);
  dup.value = d ? '이미 등록된 CAS 번호입니다 (' + short(d.name) + ').' : '';
}
// 기존화학물질 목록과 비교 (FR-90): CAS를 넣으면 빈 KE 번호와 영문명을 채운다. 앞서 채운 값은 CAS를 고치면 함께 바꾼다
const listed = reactive({ kind: '', text: '' }); // kind: err(저장 안 됨) 또는 warn(저장 가능)
let filled = {};
async function checkCas() {
  dupCheck();
  if (dup.value) return;
  const book = await readBook();
  const values = fillFrom(p.cas_no, book) || {};
  for (const key of ['ke_no', 'name_en']) {
    const untouched = !p[key].trim() || p[key] === filled[key];
    if (untouched && p.cas_no.trim()) p[key] = values[key] || '';
  }
  filled = values;
  await compare();
}
async function readBook() {
  const { in_use, rows } = await api.matchSubstance({ cas_no: p.cas_no, ke_no: p.ke_no });
  return substanceBook(in_use, rows);
}
async function compare() {
  const [cas, ke] = [p.cas_no, p.ke_no],
    book = await readBook();
  if (cas !== p.cas_no || ke !== p.ke_no) return; // 기다리는 동안 더 고쳤으면 그때의 비교에 맡긴다
  const errors = substanceErrors(p, book).map(e => e.text),
    warnings = substanceWarnings(p, book).map(w => `${w.reason}: ${w.change}`);
  listed.kind = errors.length ? 'err' : warnings.length ? 'warn' : '';
  listed.text = [...errors, ...warnings].join(' ');
}
let timer;
function compareSoon() {
  clearTimeout(timer);
  timer = setTimeout(compare, 250); // 쓰는 동안 비교해 두어, 저장 단추를 누르는 순간에 안내가 바뀌지 않게 한다
}
const linesOf = text =>
  text
    .split('\n')
    .map(t => t.trim())
    .filter(Boolean);
function appRows() {
  const listRow = (field_cd, mode, text) => ({
    field_cd,
    mode_cd: NOTE_MODE_CD[mode],
    content_json: mode === 'cus' ? JSON.stringify(linesOf(text)) : null
  });
  return [
    {
      field_cd: 'FOOT',
      mode_cd: NOTE_MODE_CD[A.foot.m],
      content_json: A.foot.m === 'cus' ? JSON.stringify(A.foot.t.trim()) : null
    },
    listRow('NOTES', A.notes.m, notesTxt.value),
    listRow('NOTES_CHG', A.notesChg.m, notesChgTxt.value)
  ];
}
const NM = { PRODUCT: '상품', PRICE: '가격', QUOTE: '견적', APP: '참조권 구매신청서' };
async function save(section) {
  const r = await run(() =>
    api.saveProduct({
      section,
      product: {
        ...p,
        quote_note_mode_cd: NOTE_MODE_CD[p.quote_note_mode],
        quote_note_chg_mode_cd: NOTE_MODE_CD[p.quote_note_chg_mode],
        keco_note: p.keco_note.trim() === DEFAULT_KECO ? null : p.keco_note // 기본 문구 그대로면 null, 비우면 넣지 않음
      },
      prices: Object.keys(price).map(k => ({
        item_cd: k,
        currency_cd: price[k].currency_cd,
        price_amt: String(price[k].price_amt).replace(/,/g, '').trim()
      })),
      app_texts: appRows()
    })
  );
  toast(
    section === 'ALL'
      ? '저장했습니다. 구매자가 견적서를 볼 때 견적 담당자 ' + qa.value.admin_nm + '의 정보가 들어갑니다.'
      : "'" + NM[section] + "' 항목만 저장했습니다."
  );
  if (!pid.value) {
    pid.value = r.product_id;
    router.replace('/admin/products/' + r.product_id);
  } else hist.value = await api.getPriceHistory({ product_id: pid.value });
  data.value = await api.adminDocData();
}
function draftMock() {
  const pr = {};
  Object.keys(price).forEach(k => {
    const v = String(price[k].price_amt).replace(/,/g, '').trim();
    pr[k.toLowerCase()] = [v === '' ? null : +v, price[k].currency_cd];
  });
  return {
    id: pid.value || 0,
    name: p.name_ko || '(물질명)',
    en: p.name_en || p.name_ko || 'Substance',
    cas: p.cas_no || '000-00-0',
    ke: p.ke_no,
    max: p.max_band,
    sale: p.sale_yn === 'Y',
    kcia: p.kcia_yn === 'Y',
    price: pr,
    memo: p.quote_note,
    memo_chg: p.quote_note_chg,
    memo_mode: NOTE_MODE_CD[p.quote_note_mode],
    memo_chg_mode: NOTE_MODE_CD[p.quote_note_chg_mode],
    carc: p.carc_yn === 'Y',
    noncarc: p.noncarc_yn === 'Y',
    keco_note: p.keco_note,
    alpha_off: p.alpha_yn === 'N',
    simple: p.simple_yn === 'Y',
    qm: mockAdmin(qa.value),
    app: {
      foot: { ...A.foot },
      notes_chg: {
        m: A.notesChg.m,
        list: linesOf(notesChgTxt.value)
      },
      notes: {
        m: A.notes.m,
        list: linesOf(notesTxt.value)
      }
    }
  };
}
const histOpen = ref(false), // ⑤ 현재 가격: 처음에는 접어 둔다 (FR-43)
  histAll = ref(false); // 펼치면 현재 가격만
/** 미리볼 구분. 고르지 않았으면 이 상품의 화산협 구분을 따른다 */
function usePreviewCase() {
  const picked = ref('');
  return computed({
    get: () => picked.value || caseValue(p.kcia_yn === 'Y', 'NEW'),
    set: v => (picked.value = v)
  });
}
const prevCase = usePreviewCase(), // ④ 신청서
  quoteCase = usePreviewCase(), // ③ 견적서
  shownQuote = ref(null);
function previewQuote() {
  shownQuote.value = productQuote(data.value, draftMock(), previewCase(quoteCase.value));
  if (!shownQuote.value) toast('② 가격에 이 등록 구분으로 보여 줄 시험자료 참조권 금액이 없습니다.');
}
let PD = null,
  pm = null,
  pst = null;
async function preview() {
  const { kcia, reg } = previewCase(prevCase.value);
  pm = { ...draftMock(), kcia };
  PD = await docsFor({ ...data.value, products: [pm] });
  let band = 0;
  for (let b = 0; b <= pm.max; b++)
    if (PD.bandOk(pm, b)) {
      band = b;
      break;
    }
  // 톤수 상향은 금액이 있는 다음 구간으로 (없으면 바로 위 구간)
  const from = reg === 'UP' ? band : null;
  if (from != null) band = [1, 2, 3].find(b => b > from && b <= pm.max && PD.bandOk(pm, b)) || Math.min(from + 1, 3);
  pst = {
    reg,
    from,
    band,
    uses: 1,
    cu: 'X',
    opt: { doc: false, exp: false, risk: band >= 1 },
    b: {
      co: '(구매자 업체명)',
      no: '',
      addr: '(구매자 주소)',
      ceo: '(대표이사)',
      date: localYmd(new Date())
    }
  };
  prev.value = PD.fullApp(pm, pst, '', true);
}
async function prevPdf() {
  const box = document.createElement('div');
  box.className = 'pdf-stage';
  box.innerHTML = PD.fullApp(pm, pst, '', false);
  document.body.appendChild(box);
  await savePdf(box.firstChild, '참조권 구매신청서_미리보기_' + pm.cas + '.pdf', true);
  box.remove();
}
async function toggle() {
  const s = p.status_cd === 'ON_SALE' ? 'STOPPED' : 'ON_SALE';
  await run(() => api.setProductStatus({ product_id: pid.value, status_cd: s }));
  p.status_cd = s;
  toast(casName(p) + ': ' + (s === 'ON_SALE' ? '판매중' : '판매중지 · 검색 결과에 나오지 않습니다.'));
}
async function del() {
  await run(() => api.deleteProduct({ product_id: pid.value }), '삭제했습니다.');
  router.push('/admin/products');
}
onMounted(load);
</script>
<style scoped src="@/styles/price-box.css"></style>
<style scoped>
/* 제목 줄: 탭 바로 아래에 붙어 있어 바로가기가 늘 보인다 */
.pe-head {
  position: sticky;
  top: 91px;
  z-index: 8;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  margin: -12px -20px 8px;
  padding: 6px 20px;
  background: #f1f5f9;
}
.a-main .pe-head h1 {
  margin: 0;
}
.panel.cat {
  margin-bottom: 10px;
  padding: 12px 16px;
  scroll-margin-top: 142px; /* 붙어 있는 제목 줄의 아래 */
}
.panel.cat h2 {
  margin: 0 0 6px;
  padding-bottom: 7px;
  border-bottom: 1px solid #e2e8f0;
  font-size: 16px;
}
.sec-save {
  margin-left: auto;
}
/* 묶음 소제목 */
.pe-g {
  grid-column: 1 / -1;
  margin: 8px 0 2px;
  padding-left: 8px;
  border-left: 3px solid #93c5fd;
  font-size: 13.5px;
  color: #1e3a8a;
}
.pe-g:first-child {
  margin-top: 0;
}
.pe-g.pg-top {
  margin-top: 12px;
  font-size: 16px;
}
/* ① 한 줄에 두 항목 */
.form.pe-two {
  grid-template-columns: 88px minmax(0, 1fr) 88px minmax(0, 1fr);
  gap: 6px 14px;
}
.pe-two .hint {
  display: block;
  margin: 2px 0 0;
}
.pe-full {
  grid-column: 2 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}
.pe-full .hint {
  margin: 0;
}
.pe-full .inline {
  gap: 6px;
}
.pe-state {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pe-state .btns {
  margin: 0;
}
.owner-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  width: 100%;
  font-size: 13px;
}
#dup,
#p-listed.err {
  color: #be123c;
}
#p-listed.warn {
  color: #b45309;
}
/* 견적 담당자 직책·전화·메일: 관리자 계정에서 자동으로 들어오는 값이라 보기만 (클릭·선택 안 됨) */
.field.ro {
  background: #f1f5f9;
  color: #64748b;
  border-color: #e2e8f0;
  pointer-events: none;
  user-select: none;
  cursor: default;
}
/* ② 가격: 나란한 상자는 아래 선을 맞춘다 */
.flags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 22px;
}
.pe-ref {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 372px;
  gap: 10px;
}
.pe-low {
  width: calc(100% - 382px);
  margin-top: 6px;
}
.pe-low .pe-g {
  margin: 6px 0 4px;
}
.pe-help {
  margin: 0;
  padding: 5px 12px 5px 28px;
  border-radius: 8px;
  background: #f8fafc;
  color: #475569;
  font-size: 12.5px;
  line-height: 1.55;
}
#stamp-ro td {
  width: 110px;
}
#stamp-ro td,
#stamp-ro thead th {
  text-align: right;
}
.pe-consult {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
}
.pe-stack {
  display: grid;
  gap: 8px;
}
/* ③ 견적, ④ 신청서 */
.pe-all {
  grid-column: 1 / -1;
}
.pe-pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.pe-main :deep(.nm-common),
.pe-main :deep(.qn-common) {
  padding: 6px 10px;
  font-size: 12.5px;
  line-height: 1.45;
}
.pe-main :deep(.qn-text) {
  min-height: 52px;
}
.pe-main :deep(.tri .nm-text) {
  min-height: 200px;
}
.alpha-where {
  color: #b45309;
  font-size: 13.5px;
  font-weight: 700;
}
.alpha-kind {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 0;
}
.alpha-kind small {
  color: #64748b;
}
.alpha-kind b {
  padding: 4px 14px;
  border-radius: 6px;
  background: #1e3a8a;
  color: #fff;
  font-size: 15px;
}
/* 창이 좁으면 나란한 상자를 위아래로 */
@media screen and (max-width: 1480px) {
  .pe-ref,
  .pe-consult {
    grid-template-columns: minmax(0, 1fr);
  }
  .pe-low {
    width: 100%;
  }
}
</style>
