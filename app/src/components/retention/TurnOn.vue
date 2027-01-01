<!-- 보관정보 삭제를 켤 때: 지금 바로 지울지, 시간을 예약할지 고른다 (FR-94) -->
<template>
  <Modal :title="item.name + ' 삭제를 켤까요?'" @close="$emit('close')"
    ><p>
      {{ item.period }} 정보 <b>{{ num(row.target_cnt) }}건</b>을 지우고, 그 뒤로는 끌 때까지 매일 새벽 3시 30분에 계속
      지웁니다.
    </p>
    <p class="muted">지우는 정보: {{ item.text }}</p>
    <fieldset class="to-when">
      <legend>언제 지울까요?</legend>
      <label><input v-model="when" type="radio" value="NOW" id="to-now" /> 지금 바로</label>
      <label><input v-model="when" type="radio" value="LATER" id="to-later" /> 시간 예약</label>
      <DateTimePick
        v-if="when === 'LATER'"
        v-model="startDt"
        id="to-dt"
        label="지우기 시작할 날짜와 시간"
        :min="localDt(new Date()).slice(0, 16)"
      />
    </fieldset>
    <p><b>지운 정보는 되돌릴 수 없습니다.</b></p>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">취소</button
      ><button
        class="btn danger"
        data-ok
        :disabled="busy || (when === 'LATER' && !startDt)"
        @click="$emit('ok', when === 'LATER' ? startDt : null)"
      >
        {{ when === 'LATER' ? '예약하기' : '켜고 지우기' }}
      </button></template
    ></Modal
  >
</template>
<script setup>
import { computed, ref } from 'vue';
import DateTimePick from '@/components/DateTimePick.vue';
import Modal from '@/components/Modal.vue';
import { localDt, localYmd, num } from '@/domain/format';
import { RETENTION_ITEMS } from '@/domain/retention';

const props = defineProps({ row: { type: Object, required: true }, busy: Boolean });
defineEmits(['close', 'ok']);
const item = computed(() => RETENTION_ITEMS[props.row.item_cd]);
const when = ref('NOW'),
  startDt = ref(tomorrowDawn());

/** 예약 칸의 처음 값: 쓰는 사람이 적은 다음 날 새벽 2시 */
function tomorrowDawn() {
  const day = new Date();
  day.setDate(day.getDate() + 1);
  return localYmd(day) + 'T02:00';
}
</script>
<style scoped>
.to-when {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 20px;
  min-height: 72px;
  margin: 14px 0;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
</style>
