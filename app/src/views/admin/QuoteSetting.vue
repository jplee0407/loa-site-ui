<template>
  <h1>견적서 양식 관리</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    물질별·통합 견적서에 공통으로 들어가는 정보입니다. 표 배치는 2가지로 고정이고, 물질별 안내 문구는 상품 등록의
    '견적서 비고'에서 넣습니다.
  </p>
  <form v-if="s" id="qform" @submit.prevent="save">
    <div class="two">
      <div class="panel">
        <h2>
          공급자 정보
          <router-link class="btn sm ghost" to="/admin/seller" style="float: right"
            >판매자 정보 관리에서 수정</router-link
          >
        </h2>
        <p class="muted" style="font-size: 13px; margin: 0 0 8px">
          견적서 공급자 정보와 하단 회사 정보는 판매자 정보 관리(SCR-A-13)에 등록한 값을 그대로 씁니다.
        </p>
        <div id="q-seller">
          <table v-if="seller" class="kvt">
            <tr v-for="[k, l] in sellerRows" :key="k">
              <th>{{ l }}</th>
              <td>
                {{ k === 'addr' ? [seller.zip_cd, seller.addr1, seller.addr2].filter(Boolean).join(' ') : seller[k] }}
              </td>
            </tr>
          </table>
        </div>
      </div>
      <div class="panel">
        <h2>견적 조건</h2>
        <div class="form" style="grid-template-columns: 120px 1fr">
          <label>용역기간</label><input id="q-term" v-model="s.service_term" /><label>대금지불조건</label
          ><input id="q-pay" v-model="s.payment_terms" /><label>견적유효기간</label>
          <div>
            <ValidPeriod id="q-valid-kcia" :key="'k' + loaded" v-model="valid.kcia" title="화산협 물질" />
            <ValidPeriod id="q-valid-other" :key="'o' + loaded" v-model="valid.other" title="비화산협 물질" />
            <p class="muted" style="font-size: 12px; margin: 4px 0 0">
              한 견적서에 둘이 섞이면 빠른 날짜를 적습니다. 바꾼 뒤 발급하는 견적서부터 적용됩니다.
            </p>
          </div>
          <label>견적 담당자</label
          ><span class="muted" style="font-size: 13px"
            >상품마다 지정한 담당자(이름·연락처·이메일)가 자동으로 들어갑니다.</span
          >
        </div>
      </div>
    </div>
    <div class="two">
      <div class="panel">
        <h2>정부수입인지(행정수수료) <small class="muted">물질 1개당, 회원 기업 구분 기준</small></h2>
        <table class="grid mini" id="q-fees">
          <thead>
            <tr>
              <th>기업 구분</th>
              <th>후발등록 (원)</th>
              <th>변경등록 (원)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fe in fees" :key="fe.company_size_cd">
              <td>{{ SIZE_NM[fe.company_size_cd] }}</td>
              <td v-for="[k, id, l] in FEE" :key="k">
                <input
                  :id="id + fe.company_size_cd"
                  class="field right"
                  :value="typeof fe[k] === 'string' ? fe[k] : fmt(fe[k])"
                  inputmode="numeric"
                  :aria-label="SIZE_NM[fe.company_size_cd] + ' ' + l"
                  @input="fe[k] = typeAmount($event)"
                  @blur="fe[k] = feeOf(fe[k])"
                />
              </td>
            </tr>
          </tbody>
        </table>
        <p class="muted" style="font-size: 12px; margin: 8px 0 0">
          금액이 바뀌면 여기서 고칩니다. 다음에 발급하는 견적서부터 적용됩니다.
        </p>
      </div>
      <div class="panel">
        <h2>공통 비고</h2>
        <p class="muted" id="q-notes-help" style="font-size: 13px; margin: 0 0 6px">
          등록 구분에 맞는 문구가 견적서 비고에 들어갑니다. 상품에서 '직접 입력'이나 '표시 안 함'을 고르면 쓰지
          않습니다.
        </p>
        <label for="q-notes"><b>후발등록</b></label>
        <textarea class="field" id="q-notes" v-model="s.common_note" style="min-height: 120px"></textarea>
        <label for="q-notes-chg"><b>변경등록</b></label>
        <label class="check" style="margin: 2px 0 6px"
          ><input
            type="checkbox"
            id="q-notes-same"
            true-value="Y"
            false-value="N"
            v-model="s.common_same_yn"
            @change="s.common_note_chg = s.common_note"
          />
          후발등록 내용을 변경등록에서도 사용
          <small class="muted">체크하면 후발등록 내용이 복사되고 여기서는 고칠 수 없습니다</small></label
        >
        <textarea
          class="field"
          id="q-notes-chg"
          :value="s.common_same_yn === 'Y' ? s.common_note : s.common_note_chg"
          :readonly="s.common_same_yn === 'Y'"
          :class="{ locked: s.common_same_yn === 'Y' }"
          style="min-height: 120px"
          @input="s.common_note_chg = $event.target.value"
        ></textarea>
        <p class="muted" style="font-size: 12px; margin: 4px 0 0">
          <code v-pre>{{별지26호 단가}}</code>, <code v-pre>{{전문가/소비자용도 추가금액}}</code>을 적으면 상품에 등록한
          금액으로 바뀌어 표시됩니다.
        </p>
      </div>
    </div>
    <p class="note warn q-prev-note" id="q-prev-note">
      미리보기의 [비고]에는 <b>공통 비고만</b> 나옵니다. 상품마다 넣은 문구까지 보려면 <b>상품 수정 ③ 견적</b>의 [견적서
      미리보기]를 누르세요.
    </p>
    <div class="btns end">
      <PreviewCase id="q-case" v-model="prevCase" /><button
        class="btn"
        type="button"
        id="q-prev-one"
        :disabled="busy"
        @click="preview(false)"
      >
        물질별 견적서 미리보기</button
      ><button class="btn" type="button" id="q-prev-all" :disabled="busy" @click="preview(true)">
        통합 견적서 미리보기</button
      ><button class="btn primary" :disabled="busy">저장</button>
    </div>
  </form>
  <QuoteModal
    v-if="shown"
    :snapshot="shown"
    :title="(shown.kind === '통합' ? '통합' : '물질별') + ' 견적서 미리보기 · 예시'"
    view-only
    @close="shown = null"
    ><p class="note warn q-prev-note">
      [비고]에는 <b>공통 비고만</b> 표시했습니다. 상품마다 넣은 문구는 이 미리보기에 나오지 않습니다.
    </p></QuoteModal
  >
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '@/api';
import ValidPeriod from '@/components/ValidPeriod.vue';
import PreviewCase from '@/components/PreviewCase.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { typeAmount } from '@/composables/inputMask';
import { run, toast } from '@/composables/ui';
import { mockQset } from '@/domain/docs';
import { caseValue, previewCase } from '@/domain/previewCase';
import { sampleQuote } from '@/domain/sampleQuote';
import { SIZE_NM, num } from '@/domain/format';
import { otherValidSetting, validMonths, validPeriodText, VALID_MONTHS_DEFAULT } from '@/domain/quoteValid';
const sellerRows = [
  ['corp_nm', '법인명'],
  ['biz_no', '사업자등록번호'],
  ['ceo_nm', '대표자'],
  ['addr', '주소'],
  ['tel_no', '대표 전화'],
  ['fax_no', '팩스']
];
const FEE = [
  ['fee_amt', 'q-st-', '후발등록'],
  ['chg_fee_amt', 'q-stc-', '변경등록']
];
const s = ref(null),
  fees = ref([]),
  seller = ref(null),
  busy = ref(false),
  loaded = ref(0), // 다시 읽을 때마다 유효기간 칸을 새로 그린다
  valid = reactive({ kcia: null, other: null }); // 견적유효기간 두 벌 (FR-64)
// 예전 자료의 '1 개월'도 저장하는 모양('1개월')으로 맞춘다. 칸을 건드리지 않고 저장해도 거절되지 않게
const periodOf = ({ valid_period, valid_until_dt }) => ({
  valid_period: validPeriodText(validMonths(valid_period) || VALID_MONTHS_DEFAULT),
  valid_until_dt: valid_until_dt || null
});
function readSetting(setting) {
  valid.kcia = periodOf(setting);
  valid.other = periodOf(otherValidSetting(setting));
  s.value = { ...setting };
  loaded.value++;
}
async function load() {
  seller.value = await api.getSeller();
  readSetting(await api.getQuoteSetting());
  const o = ['SMALL', 'MEDIUM', 'LARGE'];
  fees.value = (await api.getStampFees())
    .map(x => ({ ...x }))
    .sort((a, b) => o.indexOf(a.company_size_cd) - o.indexOf(b.company_size_cd));
}
// 정부수입인지 금액: 숫자만, 3자리 쉼표 (12-21). 저장 값은 숫자
const fmt = v => (v === '' || v == null ? '' : num(v));
/** 고치는 중에는 글자, 칸을 떠나거나 보낼 때는 숫자 */
const feeOf = v => {
  const digits = String(v ?? '').replace(/,/g, '');
  return digits === '' ? '' : Number(digits);
};
const draftFees = () => fees.value.map(f => ({ ...f, fee_amt: feeOf(f.fee_amt), chg_fee_amt: feeOf(f.chg_fee_amt) }));
/** 화면에 입력 중인 설정 */
const draftSetting = () => ({
  ...s.value,
  ...valid.kcia,
  other_valid_period: valid.other.valid_period,
  other_valid_until_dt: valid.other.valid_until_dt,
  ...(s.value.common_same_yn === 'Y' ? { common_note_chg: s.value.common_note } : {})
});
const shown = ref(null),
  prevCase = ref(caseValue(true, 'NEW')); // 미리볼 양식과 등록 구분
/** 저장하지 않은 내용까지 넣은 예시 견적서. 발급하지 않는다 */
async function preview(combined) {
  busy.value = true;
  try {
    const data = await run(() => api.adminDocData());
    const quote = sampleQuote(
      data,
      mockQset(seller.value, draftSetting(), draftFees()),
      combined,
      previewCase(prevCase.value)
    );
    if (quote) shown.value = quote;
    else toast('이 구분으로 보여 줄 가격이 있는 상품이 없어 미리보기를 만들 수 없습니다.');
  } finally {
    busy.value = false;
  }
}
async function save() {
  busy.value = true;
  try {
    await run(
      () =>
        api.saveQuoteSetting({
          setting: draftSetting(),
          fees: draftFees()
        }),
      '저장했습니다. 다음에 발급하는 견적서부터 적용됩니다.'
    );
    readSetting(await api.getQuoteSetting());
    window.dispatchEvent(new Event('quote-setting-changed'));
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<style scoped>
.q-prev-note {
  border-left: 4px solid #ea580c;
}
</style>
