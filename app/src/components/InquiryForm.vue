<!-- 문의하기 (SCR-M-04-1, FR-19·20, 2026-12-23): 문의 구분을 고르고 보냄. 물질 상세와 견적 카트가 같이 씀 -->
<template>
  <Modal v-if="!sent" title="문의하기" @close="$emit('close')">
    <form id="inq-form" @submit.prevent="send">
      <p style="margin: 0 0 12px">
        <b class="nm1" style="--nmw: 60%" :title="product.name_ko">{{ product.name_ko }}</b>
        <span class="muted"> CAS {{ product.cas_no }}</span>
      </p>
      <p class="inq-h">문의 구분</p>
      <div class="inq-kinds">
        <label v-for="k in kinds" :key="k" class="check"
          ><input type="radio" name="inq-kind" :value="k" v-model="f.kind" />
          <span
            ><b>{{ INQ_KINDS[k].nm }}</b> <small class="muted">{{ INQ_KINDS[k].desc }}</small></span
          ></label
        >
      </div>
      <div class="form inq-fields">
        <template v-if="f.kind === 'UPGRADE'">
          <label class="req" for="inq-from">기존 등록 톤수</label>
          <select id="inq-from" class="field" v-model="f.from_band">
            <option :value="null">선택해 주세요</option>
            <option v-for="b in fromBands" :key="b" :value="b">{{ BANDS[b] }}</option>
          </select>
        </template>
        <label class="req" for="inq-band">{{ f.kind === 'UPGRADE' ? '올릴 등록 톤수' : '등록 톤수' }}</label>
        <select id="inq-band" class="field" v-model="f.band" :disabled="f.kind === 'BULK'">
          <option v-for="b in bands" :key="b" :value="b">{{ BANDS[b] }}</option>
        </select>
        <template v-if="f.kind === 'UPGRADE'">
          <label for="inq-buyfrom">구매한 회사</label>
          <input
            id="inq-buyfrom"
            class="field"
            v-model="f.buy_from"
            :maxlength="INQ_BUYFROM_MAX"
            placeholder="참조권을 구매한 회사 이름 (선택)"
          />
        </template>
        <label :class="{ req: f.kind === 'ETC' }" for="inq-content">문의 내용</label>
        <div>
          <textarea
            id="inq-content"
            class="field"
            rows="4"
            v-model="f.content"
            :maxlength="INQ_CONTENT_MAX"
            :placeholder="
              f.kind === 'ETC' ? '문의하실 내용을 입력해 주세요.' : '더 전하실 내용이 있으면 입력해 주세요. (선택)'
            "
          ></textarea>
          <small class="muted">{{ f.content.length }} / {{ num(INQ_CONTENT_MAX) }}자</small>
        </div>
      </div>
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
          }}) · {{ BANDS[f.band] }}</b
        >
      </p>
      <p>문의 구분: {{ INQ_KINDS[f.kind].nm }}</p>
      <p>담당자가 연락드리겠습니다.</p>
      <p class="muted" style="font-size: 13px">
        문의 내용은 K-REACH 대표 메일로 전달되었으며, 마이페이지 [문의 목록]에서 다시 볼 수 있습니다.
      </p>
    </div>
    <template #foot><button class="btn primary" @click="$emit('close')">확인</button></template></Modal
  >
</template>
<script setup>
import { ref, reactive, computed, watch } from 'vue';
import Modal from './Modal.vue';
import TestNote from './TestNote.vue';
import { api } from '@/api';
import { errMsg } from '@/composables/ui';
import { BANDS, num } from '@/domain/format';
import { INQUIRY_BAND } from '@/domain/pricing';
import {
  INQ_KINDS,
  INQ_CONTENT_MAX,
  INQ_BUYFROM_MAX,
  inquiryKinds,
  inquiryBands,
  defaultInquiryKind,
  checkInquiry
} from '@/domain/inquiry';
const props = defineProps({ product: { type: Object, required: true }, band: { type: Number, default: 0 } });
defineEmits(['close']);
const sale = props.product.sale_yn === 'Y',
  maxBand = props.product.max_band;
const kinds = inquiryKinds({ sale });
const f = reactive({
  kind: defaultInquiryKind({ sale, band: props.band }),
  band: props.band,
  from_band: null,
  buy_from: '',
  content: ''
});
const sent = ref(false),
  busy = ref(false),
  msg = ref('');
const all = inquiryBands({ sale, maxBand }); // 판매물질은 1,000톤 이상도 문의할 수 있음
const bands = computed(() => (f.kind === 'UPGRADE' ? all.filter(b => b > 0) : all)); // 상향은 10톤 이상으로만 올릴 수 있음
const fromBands = computed(() => all.filter(b => b < f.band));
watch(
  () => f.kind,
  k => {
    if (k === 'BULK') f.band = INQUIRY_BAND;
    if (k === 'UPGRADE' && f.band === 0 && maxBand > 0) f.band = 1;
  }
);
watch(
  () => f.band,
  b => {
    if (f.from_band != null && f.from_band >= b) f.from_band = null;
  }
);
watch(f, () => (msg.value = '')); // 입력을 고치면 안내 문구를 지움
async function send() {
  msg.value =
    checkInquiry({
      kind: f.kind,
      sale,
      maxBand,
      band: f.band,
      fromBand: f.from_band,
      buyFrom: f.buy_from,
      content: f.content
    }) || '';
  if (msg.value) return;
  busy.value = true;
  try {
    await api.inquire({ product_id: props.product.product_id, ...f });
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
  font-weight: 700;
  margin: 0 0 6px;
}
.inq-kinds {
  display: grid;
  gap: 6px;
  margin-bottom: 14px;
}
.inq-fields {
  grid-template-columns: 120px 1fr;
}
.inq-fields textarea {
  width: 100%;
  resize: vertical;
}
@media (max-width: 560px) {
  .inq-fields {
    grid-template-columns: 1fr;
  }
}
</style>
