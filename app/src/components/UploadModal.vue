<template>
  <Modal title="날인본 업로드" @close="$emit('close')">
    <dl class="kv">
      <dt>문서번호</dt>
      <dd>{{ docNo || '-' }}</dd>
      <dt>물질</dt>
      <dd>
        <span class="nm1" style="--nmw: calc(100% - 200px)" :title="name">{{ name }}</span> (CAS {{ cas }}) · {{ band }}
      </dd>
    </dl>
    <p class="muted" style="font-size: 14px">
      날인한 신청서 스캔본(PDF·JPG)을 올려 주세요. 문서번호가 같은지 꼭 확인해 주세요.
    </p>
    <input type="file" v-file id="upf" accept=".pdf,.jpg,.png" @change="file = $event.target.files[0]" />
    <p class="err" id="upe">{{ err }}</p>
    <template #foot
      ><button class="btn ghost" @click="$emit('close')">나중에</button
      ><button class="btn primary" :disabled="busy" @click="up">업로드</button></template
    >
  </Modal>
</template>
<script setup>
import { errMsg } from '@/composables/ui';
import { ref } from 'vue';
import Modal from './Modal.vue';
import { api } from '@/api';
import { readFile } from '@/composables/file';
const props = defineProps({ appId: Number, docNo: String, name: String, cas: String, band: String });
const emit = defineEmits(['close', 'done']);
const file = ref(null),
  err = ref(''),
  busy = ref(false);
async function up() {
  if (!file.value) {
    err.value = '날인한 스캔본 파일을 선택해 주세요.';
    return;
  }
  busy.value = true;
  try {
    await api.uploadSigned({ app_id: props.appId, file: await readFile(file.value) });
    window.dispatchEvent(new Event('apps-changed'));
    emit('done');
  } catch (e) {
    err.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
</script>
