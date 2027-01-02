<!-- 화면을 연 뒤 가격이 바뀌었을 때 바뀐 금액을 보여 주고 묻는 창 (FR-17): 구매자의 카트와 수기 발급의 카트가 함께 쓴다 -->
<template>
  <Modal title="가격이 변경되었습니다" compact @close="$emit('close')">
    <div id="price-changed">
      <p>바뀐 금액으로 견적서를 발급합니다.</p>
      <table class="grid">
        <thead>
          <tr>
            <th>물질</th>
            <th class="right">기존 금액</th>
            <th class="right">바뀐 금액</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in changes" :key="c.product_id">
            <td>
              <b class="nm1" :title="c.name">{{ c.name }}</b> <small class="muted">{{ c.cas }}</small>
            </td>
            <td class="right muted" style="text-decoration: line-through">
              {{ c.before == null ? '-' : num(c.before) + '원' }}
            </td>
            <td class="right">
              <b>{{ num(c.after) }}원</b>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="cm-sub pc-vat">부가세 별도</p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">취소</button
      ><button class="btn primary" id="price-accept" @click="$emit('accept')">바뀐 금액으로 발급</button></template
    >
  </Modal>
</template>
<script setup>
import Modal from './Modal.vue';
import { num } from '@/domain/format';
defineProps({ changes: { type: Array, required: true } }); // [{ product_id, name, cas, before, after }]
defineEmits(['close', 'accept']);
</script>
