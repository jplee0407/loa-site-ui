<!-- 접수 후 절차 안내 (FR-82, 2026-12-22): 확인 전화 → 세금계산서 → 입금 → 승인처리, 단계별 예상 기간·비용(참고). 문구 원본은 content/guide.js AFTER_STEPS -->
<template>
  <div class="after-steps">
    <h3>이후 절차</h3>
    <ol>
      <li v-for="(x, i) in AFTER_STEPS" :key="i">
        <b>{{ x.t }}</b> <span class="who">{{ x.who }}</span>
        <p>{{ x.d }}</p>
        <small>예상 기간: {{ x.when }}</small>
      </li>
    </ol>
    <p class="muted total">{{ AFTER_TOTAL }}</p>
    <div v-if="amount != null" class="cost" id="after-cost">
      <b>비용(참고)</b> 신청 금액 {{ num(amount) }}원 + 부가세 {{ num(vat) }}원 =
      <b>합계 {{ num(amount + vat) }}원</b>
      <small
        >견적서에 적힌 원화 금액을 기준으로 청구하며, 정부수입인지 구매대행을 고른 경우 그 금액이 더해집니다.</small
      >
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { AFTER_STEPS, AFTER_TOTAL } from '@/content/guide';
import { num } from '@/domain/format';
const props = defineProps({ amount: { type: Number, default: null } }); // amount: 신청 금액(원, VAT 별도, 수입인지 제외) — 주면 부가세·합계를 보여 줌
const vat = computed(() => Math.round((props.amount || 0) * 0.1));
</script>
<style scoped>
.after-steps {
  text-align: left;
}
.after-steps h3 {
  font-size: 15px;
  margin: 0 0 8px;
}
.after-steps ol {
  margin: 0;
  padding-left: 20px;
}
.after-steps li {
  margin: 0 0 10px;
  font-size: 14px;
}
.after-steps li p {
  margin: 2px 0;
  color: var(--ink2, #475569);
}
.after-steps li small {
  color: var(--navy, #1e3a8a);
}
.after-steps .who {
  font-size: 12px;
  color: #64748b;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 6px;
  margin-left: 4px;
}
.after-steps .total {
  font-size: 13px;
  margin: 6px 0 0;
}
.after-steps .cost {
  margin-top: 10px;
  padding: 10px 12px;
  background: var(--tint);
  border-radius: 8px;
  font-size: 14px;
}
.after-steps .cost small {
  display: block;
  color: #64748b;
  margin-top: 4px;
}
</style>
