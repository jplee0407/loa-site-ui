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
  <Modal v-else-if="d && !added && !asked && !dup" title="물질 상세" :wide="d.sale_yn === 'Y'" @close="$emit('close')">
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
    <p style="font-weight: 700; margin: 0 0 8px">등록 톤수 선택</p>
    <div class="tons">
      <label v-for="b in bandList" :key="b.band" :class="{ off: !b.ok }"
        ><span
          ><input type="radio" name="band" :value="b.band" v-model="band" :disabled="!b.ok" /> {{ BANDS[b.band] }}</span
        >
        <template v-if="d.sale_yn === 'Y'"
          ><span v-if="b.ok" class="price">{{ money(b.price.price_amt, b.price.currency_cd) }}</span
          ><span v-else class="muted" style="font-size: 12px">판매하지 않는 구간</span></template
        ></label
      >
    </div>
    <template v-if="d.sale_yn === 'Y'">
      <p style="font-weight: 700; margin: 14px 0 6px">선택 항목</p>
      <div class="opts">
        <label class="check"
          ><input type="checkbox" v-model="opt.doc" /> 개별등록서류 작성 대행
          <small class="muted"
            >({{ money(d.prices.DOC && d.prices.DOC.price_amt, d.prices.DOC && d.prices.DOC.currency_cd) }})</small
          ></label
        >
        <label v-if="!(d.hide_items || []).includes('EXP')" class="check"
          ><input type="checkbox" v-model="opt.exp" /> 노출 시나리오 작성
          <small class="muted">(별도 협의 α)</small></label
        >
      </div>
      <div id="brk" style="margin-top: 12px">
        <table v-if="amt" class="grid mini">
          <thead>
            <tr>
              <th>항목</th>
              <th class="right">금액</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in amt.lines" :key="l.item_cd">
              <td>{{ l.name }}</td>
              <td class="right">
                {{ l.alpha ? '별도 협의(α)' : money(l.amt, l.cur)
                }}<small v-if="l.cur !== 'KRW' && l.amt != null" class="muted"> (약 {{ num(l.krw) }}원)</small>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th>합계 (부가세 별도)</th>
              <th class="right">{{ amt.foreign ? '약 ' : '' }}{{ num(amt.krw) }}원{{ amt.alpha ? ' + α' : '' }}</th>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="muted" style="font-size: 12px; margin-top: 10px">
        필수 항목(협의체 운영비용, 행정비용)은 항상 포함되고, 10톤 이상을 고르면 위해성 자료(유해성 파트)가 자동으로
        들어갑니다. 금액은 부가세 별도<template v-if="amt && amt.foreign">, 원화는 {{ d.fx.source }} 환산</template
        >입니다.
      </p>
    </template>
    <p v-else class="note">이 물질은 문의로 진행합니다. 톤수를 고르고 [문의하기]를 누르면 담당자가 연락드립니다.</p>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">닫기</button
      ><button v-if="d.sale_yn === 'Y'" class="btn primary" data-act="add" :disabled="busy" @click="add(false)">
        견적 카트에 담기</button
      ><button v-else class="btn primary" data-act="ask" @click="ask">문의하기</button></template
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
          {{ BANDS[c.band_no]
          }}<template v-if="c.opt_doc_yn === 'Y' || c.opt_exp_yn === 'Y'">
            ·
            {{
              [c.opt_doc_yn === 'Y' && '개별서류 대행', c.opt_exp_yn === 'Y' && '노출 시나리오']
                .filter(Boolean)
                .join(', ')
            }}</template
          >
          ({{ ymd(c.reg_dt) }} 담음)<b v-if="c.done_yn === 'Y'" class="done"> (신청 완료)</b>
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
    ><p>
      <span class="nm1" style="--nmw: 60%" :title="d.name_ko">{{ d.name_ko }}</span> · {{ BANDS[band]
      }}<template v-if="opt.doc || opt.exp">
        · {{ [opt.doc && '개별서류 대행', opt.exp && '노출 시나리오'].filter(Boolean).join(', ') }}</template
      >
    </p>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">계속 검색</button
      ><router-link class="btn primary" to="/cart">견적 카트 보기</router-link></template
    ></Modal
  >
  <Modal v-if="asked" title="문의가 접수되었습니다" @close="$emit('close')"
    ><div class="center-msg">
      <div class="big">✉️</div>
      <p>
        <b
          ><span class="nm1" style="--nmw: 60%" :title="d.name_ko">{{ d.name_ko }}</span> ({{ d.cas_no }}) ·
          {{ BANDS[band] }}</b
        >
      </p>
      <p>담당자가 연락드리겠습니다.</p>
      <p class="muted" style="font-size: 13px">문의 내용은 K-REACH 대표 메일로 전달되었습니다.</p>
    </div>
    <template #foot><button class="btn primary" @click="$emit('close')">확인</button></template></Modal
  >
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import Modal from './Modal.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { BANDS, money, num, ymd } from '@/domain/format';
const props = defineProps({ productId: Number });
defineEmits(['close']);
const added = ref(false),
  asked = ref(false),
  dup = ref(null),
  busy = ref(false);
const d = ref(null),
  band = ref(0),
  opt = reactive({ doc: false, exp: false }),
  amt = ref(null);
const bandList = computed(
  () => d.value.bands || [0, 1, 2, 3].filter(b => b <= d.value.max_band).map(b => ({ band: b, ok: true }))
);
async function calc() {
  if (!d.value || d.value.sale_yn !== 'Y' || d.value.locked) return;
  amt.value = await api.previewAmount({ product_id: d.value.product_id, band: band.value, opt: { ...opt } });
}
onMounted(async () => {
  d.value = await run(() => api.getProductDetail({ product_id: props.productId }));
  const f = bandList.value.find(b => b.ok);
  band.value = f ? f.band : 0;
  calc();
});
watch([band, () => opt.doc, () => opt.exp], calc);
// 같은 물질이 이미 카트에 있으면 확인 창(dup)을 띄우고, [그래도 담기]일 때만 confirm으로 담음 (FR-14)
async function add(confirm) {
  busy.value = true;
  try {
    await api.addCart({ product_id: d.value.product_id, band: band.value, opt: { ...opt }, confirm });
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
async function ask() {
  await run(() => api.inquire({ product_id: d.value.product_id, band: band.value }));
  asked.value = true;
}
</script>
<style scoped>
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
