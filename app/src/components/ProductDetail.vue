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
  <Modal v-else-if="d && !added && !asking && !dup" title="물질 상세" :wide="d.sale_yn === 'Y'" @close="$emit('close')">
    <dl class="kv">
      <dt>화학물질명</dt>
      <dd>
        <span class="nm1" style="--nmw: 100%" :title="d.name_ko + (d.name_en ? ' · ' + d.name_en : '')"
          >{{ d.name_ko }} <small class="muted">{{ d.name_en }}</small></span
        >
      </dd>
      <dt>CAS 번호</dt>
      <dd>{{ d.cas_no }}</dd>
      <dt>KE 번호</dt>
      <dd>{{ d.ke_no }}</dd>
      <dt>최대 등록톤수</dt>
      <dd>{{ BANDS[d.max_band] }}</dd>
    </dl>
    <template v-if="d.sale_yn === 'Y'">
      <p class="sec">1. 등록 구분</p>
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
    </template>
    <div :class="{ two: reg === 'UP' }">
      <div v-if="reg === 'UP'">
        <p class="sec">2. 기등록 톤수구간 <small class="muted">(톤/년)</small></p>
        <div class="tons" id="tons-from">
          <label v-for="b in fromList" :key="b"
            ><span><input type="radio" name="from" :value="b" v-model="from" /> {{ BANDS[b] }}</span></label
          >
        </div>
      </div>
      <div>
        <p class="sec">
          {{ d.sale_yn !== 'Y' ? '' : '2. '
          }}{{ reg === 'UP' ? '변경등록 톤수구간' : reg === 'ADD' ? '현재 등록 톤수구간' : '등록 톤수 선택' }}
          <small class="muted">(톤/년)</small>
        </p>
        <div class="tons" id="tons">
          <label v-for="b in bandList" :key="b.band" :class="{ off: off(b) }"
            ><span
              ><input type="radio" name="band" :value="b.band" v-model="band" :disabled="off(b)" />
              {{ BANDS[b.band] }}</span
            >
            <template v-if="d.sale_yn === 'Y'"
              ><span v-if="b.state === 'INQUIRY'" class="price">별도 문의</span
              ><span v-else-if="b.state === 'OFF'" class="muted" style="font-size: 12px"
                >판매하지 않는 구간</span
              ></template
            ></label
          >
        </div>
      </div>
    </div>
    <p v-if="bulk" class="note" id="bulk-note">
      {{ amt.error.msg }}
    </p>
    <template v-else-if="d.sale_yn === 'Y'">
      <p class="sec">3. 용도와 선택 항목</p>
      <div class="opts" id="opts">
        <div class="uses">
          <label for="uses">{{ reg === 'ADD' ? '추가할 용도 수' : '용도 수' }}</label>
          <input id="uses" class="field" type="number" min="1" :max="USES_MAX" step="1" v-model="uses" /> 개
          <span class="cu"
            >소비자 용도
            <label class="check"><input type="radio" name="cu" :value="true" v-model="cu" /> 있음</label>
            <label class="check"><input type="radio" name="cu" :value="false" v-model="cu" /> 없음</label></span
          >
        </div>
        <p class="og">컨설팅 비용 <small class="muted">필요한 것만 고르세요</small></p>
        <label class="check" :class="{ off: !can.exp }"
          ><input type="checkbox" name="o-exp" v-model="opt.exp" :disabled="!can.exp" />
          {{
            amt && amt.exp_kind === 'RE' ? '위해성에 관한 자료 재작성(노출평가)' : '위해성에 관한 자료 작성(노출평가)'
          }}
          <small v-if="!can.exp" class="muted">{{
            band < 1 ? '10톤 이상만 해당합니다' : '이 조건에서는 필요하지 않습니다'
          }}</small></label
        >
        <label class="check" :class="{ off: !can.doc }"
          ><input type="checkbox" name="o-doc" v-model="opt.doc" :disabled="!can.doc" />
          {{ reg === 'NEW' ? '개별등록서류 작성 대행' : '변경등록 서류 작성 대행' }}</label
        >
        <label class="check" :class="{ off: !can.f26 }"
          ><input type="checkbox" name="o-f26" v-model="opt.f26" :disabled="!can.f26" /> 별지 26호 서식 작성
          <small class="muted">(화학물질안전정보(위해성정보) 자료)</small></label
        >
        <p class="og">행정수수료</p>
        <label class="check"><input type="checkbox" name="o-stamp" v-model="opt.stamp" /> 정부수입인지 구매대행</label>
      </div>
      <p v-if="amt && amt.error" class="err" id="order-err" role="alert">{{ amt.error.msg }}</p>
      <template v-else-if="amt">
        <p class="sec">4. 금액</p>
        <div id="brk"><OrderLines :lines="amt.lines" :krw="amt.krw" /></div>
        <p class="muted" style="font-size: 12px; margin-top: 10px">
          노출평가와 별지 26호는 용도 수를 곱한 금액입니다.<template v-if="reg === 'ADD'">
            용도 추가는 새 용도를 평가하는 금액으로 계산하며, 서류만 필요한 경우에는 담당자가 연락드려
            조정합니다.</template
          >
          부가세 별도<template v-if="amt.foreign">, 외화 항목은 적용 환율로 계산한 원화 금액입니다</template>.
        </p>
      </template>
    </template>
    <p v-else class="note">이 물질은 문의로 진행합니다. 톤수를 고르고 [문의하기]를 누르면 담당자가 연락드립니다.</p>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">닫기</button
      ><button class="btn" :class="{ primary: d.sale_yn !== 'Y' || bulk }" data-act="ask" @click="asking = true">
        문의하기</button
      ><button
        v-if="d.sale_yn === 'Y'"
        class="btn"
        :class="{ primary: !bulk }"
        data-act="add"
        :disabled="busy || !amt || !!amt.error"
        @click="add(false)"
      >
        견적 카트에 담기
      </button></template
    >
  </Modal>
  <Modal v-if="dup" title="이미 견적 카트에 있는 물질입니다" @close="dup = null"
    ><div id="cart-dup">
      <p>
        <span class="nm1" style="--nmw: 60%" :title="d.name_ko">{{ d.name_ko }}</span>(CAS No. {{ d.cas_no }})은 이미
        견적 카트에 담겨 있습니다.
      </p>
      <ul class="dup-list">
        <li v-for="(c, i) in dup" :key="i">
          {{ c.reg_nm }} · {{ c.band }}<template v-if="c.opt_txt !== '-'"> · {{ c.opt_txt }}</template> ({{
            ymd(c.reg_dt)
          }}
          담음)<b v-if="c.done_yn === 'Y'" class="done"> (신청 완료)</b>
        </li>
      </ul>
      <p>그래도 하나 더 담을까요?</p>
    </div>
    <template #foot
      ><button class="btn ghost" data-dup="cancel" @click="dup = null">취소</button
      ><router-link class="btn" data-dup="cart" to="/cart">견적 카트 보기</router-link
      ><button class="btn primary" data-dup="add" :disabled="busy" @click="add(true)">그래도 담기</button></template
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
  <InquiryForm v-if="asking" :product="d" :band="band" @close="$emit('close')" />
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import Modal from './Modal.vue';
import InquiryForm from './InquiryForm.vue';
import OrderLines from './OrderLines.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { BANDS, num, ymd } from '@/domain/format';
import { bandText, cuText, optText, regFullNm, USES_MAX } from '@/domain/order';
const props = defineProps({ productId: Number });
defineEmits(['close']);
const added = ref(false),
  asking = ref(false),
  dup = ref(null),
  busy = ref(false);
const d = ref(null),
  kind = ref('NEW'), // 후발등록 NEW / 변경등록 CHG
  chg = ref('UP'),
  from = ref(0),
  band = ref(0),
  uses = ref(1),
  cu = ref(false),
  opt = reactive({ exp: false, doc: false, f26: false, stamp: true }),
  amt = ref(null);
// 등록 구분 (FR-83): 후발등록 / 변경등록(톤수 상향·용도 추가)
const reg = computed(() => (d.value && d.value.sale_yn === 'Y' && kind.value === 'CHG' ? chg.value : 'NEW'));
const bandList = computed(
  () => d.value.bands || [0, 1, 2, 3].filter(b => b <= d.value.max_band).map(b => ({ band: b, state: 'OK' }))
);
const fromList = computed(() => {
  const l = bandList.value.map(b => b.band);
  return l.filter(b => b < Math.max(...l));
});
const off = b => b.state === 'OFF' || (reg.value === 'UP' && b.band <= from.value); // 톤수 상향은 기등록보다 큰 구간만
const hide = computed(() => (d.value && d.value.hide_items) || []);
const can = computed(() => {
  const a = (amt.value && amt.value.avail) || {};
  return { exp: !!a.exp && !hide.value.includes('EXP'), doc: !!a.doc, f26: !!a.f26 };
});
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
// 가격이 없는 1,000톤 이상 등: 금액 없이 별도 문의 (FR-16)
const bulk = computed(() => !!(amt.value && amt.value.error && amt.value.error.code === 'INQUIRY'));
let seq = 0;
async function calc() {
  if (!d.value || d.value.sale_yn !== 'Y' || d.value.locked) return;
  const n = ++seq,
    ask = () => api.previewAmount({ product_id: d.value.product_id, ...order.value });
  let r = await ask();
  if (n !== seq) return; // 그 사이 다른 조건을 골랐으면 버림
  const before = JSON.stringify(order.value);
  amt.value = r;
  if (!r.error && JSON.stringify(order.value) !== before) {
    r = await ask(); // 고를 수 있는 항목이 바뀌었으면 그 항목까지 넣어 다시 계산
    if (n === seq) amt.value = r;
  }
}
onMounted(async () => {
  d.value = await run(() => api.getProductDetail({ product_id: props.productId }));
  if (!d.value || d.value.locked) return;
  const f = bandList.value.find(b => b.state !== 'OFF');
  band.value = f ? f.band : 0;
  calc();
});
// 등록 구분·기등록 톤수를 바꾸면 고를 수 있는 가장 가까운 구간으로 옮김
watch([reg, from], () => {
  const cur = bandList.value.find(b => b.band === band.value);
  if (cur && !off(cur)) return;
  const f = bandList.value.find(b => !off(b));
  if (f) band.value = f.band;
});
watch([reg, from, band, uses, cu, () => ({ ...opt })], calc);
// 같은 물질이 이미 카트에 있으면 확인 창(dup)을 띄우고, [그래도 담기]일 때만 confirm으로 담음 (FR-14)
async function add(confirm) {
  busy.value = true;
  try {
    await api.addCart({ product_id: d.value.product_id, ...order.value, confirm });
    dup.value = null;
    added.value = true;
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
  margin-top: 8px;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 14px;
}
.uses {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}
.og {
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--navy);
}
.og small {
  font-weight: 400;
}
.uses .field {
  width: 68px;
  height: 32px;
  min-height: 0;
  padding: 2px 8px;
  text-align: right;
}
.uses .cu {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-left: 14px;
}
.check.off {
  opacity: 0.6;
}
@media (max-width: 560px) {
  .two {
    grid-template-columns: 1fr;
  }
  .uses .cu {
    margin-left: 0;
  }
}
.dup-list {
  margin: 6px 0 10px;
  padding-left: 20px;
  line-height: 1.7;
}
.dup-list .done {
  color: var(--muted);
  font-weight: 400;
}
</style>
