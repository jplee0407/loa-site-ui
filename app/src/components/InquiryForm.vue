<!-- 문의하기 (SCR-M-04-1, FR-19·20): 톤수와 문의 구분은 누른 자리에 따라 정해져 있고 내용만 입력(선택). 물질 상세와 견적 카트가 같이 씀 -->
<template>
  <Modal v-if="!sent" title="문의하기" @close="$emit('close')">
    <form id="inq-form" @submit.prevent="send">
      <dl class="kv" id="inq-info">
        <dt>물질</dt>
        <dd>
          <span class="nm1" style="--nmw: 100%" :title="product.name_ko">{{ product.name_ko }}</span>
          <small class="muted" style="display: block">CAS {{ product.cas_no }}</small>
        </dd>
        <dt>문의 구분</dt>
        <dd id="inq-kind">{{ kindNm }}</dd>
        <template v-if="sale"
          ><dt>등록 구분</dt>
          <dd>{{ regFullNm(reg) }}</dd></template
        >
        <dt>등록 톤수</dt>
        <dd id="inq-band">{{ bandTxt }}</dd>
      </dl>
      <label for="inq-content" class="inq-h">문의 내용 <small class="muted">(선택)</small></label>
      <textarea
        id="inq-content"
        class="field"
        rows="4"
        v-model="content"
        :maxlength="INQ_CONTENT_MAX"
        placeholder="더 전하실 내용이 있으면 입력해 주세요."
      ></textarea>
      <small class="muted">{{ content.length }} / {{ num(INQ_CONTENT_MAX) }}자</small>
      <p v-if="msg" class="err" id="inq-msg" role="alert">{{ msg }}</p>
      <TestNote>실제 고객 이름·연락처 같은 정보는 입력하지 마세요.</TestNote>
    </form>
    <template #foot
      ><button class="btn ghost" type="button" @click="$emit('close')">취소</button
      ><button class="btn primary" type="submit" form="inq-form" data-act="ask-send" :disabled="busy">
        문의 보내기
      </button></template
    >
  </Modal>
  <Modal v-else title="문의가 접수되었습니다" @close="$emit('close')"
    ><div class="center-msg">
      <div class="big">✉️</div>
      <p>
        <b
          ><span class="nm1" style="--nmw: 60%" :title="product.name_ko">{{ product.name_ko }}</span> ({{
            product.cas_no
          }}) · {{ bandTxt }}</b
        >
      </p>
      <p>문의 구분: {{ kindNm }}</p>
      <p>담당자가 연락드리겠습니다.</p>
      <p class="muted" style="font-size: 13px">
        문의 내용은 K-REACH 대표 메일로 전달되었으며, 마이페이지 [문의 목록]에서 다시 볼 수 있습니다.
      </p>
    </div>
    <template #foot><button class="btn primary" @click="$emit('close')">확인</button></template></Modal
  >
</template>
<script setup>
import { ref } from 'vue';
import Modal from './Modal.vue';
import TestNote from './TestNote.vue';
import { api } from '@/api';
import { errMsg } from '@/composables/ui';
import { num } from '@/domain/format';
import { bandText, regFullNm } from '@/domain/order';
import { INQ_CONTENT_MAX, inqKindNm, inquiryKind } from '@/domain/inquiry';
const props = defineProps({
  product: { type: Object, required: true },
  band: { type: Number, required: true },
  reg: { type: String, default: 'NEW' },
  from: { type: Number, default: null } // 톤수 상향일 때 기존 톤수
});
defineEmits(['close']);
const sale = props.product.sale_yn === 'Y',
  kindNm = inqKindNm(inquiryKind({ sale, band: props.band })),
  bandTxt = bandText({ reg: props.reg, from: props.from, band: props.band });
const content = ref(''),
  sent = ref(false),
  busy = ref(false),
  msg = ref('');
async function send() {
  busy.value = true;
  msg.value = '';
  try {
    await api.inquire({
      product_id: props.product.product_id,
      band: props.band,
      reg: props.reg,
      from_band: props.from,
      content: content.value
    });
    sent.value = true;
  } catch (e) {
    msg.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
</script>
<style scoped>
.inq-h {
  display: block;
  font-weight: 700;
  margin: 0 0 6px;
}
textarea {
  width: 100%;
  resize: vertical;
}
</style>
