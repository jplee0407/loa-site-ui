<!-- SCR-A-04-3 가격 변동 이력 팝업 (12-21: 항목 × 시점 표 + 변경 기록, PriceHistView). [상품 수정]을 누르면 창을 닫고 이동 -->
<template>
  <Modal
    :title="
      '가격 변동 이력 – ' + (p.name_ko.length > 30 ? p.name_ko.slice(0, 30) + '…' : p.name_ko) + ' (' + p.cas_no + ')'
    "
    wide
    @close="$emit('close')"
  >
    <div id="phg"><PriceHistView :data="data" /></div>
    <template #foot
      ><router-link class="btn ghost" :to="'/admin/products/' + p.product_id" @click="$emit('close')"
        >상품 수정</router-link
      ><button class="btn primary" @click="$emit('close')">닫기</button></template
    >
  </Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import Modal from './Modal.vue';
import PriceHistView from './PriceHistView.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
const props = defineProps({ p: Object });
defineEmits(['close']);
const data = ref(null);
onMounted(async () => {
  data.value = await run(() => api.getPriceHistory({ product_id: props.p.product_id }));
});
</script>
