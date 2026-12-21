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
            <div class="inline">
              <span>발급일로부터</span
              ><input
                id="q-valid"
                v-model.number="months"
                type="number"
                inputmode="numeric"
                style="max-width: 80px; text-align: right"
              /><span>개월</span>
            </div>
            <p class="muted" id="q-valid-ex" style="font-size: 12px; margin: 4px 0 0">
              견적서에는 날짜로 표시됩니다. 예: 오늘 발급하면 <b>{{ validEx }}까지</b> (달 끝은 그달 마지막 날)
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
        <h2>전자수입인지(행정수수료) <small class="muted">물질 1개당, 회원 기업 구분 기준</small></h2>
        <div class="form" style="grid-template-columns: 140px 1fr">
          <template v-for="fe in fees" :key="fe.company_size_cd"
            ><label>{{ SIZE_NM[fe.company_size_cd] }}</label>
            <div class="inline">
              <input
                :id="'q-st-' + fe.company_size_cd"
                class="right"
                :value="fmt(fe.fee_amt)"
                inputmode="numeric"
                style="max-width: 160px; text-align: right"
                @input="onFee(fe, $event)"
              /><span>원</span>
            </div></template
          >
        </div>
        <p class="muted" style="font-size: 12px; margin: 8px 0 0">
          금액이 바뀌면 여기서 고칩니다. 다음에 발급하는 견적서부터 적용됩니다.
        </p>
      </div>
      <div class="panel">
        <h2>공통 비고</h2>
        <p class="muted" id="q-notes-help" style="font-size: 13px; margin: 0 0 6px">
          아래 입력 텍스트는 모든 견적서의 비고에 포함됩니다.
        </p>
        <textarea class="field" id="q-notes" v-model="s.common_note" style="min-height: 120px"></textarea>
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
import { ref, computed, onMounted } from 'vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { SIZE_NM, num, localYmd } from '@/domain/format';
import { validMonths, validPeriodText, quoteValidUntil, VALID_MONTHS_DEFAULT } from '@/domain/quoteValid';
const sellerRows = [
  ['corp_nm', '법인명'],
  ['biz_no', '사업자등록번호'],
  ['ceo_nm', '대표자'],
  ['addr', '주소'],
  ['tel_no', '대표 전화'],
  ['fax_no', '팩스']
];
const s = ref(null),
  fees = ref([]),
  seller = ref(null),
  busy = ref(false),
  months = ref(VALID_MONTHS_DEFAULT);
const today = () => localYmd(new Date());
const validEx = computed(() =>
  quoteValidUntil(today(), validPeriodText(months.value >= 1 ? months.value : VALID_MONTHS_DEFAULT))
);
async function load() {
  seller.value = await api.getSeller();
  s.value = { ...(await api.getQuoteSetting()) };
  months.value = validMonths(s.value.valid_period) || VALID_MONTHS_DEFAULT;
  const o = ['SMALL', 'MEDIUM', 'LARGE'];
  fees.value = (await api.getStampFees())
    .map(x => ({ ...x }))
    .sort((a, b) => o.indexOf(a.company_size_cd) - o.indexOf(b.company_size_cd));
}
// 전자수입인지 금액: 숫자만, 3자리 쉼표 (12-21). 저장 값은 숫자
const fmt = v => (v === '' || v == null ? '' : num(v));
function onFee(fe, e) {
  const d = e.target.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  fe.fee_amt = d === '' ? '' : Number(d);
  e.target.value = fmt(fe.fee_amt);
}
async function save() {
  busy.value = true;
  try {
    await run(
      () =>
        api.saveQuoteSetting({
          setting: { ...s.value, valid_period: validPeriodText(months.value) },
          fees: fees.value
        }),
      '저장했습니다. 다음에 발급하는 견적서부터 적용됩니다.'
    );
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
