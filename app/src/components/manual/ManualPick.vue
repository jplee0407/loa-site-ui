<!-- 고객사 고르기 (FR-91): [견적 발급]과 [견적 카트] 위에 똑같이 나온다 -->
<template>
  <div class="mq-pick">
    <label for="mq-customer"><b>고객사</b></label>
    <select id="mq-customer" class="field" :value="customerId ?? ''" @change="choose">
      <option value="">{{ customers.length ? '저장한 고객사를 고르세요' : '저장한 고객사가 없습니다' }}</option>
      <option v-for="c in customers" :key="c.customer_id" :value="c.customer_id">
        {{ c.company_nm }} · {{ c.company.bizno }} · {{ c.company.name }}{{ c.cart_cnt ? ` (카트 ${c.cart_cnt})` : '' }}
      </option></select
    ><button class="btn sm" type="button" id="mq-new" @click="$emit('select', null)">+ 새 고객사</button>
    <span class="muted mq-pick-help"><slot /></span>
  </div>
</template>
<script setup>
const props = defineProps({ customers: { type: Array, required: true }, customerId: { type: Number, default: null } });
const emit = defineEmits(['select']);
/** 저장하지 않은 내용이 있어 바꾸지 않기로 하면 고르는 칸을 되돌린다 */
function choose({ target: box }) {
  emit('select', Number(box.value) || null, () => (box.value = props.customerId ?? ''));
}
</script>
<style scoped>
.mq-pick {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  padding: 9px 14px;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  background: #eff6ff;
}
.mq-pick .field {
  width: 380px;
}
.mq-pick-help {
  font-size: 13px;
}
</style>
