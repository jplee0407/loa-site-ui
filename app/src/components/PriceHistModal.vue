<!-- SCR-A-04-3 가격 변동 이력 팝업 -->
<template>
  <Modal :title="'가격 변동 이력 – ' + (p.name_ko.length > 30 ? p.name_ko.slice(0, 30) + '…' : p.name_ko) + ' (' + p.cas_no + ')'" wide @close="$emit('close')">
    <div id="phg"><MockGrid :cols="cols" :rows="list" no-find date-key="reg_dt" empty-text="가격 변동 이력이 없습니다.">
      <template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template><template #c2="{ row }">{{ money(row.before_amt, row.currency_cd) }}</template><template #c3="{ row }">{{ money(row.after_amt, row.currency_cd) }}</template></MockGrid></div>
    <template #foot><router-link class="btn ghost" :to="'/admin/products/' + p.product_id">상품 수정</router-link><button class="btn primary" @click="$emit('close')">닫기</button></template>
  </Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import Modal from './Modal.vue'; import MockGrid from './MockGrid.vue'; import { api } from '@/api'; import { money, ymdhm } from '@/domain/format';
const props = defineProps({ p: Object }); defineEmits(['close']);
const cols = [{ key: 'reg_dt', label: '변경일' }, { key: 'item_nm', label: '항목' }, { key: 'before_amt', label: '변경 전' }, { key: 'after_amt', label: '변경 후' }, { key: 'reg_admin_nm', label: '변경자' }];
const list = ref([]); onMounted(async () => { list.value = await api.getPriceHistory({ product_id: props.p.product_id }); });
</script>
