<!-- 같은 물질이 카트에 있거나 이미 신청했을 때 추가로 담을지 묻는 창 (SCR-M-04, FR-14) -->
<template>
  <Modal
    :title="items.some(c => c.done_yn !== 'Y') ? '이미 담은 물질입니다' : '이미 신청한 물질입니다'"
    tight
    @close="$emit('close')"
    ><div id="cart-dup">
      <p class="dup-nm">
        <b class="nm1" style="--nmw: 100%" :title="product.name_ko">{{ product.name_ko }}</b><small class="muted"
          >CAS No. {{ product.cas_no }}</small
        >
      </p>
      <ul class="dup-list">
        <li v-for="(c, i) in items" :key="i">
          <span class="dup-c"
            ><b>{{ c.reg_nm }}</b> {{ c.band }}</span
          ><span v-if="c.done_yn === 'Y'" class="tag ok done">신청 완료</span
          ><small class="muted">{{ ymd(c.reg_dt) }}</small>
        </li>
      </ul>
      <p class="dup-ask">추가로 담을까요?</p>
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
.dup-nm {
  margin: 0 0 6px;
}
.dup-nm {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.dup-nm b {
  min-width: 0;
  font-size: 17px;
}
.dup-nm small {
  flex: none;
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
  margin-top: 4px;
  padding: 6px 12px;
  border-radius: 10px;
  background: var(--tint);
}
.dup-list small {
  margin-left: auto;
}
.dup-ask {
  margin: 10px 0 0;
  font-weight: 600;
}
</style>
