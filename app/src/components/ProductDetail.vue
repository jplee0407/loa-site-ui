<!-- 물질 상세 (SCR-P-02-1 로그인 안내 / SCR-M-04 상세) — 목업 detail() 과 같은 구성 -->
<template>
  <Modal v-if="d && d.locked" title="로그인 후 볼 수 있습니다" @close="$emit('close')">
    <div class="center-msg">
      <div class="big">🔒</div>
      <p>물질 상세 정보와 금액은 회원만 볼 수 있습니다.<br />로그인하거나 회원가입을 해 주세요.</p>
    </div>
    <template #foot
      ><router-link class="btn ghost" to="/signup">회원가입</router-link
      ><router-link class="btn primary" :to="{ name: 'login', query: { next: $route.fullPath } }"
        >로그인</router-link
      ></template
    >
  </Modal>
  <Modal v-else-if="d && !added && !ask && !dup" title="물질 상세" :wide="sale" :stick="sale" @close="$emit('close')">
    <div class="pd-head">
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
      </dl>
    </div>
    <!-- 문의로만 진행하는 물질: 톤수마다 [문의하기] (FR-19) -->
    <template v-if="!sale">
      <p class="note">이 물질은 문의로 진행합니다. 필요한 톤수의 [문의하기]를 누르면 담당자가 연락드립니다.</p>
      <p class="sec">등록 톤수 <small class="muted">(톤/년)</small></p>
      <div class="tons" id="tons">
        <div v-for="b in bandList" :key="b.band" class="ask-row">
          <span>{{ BANDS[b.band] }}</span>
          <button class="btn sm" type="button" data-act="ask" :data-band="b.band" @click="ask = { band: b.band }">
            문의하기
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
            <small class="muted">톤/년<template v-if="reg === 'UP'"> · 금액은 시험자료 참조권 가격</template></small>
          </h3>
          <div :class="{ two: reg === 'UP' }">
            <div v-for="l in tonLists" :key="l.id">
              <p v-if="l.title" class="sub-t">{{ l.title }}</p>
              <div class="tons" :id="l.id">
                <template v-for="b in l.rows" :key="b.band">
                  <div v-if="b.ask" class="ask-row">
                    <span>{{ BANDS[b.band] }} <small class="muted">별도 문의</small></span>
                    <button class="btn sm" type="button" data-act="ask" :data-band="b.band" @click="ask = b.ask">
                      문의하기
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
                    ><span v-if="reg === 'UP' && b.test_krw != null" class="price">{{ num(b.test_krw) }}원</span></label
                  >
                </template>
              </div>
            </div>
          </div>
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
          <h3><span class="no">3</span>용도</h3>
          <div class="uses">
            <label for="uses">{{ reg === 'ADD' ? '추가할 용도 수' : '용도 수' }}</label>
            <input id="uses" class="field" type="number" min="1" :max="USES_MAX" step="1" v-model="uses" />
            <span class="step-btns"
              ><button type="button" aria-label="용도 수 늘리기" :disabled="uses >= USES_MAX" @click="addUse(1)">
                ▲</button
              ><button type="button" aria-label="용도 수 줄이기" :disabled="uses <= 1" @click="addUse(-1)">
                ▼
              </button></span
            >
            개
            <span class="cu"
              >소비자 용도
              <label class="check"><input type="radio" name="cu" :value="true" v-model="cu" /> 있음</label>
              <label class="check"><input type="radio" name="cu" :value="false" v-model="cu" /> 없음</label></span
            >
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
              :class="{ off: !o.can, on: o.can && opt[o.k] }"
              :data-opt="o.k"
              ><input type="checkbox" :name="'o-' + o.k" v-model="opt[o.k]" :disabled="!o.can" />
              <span class="opt-nm"
                >{{ o.nm }} <small v-if="o.note" class="muted">{{ o.note }}</small></span
              >
              <span v-if="o.price" class="opt-krw"
                >{{ num(o.price.krw) }}원<small v-if="o.price.cnt > 1" class="muted"
                  >{{ num(o.price.unit) }}원 × {{ o.price.cnt }}</small
                ></span
              ></label
            >
          </template>
        </section>
      </div>
      <aside class="pd-sum" aria-label="금액">
        <h3>금액</h3>
        <p v-if="band == null || (reg === 'UP' && from == null)" class="note" id="no-band">
          고를 수 있는 톤수 구간이 없습니다. 필요한 구간의 [문의하기]를 이용해 주세요.
        </p>
        <p v-else-if="amt && amt.error" class="err" id="order-err" role="alert">{{ amt.error.msg }}</p>
        <template v-else-if="amt">
          <div id="brk"><OrderLines :lines="amt.lines" :krw="amt.krw" flash /></div>
          <p v-if="delta" class="delta" :class="{ down: delta < 0 }" id="delta" role="status">{{ deltaTxt }}</p>
          <p class="muted pd-note">
            노출평가와 별지 26호는 용도 수를 곱한 금액입니다.<template v-if="reg === 'ADD'">
              용도 추가는 새 용도를 평가하는 금액으로 계산하며, 서류만 필요한 경우에는 담당자가 연락드려
              조정합니다.</template
            >
            <template v-if="amt.foreign"> 외화 항목은 적용 환율로 계산한 원화 금액입니다.</template>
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
        v-if="sale"
        class="btn primary"
        data-act="add"
        :disabled="busy || !amt || !!amt.error"
        @click="add(false)"
      >
        견적 카트에 담기
      </button></template
    >
  </Modal>
  <Modal v-if="dup" title="이미 담은 물질입니다" @close="dup = null"
    ><div id="cart-dup">
      <p class="dup-nm">
        <b class="nm1" style="--nmw: 100%" :title="d.name_ko">{{ d.name_ko }}</b><small class="muted"
          >CAS No. {{ d.cas_no }}</small
        >
      </p>
      <ul class="dup-list">
        <li v-for="(c, i) in dup" :key="i">
          <span class="dup-c"
            ><b>{{ c.reg_nm }}</b> {{ c.band }}</span
          ><span v-if="c.done_yn === 'Y'" class="tag ok done">신청 완료</span
          ><small class="muted">{{ ymd(c.reg_dt) }}</small>
        </li>
      </ul>
      <p class="dup-ask">추가로 담을까요?</p>
    </div>
    <template #foot
      ><button class="btn ghost" data-dup="cancel" @click="dup = null">취소</button
      ><router-link class="btn" data-dup="cart" to="/cart">카트 보기</router-link
      ><button class="btn primary" data-dup="add" :disabled="busy" @click="add(true)">추가로 담기</button></template
    ></Modal
  >
  <Modal v-if="added" title="견적 카트에 담았습니다" @close="$emit('close')"
    ><div class="added" id="cart-added">
      <p class="added-nm">
        <span class="added-ok" aria-hidden="true">✓</span>
        <span
          ><b class="nm1" style="--nmw: 100%" :title="d.name_ko">{{ d.name_ko }}</b
          ><small class="muted">CAS No. {{ d.cas_no }}</small></span
        >
      </p>
      <dl>
        <dt>등록 구분</dt>
        <dd>{{ regFullNm(reg) }}</dd>
        <dt>등록 톤수</dt>
        <dd>{{ bandText(order) }}</dd>
        <dt>용도</dt>
        <dd>{{ order.uses }}개 · 소비자 용도 {{ cuText(order.cu) }}</dd>
        <dt>선택 항목</dt>
        <dd>{{ optText(order) === '-' ? '없음' : optText(order) }}</dd>
        <template v-if="amt && amt.krw != null"
          ><dt>견적금액</dt>
          <dd>
            <b class="added-amt">{{ num(amt.krw) }}원</b> <small class="muted">부가세 별도</small>
          </dd></template
        >
      </dl>
      <p class="muted added-next">다음 단계: 견적 카트에서 견적서를 받은 뒤 구매신청서를 작성합니다.</p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">계속 검색</button
      ><router-link class="btn primary" to="/cart">견적 카트 보기</router-link></template
    ></Modal
  >
  <InquiryForm v-if="ask" :product="d" :band="ask.band" :reg="reg" :from="ask.from ?? null" @close="$emit('close')" />
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import Modal from './Modal.vue';
import InquiryForm from './InquiryForm.vue';
import OrderLines from './OrderLines.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { rememberAdded } from '@/composables/justAdded';
import { BANDS, num, ymd } from '@/domain/format';
import { bandText, cuText, optText, regFullNm, USES_MAX } from '@/domain/order';
const props = defineProps({ productId: Number });
defineEmits(['close']);
const added = ref(false),
  ask = ref(null), // 문의 창: { band, from }
  dup = ref(null),
  busy = ref(false);
const d = ref(null),
  kind = ref('NEW'), // 후발등록 NEW / 변경등록 CHG
  chg = ref('UP'),
  from = ref(null), // 고를 수 있는 구간이 없으면 null
  band = ref(null),
  uses = ref(1),
  cu = ref(false),
  opt = reactive({ exp: false, doc: false, f26: false, stamp: true }),
  amt = ref(null),
  delta = ref(0); // 방금 바꾼 조건으로 늘거나 준 금액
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
// 톤수 고르는 칸: 가격이 없는 구간은 고르는 대신 그 줄에 [문의하기] (FR-16, FR-19)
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
      ask: isOk(b) ? null : { band: band.value > b.band ? band.value : b.band + 1, from: b.band }
    }))
  };
  return [base, target];
});
// 톤수 상향: 기존·변경 구간의 시험자료 가격과 받는 금액 (FR-14, FR-84)
const up = computed(() => {
  if (reg.value !== 'UP' || !amt.value || amt.value.error) return null;
  const krw = b => bandList.value.find(x => x.band === b)?.test_krw;
  const ref = amt.value.lines.find(l => l.item_cd === 'REF');
  return { from: krw(from.value), to: krw(band.value), diff: (ref && ref.krw) || 0 };
});
const hide = computed(() => (d.value && d.value.hide_items) || []);
const can = computed(() => {
  const a = (amt.value && amt.value.avail) || {};
  return { exp: !!a.exp && !hide.value.includes('EXP'), doc: !!a.doc, f26: !!a.f26, stamp: true };
});
const optGroups = computed(() => {
  const price = (amt.value && amt.value.opt_price) || {},
    re = amt.value && amt.value.exp_kind === 'RE';
  const item = (k, nm, note = '') => ({
    k,
    nm,
    note,
    can: can.value[k],
    price: can.value[k] && price[k] && price[k].krw != null ? price[k] : null
  });
  const expNote = can.value.exp ? '' : band.value < 1 ? '10톤 이상만 해당합니다' : '이 조건에서는 필요하지 않습니다';
  return [
    { t: '행정수수료', list: [item('stamp', '정부수입인지 구매대행')] },
    {
      t: '컨설팅 비용',
      list: [
        item('exp', '위해성에 관한 자료 ' + (re ? '재작성' : '작성') + '(노출평가)', expNote),
        item('doc', reg.value === 'NEW' ? '개별등록서류 작성 대행' : '변경등록 서류 작성 대행'),
        item('f26', '별지 26호 서식 작성', '(화학물질안전정보(위해성정보) 자료)')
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
  uses: uses.value === '' ? NaN : Number(uses.value),
  cu: cu.value,
  opt: {
    exp: opt.exp && can.value.exp,
    doc: opt.doc && can.value.doc,
    f26: opt.f26 && can.value.f26,
    stamp: opt.stamp
  }
}));
let seq = 0;
async function calc() {
  if (!sale.value || d.value.locked) return;
  const n = ++seq,
    fetchAmt = () => api.previewAmount({ product_id: d.value.product_id, ...order.value });
  if (band.value == null || (reg.value === 'UP' && from.value == null)) {
    amt.value = null;
    return;
  }
  const old = amt.value && !amt.value.error ? amt.value.krw : null;
  let r = await fetchAmt();
  if (n !== seq) return; // 그 사이 다른 조건을 골랐으면 버림
  const before = JSON.stringify(order.value);
  amt.value = r;
  if (!r.error && JSON.stringify(order.value) !== before) {
    r = await fetchAmt(); // 고를 수 있는 항목이 바뀌었으면 그 항목까지 넣어 다시 계산
    if (n !== seq) return;
    amt.value = r;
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
  d.value = await run(() => api.getProductDetail({ product_id: props.productId }));
  if (!sale.value || d.value.locked) return;
  pickBands();
  calc();
});
watch([reg, from], pickBands);
watch(reg, () => (amt.value = null)); // 등록 구분을 바꾸면 다른 견적이므로 앞 금액과 비교하지 않음
watch([reg, from, band, uses, cu, () => ({ ...opt })], calc);
const addUse = n => (uses.value = Math.min(USES_MAX, Math.max(1, (Number(uses.value) || 0) + n)));
// 같은 물질이 이미 카트에 있으면 확인 창(dup)을 띄우고, [그래도 담기]일 때만 confirm으로 담음 (FR-14)
async function add(confirm) {
  busy.value = true;
  try {
    const r = await api.addCart({ product_id: d.value.product_id, ...order.value, confirm });
    dup.value = null;
    added.value = true;
    rememberAdded(r.cart_item_id);
    window.dispatchEvent(new Event('cart-changed'));
  } catch (e) {
    if (e && e.code === 'CART_DUP') dup.value = e.items || [];
    else
      await run(() => {
        throw e;
      }).catch(() => {});
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.dup-nm {
  margin: 0 0 12px;
}
.dup-nm b {
  display: block;
  font-size: 17px;
}
.dup-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.dup-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--tint);
}
.dup-list small {
  margin-left: auto;
}
.dup-ask {
  margin: 16px 0 0;
  font-weight: 600;
}
.added-nm {
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 0 0 14px;
}
.added-nm > span:last-child {
  min-width: 0;
  flex: 1;
}
.added-nm b {
  display: block;
  font-size: 17px;
}
.added-ok {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #dcfce7;
  color: #15803d;
  font-weight: 800;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.added dl {
  display: grid;
  grid-template-columns: 92px 1fr;
  gap: 8px 12px;
  margin: 0;
  padding: 14px 16px;
  background: var(--tint);
  border-radius: 10px;
}
.added dt {
  color: var(--muted);
}
.added dd {
  margin: 0;
}
.added-amt {
  color: var(--navy);
  font-size: 17px;
}
.added-next {
  font-size: 13px;
  margin: 12px 0 0;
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
.pd-note {
  font-size: 12px;
  margin: 10px 0 0;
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
.uses .cu {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-left: 14px;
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
  display: block;
  font-weight: 400;
  font-size: 12px;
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
  .uses .cu {
    margin-left: 0;
  }
}
</style>
