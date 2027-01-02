<!-- 같은 물질이 카트에 있거나 이미 신청했을 때 추가로 담을지 묻는 창 (SCR-M-04, FR-14) -->
<template>
  <Modal
    :title="items.some(c => c.done_yn !== 'Y') ? '이미 담은 물질입니다' : '이미 신청한 물질입니다'"
    compact
    @close="$emit('close')"
    ><div id="cart-dup">
      <p class="cm-name">
        <b class="nm1" style="--nmw: 100%" :title="product.name_ko">{{ product.name_ko }}</b><small class="muted"
          >CAS No. {{ product.cas_no }}</small
        >
      </p>
      <ul class="dup-list cm-box">
        <li v-for="(c, i) in items" :key="i">
          <span class="dup-c"
            ><b>{{ c.reg_nm }}</b> <span class="dup-band">{{ c.band }}</span></span
          ><span class="dup-when"
            ><span v-if="c.done_yn === 'Y'" class="tag ok done">신청 완료</span
            ><small class="muted">{{ ymd(c.reg_dt) }}</small></span
          >
        </li>
      </ul>
      <p class="cm-tip"><b>추가로 담을까요?</b></p>
    </div>
    <template #foot
      ><button class="btn ghost" data-dup="cancel" @click="$emit('close')">취소</button
      ><slot><router-link class="btn" data-dup="cart" to="/cart">카트 보기</router-link></slot
      ><button class="btn primary" data-dup="add" :disabled="busy" @click="$emit('add')">추가로 담기</button></template
    ></Modal
  >
</template>
<script setup>
import Modal from './Modal.vue';
import { ymd } from '@/domain/format';
defineProps({
  product: { type: Object, required: true },
  items: { type: Array, required: true }, // [{ reg_nm, band, done_yn, reg_dt }]
  busy: Boolean
});
defineEmits(['close', 'add']);
</script>
<style scoped>
.dup-list {
  padding: 0;
  list-style: none;
}
.dup-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 12px;
}
.dup-list li + li {
  border-top: 1px solid #eef2f7;
}
.dup-c b {
  margin-right: 4px;
  font-weight: 600;
}
.dup-band {
  color: #475569;
  white-space: nowrap;
}
.dup-when {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.dup-when .tag {
  padding: 0 7px;
  font-size: 11px;
}
</style>
