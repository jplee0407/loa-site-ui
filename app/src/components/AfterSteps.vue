<!-- 접수 후 절차 안내 (FR-82, 12-23 간결하게): 다음 절차 한 줄 + 합계, 단계별 설명은 [다음 절차 자세히 보기]. 문구 원본은 content/guide.js AFTER_STEPS -->
<template>
  <div class="after-steps">
    <dl>
      <dt>다음 절차</dt>
      <dd>{{ AFTER_NEXT }}</dd>
      <template v-if="amount != null"
        ><dt>합계 금액</dt>
        <dd id="after-cost">
          <b>{{ num(total) }}원</b> <small class="muted">부가세 포함</small>
        </dd></template
      >
    </dl>
    <details>
      <summary>다음 절차 자세히 보기</summary>
      <ol>
        <li v-for="(x, i) in AFTER_STEPS" :key="i">
          <b>{{ x.t }}</b> <span class="who">{{ x.who }}</span>
          <p>{{ x.d }}</p>
          <small>예상 기간: {{ x.when }}</small>
        </li>
      </ol>
      <p class="muted total">{{ AFTER_TOTAL }}</p>
      <p v-if="amount != null" class="muted total">
        견적서 금액 {{ num(amount) }}원 + 부가세 {{ num(total - amount) }}원. 정부수입인지 구매대행을 고른 경우 그
        금액도 들어 있습니다.
      </p>
    </details>
  </div>
</template>
<script setup>
import { computed } from 'vue';
import { AFTER_STEPS, AFTER_NEXT, AFTER_TOTAL } from '@/content/guide';
import { num, withVat } from '@/domain/format';
const props = defineProps({ amount: { type: Number, default: null } }); // amount: 견적서의 그 물질 금액(원, VAT 별도, 고른 정부수입인지 포함) — 주면 부가세·합계를 보여 줌
const total = computed(() => withVat(props.amount || 0));
</script>
<style scoped>
.after-steps {
  text-align: left;
}
.after-steps dl {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 6px 10px;
  margin: 0 0 12px;
  font-size: 15px;
}
.after-steps dt {
  color: #64748b;
}
.after-steps dd {
  margin: 0;
}
.after-steps summary {
  cursor: pointer;
  font-size: 14px;
  color: var(--navy, #1e3a8a);
}
.after-steps ol {
  margin: 10px 0 0;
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
</style>
