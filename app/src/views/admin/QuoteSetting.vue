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
            <p v-if="passed" class="err" id="q-valid-passed" style="font-size: 13px; margin: 0 0 6px">
              정한 날짜({{ passed }})가 지나 발급일로부터 {{ months }}개월로 돌아갔습니다. 확인하고 저장하면 알림이
              사라집니다.
            </p>
            <label class="vrow"
              ><input type="radio" name="q-vmode" value="M" v-model="mode" /> <span>발급일로부터</span
              ><input
                id="q-valid"
                v-model.number="months"
                type="number"
                min="1"
                :max="VALID_MONTHS_MAX"
                required
                class="field"
                style="width: 72px; text-align: right"
                :disabled="mode !== 'M'"
              /><span>개월 (1~{{ VALID_MONTHS_MAX }})</span></label
            >
            <label class="vrow"
              ><input type="radio" name="q-vmode" value="D" v-model="mode" /> <span>마지막 날짜</span
              ><input
                id="q-valid-date"
                v-model="lastDay"
                type="date"
                :min="today()"
                :max="quoteValidUntil(today(), validPeriodText(VALID_MONTHS_MAX))"
                required
                class="field"
                style="width: 160px"
                :disabled="mode !== 'D'"
              /><span>까지</span></label
            >
            <p class="muted" id="q-valid-ex" style="font-size: 12px; margin: 4px 0 0">
              <template v-if="mode === 'M'"
                >예: 오늘 발급하면 <b>{{ validEx }}까지</b> (달 끝은 그달 마지막 날)</template
              >
              <template v-else
                >오늘 발급하면 <b>{{ lastDay }}까지</b>. 이 날짜가 지나면 자동으로
                <b>발급일로부터 {{ months }}개월</b>로 돌아가고 관리자에게 알립니다.</template
              >
              <br />바꾼 뒤 발급하는 견적서부터 적용됩니다.
            </p>
          </div>
          <label>담당자 정보</label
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
                  :value="fmt(fe[k])"
                  inputmode="numeric"
                  :aria-label="SIZE_NM[fe.company_size_cd] + ' ' + l"
                  @input="onFee(fe, k, $event)"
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
          등록 구분에 맞는 문구가 견적서 비고 맨 위에 들어가고, 그 아래에 물질별 비고와 적용 환율이 붙습니다.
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
          <code v-pre>{{별지26호 단가}}</code>, <code v-pre>{{소비자용도 추가금액}}</code>을 적으면 상품에 등록한
          금액으로 바뀌어 표시됩니다.
        </p>
      </div>
    </div>
    <div class="btns end">
      <button class="btn" type="button" disabled title="단계 ③에서 연결">물질별 견적서 미리보기</button
      ><button class="btn" type="button" disabled title="단계 ③에서 연결">통합 견적서 미리보기</button
      ><button class="btn primary" :disabled="busy">저장</button>
    </div>
  </form>
</template>
<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { SIZE_NM, num, localYmd } from '@/domain/format';
import {
  validMonths,
  validPeriodText,
  quoteValidUntil,
  validDatePassed,
  VALID_MONTHS_DEFAULT,
  VALID_MONTHS_MAX
} from '@/domain/quoteValid';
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
  mode = ref('M'), // 유효기간 방식: M 개월, D 마지막 날짜 (FR-64, 12-28)
  lastDay = ref(''),
  passed = ref(''), // 지나간 마지막 날짜
  months = ref(VALID_MONTHS_DEFAULT);
// 날짜로 바꾸면 개월 칸이 잠기므로, 잘못 적어 둔 개월은 저장된 값으로 되돌린다(날짜가 지나면 돌아갈 값)
watch(mode, way => {
  if (way === 'D' && !(months.value >= 1 && months.value <= VALID_MONTHS_MAX))
    months.value = validMonths(s.value.valid_period) || VALID_MONTHS_DEFAULT;
});
const today = () => localYmd(new Date());
const validEx = computed(() =>
  quoteValidUntil(today(), validPeriodText(months.value >= 1 ? months.value : VALID_MONTHS_DEFAULT))
);
function readValid(setting) {
  const isPassed = validDatePassed(setting, today());
  months.value = validMonths(setting.valid_period) || VALID_MONTHS_DEFAULT;
  mode.value = setting.valid_until_dt && !isPassed ? 'D' : 'M';
  passed.value = isPassed ? setting.valid_until_dt : '';
  lastDay.value = mode.value === 'D' ? setting.valid_until_dt : validEx.value;
}
async function load() {
  seller.value = await api.getSeller();
  s.value = { ...(await api.getQuoteSetting()) };
  readValid(s.value);
  const o = ['SMALL', 'MEDIUM', 'LARGE'];
  fees.value = (await api.getStampFees())
    .map(x => ({ ...x }))
    .sort((a, b) => o.indexOf(a.company_size_cd) - o.indexOf(b.company_size_cd));
}
// 정부수입인지 금액: 숫자만, 3자리 쉼표 (12-21). 저장 값은 숫자
const fmt = v => (v === '' || v == null ? '' : num(v));
function onFee(fe, k, e) {
  const d = e.target.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  fe[k] = d === '' ? '' : Number(d);
  e.target.value = fmt(fe[k]);
}
async function save() {
  busy.value = true;
  try {
    await run(
      () =>
        api.saveQuoteSetting({
          setting: {
            ...s.value,
            valid_period: validPeriodText(months.value),
            valid_until_dt: mode.value === 'D' ? lastDay.value : null
          },
          fees: fees.value
        }),
      '저장했습니다. 다음에 발급하는 견적서부터 적용됩니다.'
    );
    passed.value = '';
    window.dispatchEvent(new Event('quote-setting-changed'));
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<style scoped>
.vrow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 6px;
}
</style>
