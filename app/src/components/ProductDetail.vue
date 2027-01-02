<!-- 견적 조건 선택. 비판매 물질은 구매 문의 (SCR-P-02-1 로그인 안내 / SCR-M-04 상세) — 목업 detail() 과 같은 구성 -->
<template>
  <Modal v-if="d && d.locked" title="로그인 후 볼 수 있습니다" compact @close="$emit('close')">
    <div class="center-msg">
      <div class="big">🔒</div>
      <p>견적 조건과 금액은 회원에게만 보여 드립니다.</p>
    </div>
    <template #foot
      ><router-link class="btn ghost" to="/signup">회원가입</router-link
      ><router-link class="btn primary" :to="{ name: 'login', query: { next: $route.fullPath } }"
        >로그인</router-link
      ></template
    >
  </Modal>
  <Modal
    v-else-if="d && !added && !ask && !dup"
    :title="remake ? '견적서 재작성' : sale ? '견적 조건 선택' : '구매 문의'"
    :wide="sale"
    :stick="sale"
    @close="$emit('close')"
  >
    <p v-if="remake" class="note rm-note">
      조건을 바꾸고 [새 견적서 발급]을 누르면 새 번호로 발급되고, 신청서도 새 견적서를 따릅니다.
    </p>
    <div class="pd-head" :class="{ stacked: !sale }">
      <b class="nm1" style="--nmw: 100%" :title="d.name_ko + (d.name_en ? ' · ' + d.name_en : '')"
        >{{ d.name_ko }} <small class="muted">{{ d.name_en }}</small></b
      >
      <dl class="kv pd-kv">
        <div>
          <dt>CAS 번호</dt>
          <dd>{{ d.cas_no }}</dd>
        </div>
        <div>
          <dt>KE 번호</dt>
          <dd>{{ d.ke_no }}</dd>
        </div>
        <div>
          <dt>최대 등록톤수</dt>
          <dd>{{ BANDS[d.max_band] }}</dd>
        </div>
        <template v-if="sale">
          <div>
            <dt>간소화 대상</dt>
            <dd>{{ simpleText(d) }}</dd>
          </div>
          <div>
            <dt>발암 여부</dt>
            <dd>{{ hazardText(d) }}</dd>
          </div>
        </template>
      </dl>
    </div>
    <!-- 문의로만 진행하는 물질: 톤수마다 [구매 문의] (FR-19) -->
    <template v-if="!sale">
      <p class="note">이 물질은 문의로 진행합니다. 필요한 톤수의 [구매 문의]를 누르면 담당자가 연락드립니다.</p>
      <p class="sec">등록 톤수 <small class="muted">(톤/년)</small></p>
      <div class="tons" id="tons">
        <div v-for="b in bandList" :key="b.band" class="ask-row">
          <span>{{ BANDS[b.band] }}</span>
          <button class="btn sm" type="button" data-act="ask" :data-band="b.band" @click="ask = { band: b.band }">
            구매 문의
          </button>
        </div>
      </div>
    </template>
    <div v-else class="pd-cols">
      <div class="pd-in">
        <section class="card">
          <h3><span class="no">1</span>등록 구분</h3>
          <div class="picks" id="pick-reg">
            <label
              ><input type="radio" name="reg" value="NEW" v-model="kind" />
              <span>후발등록 <small>처음 등록</small></span></label
            ><label
              ><input type="radio" name="reg" value="CHG" v-model="kind" />
              <span>변경등록 <small>톤수 상향·용도 추가</small></span></label
            >
          </div>
          <div v-if="kind === 'CHG'" class="picks sub" id="pick-chg">
            <label><input type="radio" name="chg" value="UP" v-model="chg" /> <span>톤수 상향</span></label
            ><label><input type="radio" name="chg" value="ADD" v-model="chg" /> <span>용도 추가</span></label>
          </div>
        </section>
        <section class="card">
          <h3>
            <span class="no">2</span>{{ reg === 'ADD' ? '현재 등록 톤수' : '등록 톤수' }}
            <small class="muted"
              >톤/년<template v-if="reg === 'UP'"> · 금액은 참조권 가격(운영비용 제외)</template
              ><template v-if="reg === 'NEW'"> · 금액은 협의체 참조권(운영비용 포함)</template></small
            >
          </h3>
          <div :class="{ two: reg === 'UP' }">
            <div v-for="l in tonLists" :key="l.id">
              <p v-if="l.title" class="sub-t">{{ l.title }}</p>
              <div class="tons" :id="l.id">
                <template v-for="b in l.rows" :key="b.band">
                  <div v-if="b.ask" class="ask-row">
                    <span>{{ BANDS[b.band] }} <small class="muted">별도 문의</small></span>
                    <small v-if="manual" class="muted">가격 없음</small
                    ><button
                      v-else
                      class="btn sm"
                      type="button"
                      data-act="ask"
                      :data-band="b.band"
                      @click="ask = b.ask"
                    >
                      구매 문의
                    </button>
                  </div>
                  <label v-else :class="{ off: b.off }"
                    ><span
                      ><input
                        type="radio"
                        :name="l.name"
                        :value="b.band"
                        :checked="l.value === b.band"
                        :disabled="b.off"
                        @change="l.set(b.band)"
                      />
                      {{ BANDS[b.band] }}</span
                    ><span v-if="priceAt(b) != null" class="price">{{ num(priceAt(b)) }}원</span></label
                  >
                </template>
              </div>
            </div>
          </div>
          <p v-if="noFrom && !manual" class="muted from-ask" id="from-ask">
            기존 톤수의 금액이 없으면
            <button type="button" class="ask-link" data-act="ask-from" @click="ask = noFrom">담당자에게 문의</button>해
            주세요.
          </p>
          <dl v-if="up" class="cmp" id="up-cmp">
            <div>
              <dt>변경 {{ BANDS[band] }}</dt>
              <dd>{{ num(up.to) }}원</dd>
            </div>
            <i aria-hidden="true">−</i>
            <div>
              <dt>기존 {{ BANDS[from] }}</dt>
              <dd>{{ num(up.from) }}원</dd>
            </div>
            <i aria-hidden="true">=</i>
            <div class="diff">
              <dt>받는 금액(차액)</dt>
              <dd>{{ num(up.diff) }}원</dd>
            </div>
          </dl>
        </section>
        <section class="card">
          <h3><span class="no">3</span>{{ reg === 'ADD' ? '추가할 용도 수' : '용도 수' }}</h3>
          <div v-if="reg === 'UP'" class="picks sub use-kind" id="pick-use">
            <label
              ><input type="radio" name="usekind" value="SAME" v-model="useKind" />
              <span>{{ USE_KIND_NM.SAME }}</span></label
            ><label
              ><input type="radio" name="usekind" value="ADD" v-model="useKind" />
              <span>{{ USE_KIND_NM.ADD }}</span></label
            >
          </div>
          <div v-for="r in useRows" :key="r.id" class="use-row uses">
            <label :for="r.id"
              >{{ r.nm }} <small v-if="reg === 'UP' && useKind === 'SAME'" class="muted">(기존 용도 수)</small></label
            >
            <input :id="r.id" class="field" type="number" :min="r.min" :max="USES_MAX" step="1" v-model="r.v.value" />
            <span class="step-btns"
              ><button type="button" :aria-label="r.nm + ' 늘리기'" :disabled="total >= USES_MAX" @click="addUse(r, 1)">
                ▲</button
              ><button
                type="button"
                :aria-label="r.nm + ' 줄이기'"
                :disabled="r.v.value <= r.min"
                @click="addUse(r, -1)"
              >
                ▼
              </button></span
            >
            개
          </div>
        </section>
        <section class="card" id="opts">
          <h3><span class="no">4</span>선택 항목 <small class="muted">필요한 것만 고르세요</small></h3>
          <template v-for="g in optGroups" :key="g.t">
            <p class="sub-t">{{ g.t }}</p>
            <label
              v-for="o in g.list"
              :key="o.k"
              class="opt"
              :class="{ off: !o.can, on: o.can && o.on, fixed: o.must }"
              :data-opt="o.k"
              ><input
                type="checkbox"
                :name="'o-' + o.k"
                :checked="o.on"
                :disabled="!o.can || o.must"
                @change="opt[o.k] = $event.target.checked"
              />
              <span class="opt-nm"
                ><b v-if="o.must" class="must">필수</b>{{ o.nm }}
                <small v-if="o.note" class="muted">{{ o.note }}</small></span
              >
              <span v-if="o.price" class="opt-krw"
                ><small v-if="o.price.cnt > 1" class="muted">{{ num(o.price.unit) }}원 × {{ o.price.cnt }}</small
                >{{ num(o.price.krw) }}원</span
              ></label
            >
          </template>
        </section>
      </div>
      <aside class="pd-sum" aria-label="금액">
        <h3>금액</h3>
        <p v-if="band == null || (reg === 'UP' && from == null)" class="note" id="no-band">
          고를 수 있는 톤수 구간이 없습니다. 필요한 구간의 [구매 문의]를 이용해 주세요.
        </p>
        <p v-else-if="amt && amt.error" class="err" id="order-err" role="alert">{{ amt.error.msg }}</p>
        <template v-else-if="amt">
          <div id="brk" :style="{ '--rows': tableRows }">
            <OrderLines :lines="amt.lines" :krw="amt.krw" :all="visibleAll" flash />
          </div>
          <dl v-if="remake" class="rm-cmp" id="rm-cmp">
            <div>
              <dt>
                기존 견적서<small>{{ remake.quote_no }}</small>
              </dt>
              <dd>{{ num(remake.krw) }}원</dd>
            </div>
            <div>
              <dt>새 견적서<small>오늘 가격과 환율</small></dt>
              <dd class="new">{{ num(amt.krw) }}원</dd>
            </div>
            <div class="gap" :class="{ down: gap < 0 }">
              <dt>차이</dt>
              <dd>{{ gap ? (gap > 0 ? '▲ ' : '▼ ') + num(Math.abs(gap)) + '원' : '없음' }}</dd>
            </div>
          </dl>
          <p v-if="delta && !remake" class="delta" :class="{ down: delta < 0 }" id="delta" role="status">
            {{ deltaTxt }}
          </p>
        </template>
      </aside>
    </div>
    <template #foot
      ><span v-if="sale && amt && !amt.error" class="foot-sum"
        >합계 <b>{{ num(amt.krw) }}원</b
        ><small v-if="delta" :class="{ down: delta < 0 }"
          >{{ delta > 0 ? '▲' : '▼' }} {{ num(Math.abs(delta)) }}원</small
        ></span
      ><button class="btn ghost" @click="$emit('close')">닫기</button
      ><button
        v-if="remake"
        class="btn primary"
        type="button"
        id="rm-issue"
        :disabled="issuing || calculating || !amt || !!amt.error || same"
        @click="$emit('issue', { order, amount: amt })"
      >
        새 견적서 발급</button
      ><button
        v-if="sale && !remake"
        class="btn primary"
        data-act="add"
        :disabled="busy || !amt || !!amt.error"
        @click="add(false)"
      >
        견적 카트에 담기
      </button></template
    >
  </Modal>
  <CartDup v-if="dup" :product="d" :items="dup" :busy="busy" @close="dup = null" @add="add(true)"
    ><button v-if="manual" class="btn" type="button" data-dup="cart" @click="$emit('cart')">카트 보기</button></CartDup
  >
  <Modal v-if="added" title="견적 카트에 담았습니다" compact @close="$emit('close')"
    ><div class="added" id="cart-added">
      <p class="cm-name added-nm">
        <span class="added-ok" aria-hidden="true">✓</span>
        <span
          ><b class="nm1" style="--nmw: 100%" :title="d.name_ko">{{ d.name_ko }}</b
          ><small class="muted">CAS No. {{ d.cas_no }}</small></span
        >
      </p>
      <dl class="cm-box">
        <div>
          <dt>등록 구분</dt>
          <dd>{{ regFullNm(reg, order.use_kind) }}</dd>
        </div>
        <div>
          <dt>등록 톤수</dt>
          <dd>{{ bandText(order) }}</dd>
        </div>
        <div>
          <dt>용도</dt>
          <dd>{{ usesText(order) }}</dd>
        </div>
        <div>
          <dt>선택 항목</dt>
          <dd>{{ optText(order) === '-' ? '없음' : optText(order) }}</dd>
        </div>
        <div v-if="amt && amt.krw != null" class="added-sum">
          <dt>견적금액</dt>
          <dd>
            <b class="added-amt">{{ num(amt.krw) }}원</b> <small class="muted">부가세 별도</small>
          </dd>
        </div>
      </dl>
      <p class="cm-tip">
        <span class="cm-step">다음 단계</span
        ><span>견적 카트에서 <b>견적서를 받은 뒤</b> 구매신청서를 작성합니다.</span>
      </p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">계속 검색</button
      ><button v-if="manual" class="btn primary" type="button" id="mq-to-cart" @click="$emit('cart')">
        견적 카트 보기</button
      ><router-link v-else class="btn primary" to="/cart">견적 카트 보기</router-link></template
    ></Modal
  >
  <InquiryForm v-if="ask" :product="d" :band="ask.band" :reg="reg" :from="ask.from ?? null" @close="$emit('close')" />
</template>
<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted } from 'vue';
import Modal from './Modal.vue';
import InquiryForm from './InquiryForm.vue';
import OrderLines from './OrderLines.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { useCartAdd } from '@/composables/cartAdd';
import CartDup from './CartDup.vue';
import { BANDS, num } from '@/domain/format';
import {
  bandText,
  consumerUses,
  hazardText,
  optText,
  regFullNm,
  shownLines,
  simpleText,
  USE_KIND_NM,
  usesText,
  USES_MAX
} from '@/domain/order';
const props = defineProps({
  productId: Number,
  remake: { type: Object, default: null },
  manual: { type: Object, default: null },
  issuing: Boolean
}); // remake: 재작성할 견적서 { quote_no, order, krw }, manual: 수기 발급에서 고르는 중 { size: 고객의 기업 구분, put: 고객사 카트에 담기 }
defineEmits(['close', 'cart', 'issue']);
const added = ref(false),
  ask = ref(null); // 문의 창: { band, from }
const { busy, dup, addToCart } = useCartAdd(props.manual ? props.manual.put : undefined);
const d = ref(null),
  kind = ref('NEW'), // 후발등록 NEW / 변경등록 CHG
  chg = ref('UP'),
  from = ref(null), // 고를 수 있는 구간이 없으면 null
  band = ref(null),
  ind = ref(1), // 산업적(전문적) 용도 수
  con = ref(0), // 소비자 용도 수
  opt = reactive({ exp: false, doc: false, f26: false, stamp: true, cu: true }),
  useKind = ref('SAME'), // 톤수 상향의 용도: SAME 용도 변경없음, ADD 용도 신규추가
  isReady = ref(false),
  amt = ref(null),
  delta = ref(0); // 방금 바꾼 조건으로 늘거나 준 금액
/** 금액 표의 줄 수(머리글, 묶음 이름, 합계까지). 표를 아래로 늘릴 때 한 줄이 너무 넓어지지 않게 한다 */
const tableRows = computed(() => {
  const lines = shownLines(amt.value.lines, visibleAll.value);
  return 2 + lines.length + new Set(lines.map(l => l.grp)).size;
});
const sale = computed(() => !!d.value && d.value.sale_yn === 'Y');
// 등록 구분 (FR-83): 후발등록 / 변경등록(톤수 상향·용도 추가)
const reg = computed(() => (sale.value && kind.value === 'CHG' ? chg.value : 'NEW'));
const bandList = computed(
  () => d.value.bands || [0, 1, 2, 3].filter(b => b <= d.value.max_band).map(b => ({ band: b, state: 'OK' }))
);
const isOk = b => b.state === 'OK';
const fromList = computed(() => {
  const top = Math.max(...bandList.value.map(b => b.band));
  return bandList.value.filter(b => b.band < top);
});
const tooLow = b => reg.value === 'UP' && from.value != null && b.band <= from.value; // 톤수 상향은 기존보다 큰 구간만
// 톤수 고르는 칸: 가격이 없는 구간은 고르는 대신 그 줄에 [구매 문의] (FR-16, FR-19)
const tonLists = computed(() => {
  const up = reg.value === 'UP';
  const target = {
    id: 'tons',
    name: 'band',
    title: up ? '변경할 톤수' : '',
    value: band.value,
    set: b => (band.value = b),
    rows: bandList.value.map(b => ({
      ...b,
      off: tooLow(b),
      ask: !isOk(b) && !tooLow(b) && !(up && b.band === 0) ? { band: b.band, from: up ? from.value : null } : null
    }))
  };
  target.rows.forEach(r => (r.off = r.off || (!isOk(r) && !r.ask)));
  if (!up) return [target];
  const base = {
    id: 'tons-from',
    name: 'from',
    title: '기존 톤수',
    value: from.value,
    set: b => (from.value = b),
    rows: fromList.value.map(b => ({
      ...b,
      off: !isOk(b),
      ask: null
    }))
  };
  return [base, target];
});
const noFrom = computed(() => {
  const b = reg.value === 'UP' && fromList.value.find(x => !isOk(x));
  return b ? { band: Math.max(band.value ?? 0, b.band + 1), from: b.band } : null;
});
/** 톤수 옆 금액: 후발등록은 견적서의 협의체 참조권과 같은 금액, 톤수 상향은 차액을 내는 참조권 가격. 용도 추가는 받지 않으므로 없음 */
const priceAt = b => (reg.value === 'NEW' ? b.new_krw : reg.value === 'UP' ? b.test_krw : null);
// 톤수 상향: 기존·변경 구간의 시험자료 가격과 받는 금액 (FR-14, FR-84)
const up = computed(() => {
  if (reg.value !== 'UP' || !amt.value || amt.value.error) return null;
  const krw = b => bandList.value.find(x => x.band === b)?.test_krw;
  const ref = amt.value.lines.find(l => l.item_cd === 'REF');
  return { from: krw(from.value), to: krw(band.value), diff: (ref && ref.krw) || 0 };
});
const must = computed(() => !!d.value && d.value.kcia_yn !== 'Y' && can.value.exp); // 비화산협: 노출평가 필수
const can = computed(() => {
  const a = (amt.value && amt.value.avail) || {};
  return { exp: !!a.exp, cu: !!a.cu, doc: !!a.doc, f26: !!a.f26, stamp: true };
});
const visibleAll = computed(() =>
  ((amt.value && amt.value.all_lines) || []).filter(l => !(l.item_cd === 'EXP' || l.item_cd === 'CU') || can.value.exp)
);
const optGroups = computed(() => {
  const price = (amt.value && amt.value.opt_price) || {},
    re = amt.value && amt.value.exp_kind === 'RE';
  const item = (k, nm, note = '') => ({
    k,
    nm,
    note,
    must: (k === 'exp' || (k === 'cu' && can.value.cu)) && must.value,
    on: order.value.opt[k],
    can: can.value[k],
    price: can.value[k] && price[k] && price[k].krw != null ? price[k] : null
  });
  const expNote = can.value.exp ? '' : band.value < 1 ? '10톤 이상만 해당합니다' : '이 조건에서는 필요하지 않습니다';
  return [
    { t: '행정수수료', list: [item('stamp', '정부수입인지 구매대행')] },
    {
      t: '컨설팅 비용',
      list: [
        item(
          'exp',
          '위해성에 관한 자료 ' +
            (re ? '재작성' : '작성') +
            '(노출평가)' +
            (order.value.use_kind === 'ADD' ? ' · 용도 추가' : ''),
          expNote
        ),
        item(
          'cu',
          '전문가/소비자 용도 추가금액',
          !can.value.exp ? expNote : can.value.cu ? '' : '전문가/소비자 용도 수가 1 이상일 때'
        ),
        item('doc', reg.value === 'NEW' ? '개별등록서류 작성 대행' : '변경등록 서류 작성 대행'),
        item('f26', '별지 26호 서식 작성', '(위해성정보)')
      ]
    }
  ];
});
const deltaTxt = computed(
  () =>
    (delta.value > 0 ? '▲ ' : '▼ ') +
    num(Math.abs(delta.value)) +
    '원 ' +
    (delta.value > 0 ? '늘었습니다' : '줄었습니다')
);
const order = computed(() => ({
  reg: reg.value,
  from: reg.value === 'UP' ? from.value : null,
  band: band.value,
  uses: ind.value === '' || con.value === '' ? NaN : Number(ind.value) + Number(con.value),
  cu: Number(con.value) > 0,
  con: Number(con.value),
  use_kind: reg.value === 'UP' ? useKind.value : null, // 톤수 상향의 용도 (FR-83)
  opt: {
    exp: (opt.exp || must.value) && can.value.exp,
    cu: (opt.cu || must.value) && can.value.cu,
    doc: opt.doc && can.value.doc,
    f26: opt.f26 && can.value.f26,
    stamp: opt.stamp
  }
}));
let seq = 0;
// 화면의 금액이 지금 고른 조건으로 계산한 것인지. 계산하는 동안에는 그 금액으로 발급하지 못하게 한다
const amountKey = ref('');
const calculating = computed(() => amountKey.value !== JSON.stringify(order.value));
async function calc() {
  if (!sale.value || d.value.locked) return;
  const n = ++seq,
    fetchAmt = () => {
      const picked = { product_id: d.value.product_id, ...order.value };
      return props.manual ? api.previewManualAmount({ size: props.manual.size, ...picked }) : api.previewAmount(picked);
    };
  if (band.value == null || (reg.value === 'UP' && from.value == null)) {
    amt.value = null;
    return;
  }
  const old = amt.value && !amt.value.error ? amt.value.krw : null;
  let r = await fetchAmt();
  if (n !== seq) return; // 그 사이 다른 조건을 골랐으면 버림
  const before = JSON.stringify(order.value);
  amt.value = r;
  amountKey.value = before;
  if (!r.error && JSON.stringify(order.value) !== before) {
    r = await fetchAmt(); // 고를 수 있는 항목이 바뀌었으면 그 항목까지 넣어 다시 계산
    if (n !== seq) return;
    amt.value = r;
    amountKey.value = JSON.stringify(order.value);
  }
  delta.value = old == null || r.error ? 0 : r.krw - old;
}
// 고른 구간을 쓸 수 없게 되면 쓸 수 있는 가장 낮은 구간으로 옮김(없으면 null)
function pickBands() {
  if (reg.value === 'UP') {
    const f = fromList.value.filter(isOk);
    if (!f.some(b => b.band === from.value)) from.value = f.length ? f[0].band : null;
  }
  const t = bandList.value.filter(b => isOk(b) && !tooLow(b));
  if (!t.some(b => b.band === band.value)) band.value = t.length ? t[0].band : null;
}
onMounted(async () => {
  const id = { product_id: props.productId };
  d.value = await run(() => (props.manual ? api.getManualProduct(id) : api.getProductDetail(id)));
  if (!sale.value || d.value.locked) return;
  opt.exp = d.value.kcia_yn === 'Y'; // 산업적 용도가 늘 1개 이상이라 처음부터 고른다. 화산협은 풀 수 있다 (FR-14)
  if (props.remake) {
    const o = props.remake.order;
    kind.value = o.reg === 'NEW' ? 'NEW' : 'CHG';
    if (o.reg !== 'NEW') chg.value = o.reg;
    from.value = o.from;
    band.value = o.band;
    con.value = consumerUses(o);
    ind.value = o.uses - con.value;
    Object.assign(opt, {
      exp: !!o.opt.exp,
      doc: !!o.opt.doc,
      f26: !!o.opt.f26,
      stamp: !!o.opt.stamp,
      cu: o.opt.cu !== false
    });
    useKind.value = o.use_kind || 'SAME';
  }
  pickBands();
  calc();
  await nextTick();
  isReady.value = true;
});
// 전문가/소비자 용도 수를 처음 넣으면 추가금액도 고른다. 견적서의 조건을 불러오는 동안은 그 값 그대로 (FR-14)
watch(con, (now, before) => {
  if (isReady.value && Number(now) > 0 && !(Number(before) > 0)) opt.cu = true;
});
// 조건도 금액도 기존 견적서와 같으면 다시 발급할 것이 없다
const same = computed(() => {
  if (!props.remake || !amt.value || amt.value.error) return false;
  const was = props.remake.order,
    now = order.value;
  return (
    amt.value.krw === props.remake.krw &&
    ['reg', 'from', 'band', 'uses'].every(k => was[k] === now[k]) &&
    (was.use_kind ?? null) === now.use_kind &&
    consumerUses(was) === now.con &&
    ['exp', 'cu', 'doc', 'f26', 'stamp'].every(k => !!was.opt[k] === !!now.opt[k])
  );
});
const gap = computed(() => (amt.value && props.remake ? amt.value.krw - props.remake.krw : 0));
watch([reg, from], pickBands);
watch(reg, () => (amt.value = null)); // 등록 구분을 바꾸면 다른 견적이므로 앞 금액과 비교하지 않음
watch([reg, from, band, ind, con, useKind, () => ({ ...opt })], calc);
const total = computed(() => (Number(ind.value) || 0) + (Number(con.value) || 0));
const useRows = computed(() => [
  { id: 'uses-ind', nm: '산업적(전문적) 용도 수', v: ind, min: 1 },
  { id: 'uses-con', nm: '전문가/소비자 용도 수', v: con, min: 0 }
]);
const addUse = (r, n) => (r.v.value = Math.max(r.min, (Number(r.v.value) || 0) + n));
// 같은 물질이 이미 카트에 있으면 확인 창(dup)을 띄우고, [그래도 담기]일 때만 confirm으로 담음 (FR-14)
async function add(confirm) {
  added.value = await addToCart({ product_id: d.value.product_id, ...order.value }, confirm);
}
</script>
<style scoped>
.must {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  background: #fee2e2;
  color: #b91c1c;
  font-size: 12px;
}
@media (max-width: 480px) {
  .use-row label small {
    display: block;
  }
}
.use-kind {
  margin-bottom: 10px;
}
.added-nm {
  align-items: center;
}
.added-nm > span:last-child {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.added-ok {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #dcfce7;
  color: #15803d;
  font-size: 13px;
  font-weight: 800;
}
.added dl {
  padding: 9px 12px;
}
.added dl > div {
  display: grid;
  grid-template-columns: 76px 1fr;
  gap: 10px;
  align-items: baseline;
}
.added dl > div + div {
  margin-top: 4px;
}
.added dl > .added-sum {
  margin-top: 9px;
  padding-top: 7px;
  border-top: 1px solid #eef2f7;
}
.added dt {
  color: var(--muted);
}
.added dd {
  margin: 0;
}
.added-amt {
  color: var(--navy);
  font-size: 16px;
}
.sec {
  font-weight: 700;
  margin: 14px 0 6px;
}
.pd-head {
  background: var(--tint);
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 8px;
}
.pd-head > b {
  display: block;
  font-size: 18px;
}
.pd-kv {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 22px;
  margin: 6px 0 0;
  font-size: 13.5px;
}
.pd-kv div {
  display: flex;
  gap: 8px;
}
/* 금액 표: 긴 항목 이름은 줄을 바꾸고 금액은 늘 한 줄로 */
.pd-sum :deep(table) {
  width: 100%;
  min-width: 0;
}
.pd-sum :deep(td),
.pd-sum :deep(th) {
  white-space: normal;
  padding-left: 8px;
  padding-right: 8px;
}
.pd-sum :deep(.right),
.pd-sum :deep(.center) {
  white-space: nowrap;
}
.pd-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 372px;
  gap: 16px;
  align-items: start;
}
.card,
.pd-sum {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px 14px;
}
.card + .card {
  margin-top: 6px;
}
.card h3,
.pd-sum h3 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin: 0 0 10px;
  font-size: 15px;
}
.card h3 small {
  font-weight: 400;
  font-size: 12.5px;
}
.no {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--navy);
  color: #fff;
  font-size: 12.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.pd-sum {
  position: sticky;
  top: 12px;
}
.sub-t {
  margin: 10px 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--navy);
}
.card h3 + .sub-t,
.two .sub-t {
  margin-top: 0;
}
.picks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.picks label {
  display: flex;
  gap: 8px;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 9px 12px;
  cursor: pointer;
}
.picks label:has(input:checked) {
  border-color: var(--navy);
  background: var(--tint);
}
.picks small {
  color: var(--muted);
}
.picks.sub {
  margin-top: 4px;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 12px;
}
/* 고르는 칸 사이의 위아래 간격 */
.tons {
  gap: 4px;
}
.tons label.off {
  opacity: 0.5;
  cursor: default;
}
.ask-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 6px 8px 6px 12px;
  font-size: 14px;
}
.cmp {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  text-align: right;
  gap: 6px 10px;
  margin: 12px 0 0;
  padding: 10px 12px;
  background: var(--tint);
  border-radius: 8px;
  font-size: 13.5px;
}
.cmp dt {
  color: var(--muted);
  font-size: 12px;
}
.cmp dd {
  margin: 0;
  font-weight: 600;
  white-space: nowrap;
}
.cmp i {
  font-style: normal;
  color: var(--muted);
}
.cmp .diff dd {
  color: var(--navy);
  font-weight: 800;
}
.ask-link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--navy);
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}
.from-ask {
  margin: 8px 0 0;
  font-size: 12.5px;
}
.rm-note {
  margin: 0 0 8px;
}
.rm-cmp {
  margin: 12px 0 0;
  border: 1.5px solid var(--navy);
  border-radius: 8px;
  padding: 4px 12px;
  font-size: 13.5px;
}
.rm-cmp div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
}
.rm-cmp div + div {
  border-top: 1px solid var(--line);
}
.rm-cmp dt small {
  display: block;
  color: var(--muted);
  font-size: 11.5px;
}
.rm-cmp dd {
  margin: 0;
  font-weight: 600;
  white-space: nowrap;
}
.rm-cmp .new {
  color: var(--navy);
  font-weight: 800;
  font-size: 15px;
}
.rm-cmp .gap dd {
  color: #b45309;
  font-weight: 700;
}
.rm-cmp .gap.down dd {
  color: #1d4ed8;
}
.use-row {
  display: flex;
  align-items: center;
  gap: 6px 8px;
}
.use-row + .use-row {
  margin-top: 6px;
}
.use-row {
  flex-wrap: nowrap;
}
.use-row label {
  flex: 1;
  white-space: nowrap;
  font-size: 14px; /* 선택 항목(.opt)과 같은 크기 */
}
.uses {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}
.uses .field {
  width: 68px;
  height: 32px;
  min-height: 0;
  padding: 2px 8px;
  text-align: right;
}
.uses .field {
  appearance: textfield;
}
.uses .field::-webkit-inner-spin-button {
  display: none;
}
.step-btns {
  display: inline-flex;
  gap: 6px;
  margin: 0 4px 0 6px;
}
.step-btns button {
  width: 38px;
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--navy);
  font-size: 13px;
  cursor: pointer;
}
.step-btns button:disabled {
  color: #cbd5e1;
  cursor: default;
}
.opt {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 14px;
  cursor: pointer;
}
.opt + .opt {
  margin-top: 3px;
}
/* 필수 항목: 고칠 수 없으므로 고른 항목(파란색)과 달리 회색 */
.opt.fixed.on {
  border-color: #cbd5e1;
  background: #f8fafc;
}
.opt.on {
  border-color: var(--navy);
  background: var(--tint);
}
.opt.off {
  opacity: 0.6;
  cursor: default;
}
.opt-nm {
  flex: 1;
  min-width: 0;
}
.opt-krw {
  flex: none;
  text-align: right;
  font-weight: 600;
  color: var(--muted);
}
.opt.on .opt-krw {
  color: var(--navy);
  font-weight: 700;
}
.opt-krw small {
  margin-right: 10px;
  font-weight: 400;
  font-size: 12.5px;
}
@media (max-width: 560px) {
  .opt-krw small {
    display: block;
    margin: 0;
  }
}
.delta,
.foot-sum small {
  color: #b45309;
  font-weight: 700;
}
.delta {
  text-align: right;
  font-size: 13px;
  margin: 6px 0 0;
}
.delta.down,
.foot-sum small.down {
  color: #1d4ed8;
}
.foot-sum {
  display: none;
}
/* PC: 금액 상자의 아래 끝을 왼쪽에 맞추고 표의 줄 높이를 넓혀 채운다 (2027-01-03) */
@media screen and (min-width: 801px) {
  .pd-cols {
    align-items: stretch;
  }
  .pd-sum {
    display: flex;
    flex-direction: column;
    position: static;
  }
  #brk {
    display: flex;
    flex: 1 1 auto;
    max-height: calc(var(--rows) * 46px);
  }
  #brk :deep(table) {
    flex: 1;
    height: 100%;
  }
}
@media screen and (max-width: 800px) {
  .pd-cols {
    grid-template-columns: minmax(0, 1fr);
  }
  .pd-sum {
    position: static;
  }
  .foot-sum {
    display: block;
    margin-right: auto;
    font-size: 13px;
  }
  .foot-sum b {
    font-size: 16px;
    color: var(--navy);
  }
  .foot-sum small {
    display: block;
    font-size: 12px;
  }
}
@media (max-width: 560px) {
  .two {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
.uses.use-row {
  flex-wrap: nowrap;
}
@media (max-width: 560px) {
  .uses.use-row {
    gap: 6px;
  }
  .use-row label {
    font-size: 14px;
  }
  .uses.use-row .field {
    width: 52px;
  }
  .use-row .step-btns {
    gap: 4px;
    margin: 0;
  }
  .use-row .step-btns button {
    width: 34px;
  }
}
@media (max-width: 380px) {
  .uses.use-row {
    gap: 4px;
  }
  .use-row label {
    font-size: 13px;
  }
  .uses.use-row .field {
    width: 44px;
  }
  .use-row .step-btns button {
    width: 32px;
  }
}
/* PC: 고르는 칸이 스크롤 없이 한 화면에 들어오게 위아래 간격을 줄임 (12-31). 휴대폰은 누르기 쉽게 그대로 */
@media screen and (min-width: 801px) {
  .pd-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 20px;
    padding: 6px 14px;
    margin-bottom: 6px;
  }
  .pd-head > b {
    min-width: 0;
    font-size: 16px;
  }
  .pd-kv {
    flex: none;
    margin: 0;
    font-size: 14px;
  }
  .use-row,
  .pd-sum :deep(table) {
    font-size: 14px;
  }
  .pd-sum :deep(th),
  .pd-sum :deep(td) {
    padding: 5px 6px;
    font-size: 14px;
    line-height: 20px;
  }
  .card,
  .pd-sum {
    padding: 7px 12px 8px;
  }
  .card + .card {
    margin-top: 5px;
  }
  .card h3,
  .pd-sum h3 {
    margin-bottom: 4px;
    font-size: 15px;
    line-height: 20px;
  }
  .no {
    width: 19px;
    height: 19px;
    font-size: 12px;
  }
  .sub-t {
    margin: 5px 0 3px;
    font-size: 13px;
    line-height: 17px;
  }
  .picks label,
  .opt,
  .tons label,
  .ask-row {
    min-height: 28px;
    padding: 3px 12px;
    line-height: 20px;
  }
  .picks label {
    font-size: 14px;
  }
  .picks input,
  .tons input,
  .opt input {
    margin-top: 0;
    margin-bottom: 0;
    vertical-align: middle;
  }
  .ask-row {
    padding-right: 4px;
  }
  .ask-row .btn {
    min-height: 0;
    padding: 1px 10px;
  }
  .tons {
    gap: 3px;
  }
  .use-kind {
    margin: 0 0 5px;
  }
  .use-row + .use-row {
    margin-top: 3px;
  }
  .uses .field,
  .step-btns button {
    height: 28px;
  }
  .opt-krw small {
    display: inline;
    margin-left: 6px;
  }
  .cmp {
    gap: 2px 7px;
    margin-top: 5px;
    padding: 3px 10px;
    font-size: 13px;
  }
  .cmp dt,
  .cmp dd {
    line-height: 18px;
  }
  .from-ask {
    margin-top: 4px;
  }
  .rm-note {
    margin-bottom: 6px;
    padding: 6px 12px;
  }
}
/* 낮은 창(1920×1080을 125%로 쓰는 PC에서 즐겨찾기 줄까지 켠 크기): 조금 더 줄인다 */
@media screen and (min-width: 801px) and (max-height: 759px) {
  .card,
  .pd-sum {
    padding: 4px 12px 5px;
  }
  .card + .card {
    margin-top: 4px;
  }
  .picks label,
  .opt,
  .tons label,
  .ask-row {
    min-height: 26px;
    padding-top: 2px;
    padding-bottom: 2px;
  }
}
/* 비판매 물질의 좁은 창: 물질명을 윗줄에 두고 길면 줄을 바꿔 모두 보여 준다 (2027-01-03) */
.pd-head.stacked {
  display: block;
}
.pd-head.stacked > b {
  max-width: 100%;
  margin-bottom: 4px;
  overflow: visible;
  white-space: normal;
}
.pd-head.stacked .pd-kv {
  justify-content: flex-start;
  margin: 0;
}
</style>
