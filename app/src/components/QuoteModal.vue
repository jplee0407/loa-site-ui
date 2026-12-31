<!-- 견적서 보기 (SCR-M-05-1): 발급 당시 값(snapshot)으로 목업과 같은 A4 견적서 -->
<template>
  <Modal :title="title + ' (A4)'" wide a4 @close="$emit('close')">
    <div v-if="expired" class="note warn" id="q-expired">
      이 견적서는 유효기간({{ expired }}까지)이 지났습니다. 금액이 바뀌었을 수 있으니 견적 카트에서 다시 발급해 주세요.
      <router-link to="/cart">견적 카트로 가기</router-link>
    </div>
    <slot />
    <div ref="frameEl" class="a4-frame" :style="{ height: frameHeight }">
      <div
        v-if="html"
        ref="docEl"
        class="a4-fit"
        :class="{ shrunk: scale < 1 }"
        :style="scale < 1 ? { transform: `scale(${scale})` } : null"
        v-html="html"
      ></div>
      <p v-else class="muted">불러오는 중…</p>
    </div>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">닫기</button
      ><button v-if="!viewOnly" class="btn primary" :disabled="!html" @click="pdf">PDF 다운로드</button></template
    >
  </Modal>
</template>
<script setup>
import { docFileName, quoteFirst, docCompany } from '@/domain/format';
import { ref, nextTick, onMounted, onUnmounted } from 'vue';
import Modal from './Modal.vue';
import { docsFor } from '@/composables/docs';
import { savePdf } from '@/domain/docs';
import { run } from '@/composables/ui';
import { saveServerPdf } from '@/composables/file';
import { usesServer } from '@/config';
const props = defineProps({
  snapshot: Object,
  title: { type: String, default: '견적서 보기' },
  expired: { type: String, default: '' },
  parts: { type: Array, default: null }, // 물질별 견적서 여러 부를 이어서 보여 줄 때 (수기 발급)
  download: { type: Function, default: null }, // 수기 견적서처럼 내려받는 방법이 다를 때
  viewOnly: { type: Boolean, default: false } // 화면으로만 보기 (신청서 작성 화면의 견적번호)
});
defineEmits(['close']);
const html = ref(''),
  docEl = ref(null),
  frameEl = ref(null),
  scale = ref(1),
  frameHeight = ref('');
// 좁은 화면(휴대폰)에서는 A4 모양 그대로 통째로 줄여 보여 준다. PDF는 줄이지 않은 A4 크기로 만든다.
// zoom 은 아이폰에서 글자와 칸이 따로 줄어 겹치므로(12-24) 다 그린 그림을 줄이는 transform 을 쓴다
const A4_WIDTH = (210 / 25.4) * 96; // 210mm → px
function fit() {
  scale.value = Math.min(1, frameEl.value.clientWidth / A4_WIDTH);
  // transform 은 차지하는 자리를 줄이지 않으므로 틀의 높이를 줄어든 만큼으로 맞춘다
  frameHeight.value = scale.value < 1 && docEl.value ? docEl.value.offsetHeight * scale.value + 'px' : '';
}
const fitWidth = new ResizeObserver(() => requestAnimationFrame(() => frameEl.value && fit()));
onMounted(() => fitWidth.observe(frameEl.value));
onUnmounted(() => fitWidth.disconnect());
let D = null;
onMounted(async () => {
  D = await docsFor(props.snapshot);
  html.value = (props.parts || [props.snapshot]).map(q => D.quoteDoc(q.items, q.no, q.kind)).join('');
  await nextTick();
  fitWidth.observe(docEl.value); // 글꼴이 늦게 와서 높이가 바뀌어도 다시 맞춤
});
async function pdf() {
  if (props.download) return props.download();
  if (usesServer()) {
    await run(() => saveServerPdf('/quotes/' + props.snapshot.no + '/pdf'));
    return;
  }
  const el = docEl.value.querySelector('.qdoc');
  el.__paginate = t => D.paginateQuote(t);
  await run(() =>
    savePdf(
      el,
      docFileName('견적서', { co: docCompany(props.snapshot), cas: quoteFirst(props.snapshot).cas }, props.snapshot.no)
    )
  );
}
</script>
