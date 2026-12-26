<!-- 저장된 파일 내려받기 링크. 서버에 연결했을 때는 받아서 저장하고, 오류면 새 창에 오류 글자를 띄우는 대신 안내 문구를 보여 준다 (NFR-13) -->
<template>
  <a :href="fileUrl(file)" :download="name || file.file_nm" target="_blank" @click="download"><slot /></a>
</template>
<script setup>
import { fileUrl } from '@/api';
import { usesServer } from '@/config';
import { downloadFile } from '@/composables/file';
import { toast, errMsg } from '@/composables/ui';
const props = defineProps({ file: { type: Object, required: true }, name: { type: String, default: '' } });
async function download(event) {
  if (!usesServer()) return; // 테스트 사이트는 링크 그대로
  event.preventDefault();
  try {
    await downloadFile(fileUrl(props.file), props.name || props.file.file_nm);
  } catch (e) {
    toast(errMsg(e), true);
  }
}
</script>
