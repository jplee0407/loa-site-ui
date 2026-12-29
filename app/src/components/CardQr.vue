<!-- 명함 QR 창 (FR-89, 대시보드 오른쪽 위). QR에는 https://loahub.net/card 가 들어 있다. 명함은 인쇄하면 고칠 수 없으므로 이 그림과 주소를 바꾸지 않는다 -->
<template>
  <Modal title="명함 QR" @close="$emit('close')">
    <div class="card-qr">
      <img :src="qrUrl" alt="명함 QR" />
      <div>
        <b>https://loahub.net/card</b>
        <p class="muted">찍으면 구매자 첫 화면이 열리고, 유입 통계에 '명함 QR'로 셉니다.</p>
        <p class="caution">인쇄는 사이트를 연 뒤 휴대폰으로 찍어 보고 진행하세요. 인쇄 크기는 2cm 이상을 권합니다.</p>
      </div>
    </div>
    <template #foot
      ><button class="btn" id="qr-png" @click="savePng">PNG 내려받기</button
      ><button class="btn primary" id="qr-svg" @click="saveSvg">SVG 내려받기 (인쇄용)</button></template
    >
  </Modal>
</template>
<script setup>
import Modal from '@/components/Modal.vue';
import qrSvg from '@/assets/card-qr.svg?raw';
import { run } from '@/composables/ui';
import { saveBlob } from '@/composables/file';
defineEmits(['close']);

const NAME = 'LOAHUB_명함QR';
const PNG_SIZE = 1320; // 가로세로 33칸의 40배: 칸이 정확히 나뉘어 번지지 않는다
const qrUrl = 'data:image/svg+xml,' + encodeURIComponent(qrSvg);

const saveSvg = () => saveBlob(new Blob([qrSvg], { type: 'image/svg+xml' }), NAME + '.svg');

const savePng = () =>
  run(async () => {
    const image = new Image(PNG_SIZE, PNG_SIZE);
    image.src = qrUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PNG_SIZE;
    canvas.getContext('2d').drawImage(image, 0, 0, PNG_SIZE, PNG_SIZE);
    saveBlob(await new Promise(done => canvas.toBlob(done, 'image/png')), NAME + '.png');
  });
</script>
<style scoped>
.card-qr {
  display: flex;
  gap: 20px;
  align-items: center;
}
.card-qr img {
  width: 190px;
  border: 1px solid #cbd5e1;
}
.card-qr p {
  font-size: 13px;
}
.caution {
  color: #b45309;
}
</style>
