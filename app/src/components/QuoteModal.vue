<!-- 견적서 보기 (SCR-M-05-1): 발급 당시 값(snapshot)으로 목업과 같은 A4 견적서 -->
<template>
  <Modal :title="title + ' (A4)'" wide a4 @close="$emit('close')">
    <div v-if="html" ref="docEl" v-html="html"></div><p v-else class="muted">불러오는 중…</p>
    <template #foot><button class="btn ghost" @click="$emit('close')">닫기</button><button class="btn primary" :disabled="!html" @click="pdf">PDF 다운로드</button></template>
  </Modal>
</template>
<script setup>
import { docFileName, quoteFirst, docCompany } from '@/domain/format';
import { ref, onMounted, nextTick } from 'vue'; import Modal from './Modal.vue';
import { docsFor } from '@/composables/docs'; import { savePdf } from '@/domain/docs'; import { run } from '@/composables/ui';
const props = defineProps({ snapshot: Object, title: { type: String, default: '견적서 보기' } }); defineEmits(['close']);
const html = ref(''), docEl = ref(null); let D = null;
onMounted(async () => { D = await docsFor(props.snapshot); html.value = D.quoteDoc(props.snapshot.items, props.snapshot.no, props.snapshot.kind); });
async function pdf() { const el = docEl.value.querySelector('.qdoc'); el.__paginate = t => D.paginateQuote(t); await run(() => savePdf(el, docFileName('견적서', { co: docCompany(props.snapshot), cas: quoteFirst(props.snapshot).cas }, props.snapshot.no))); }
</script>
