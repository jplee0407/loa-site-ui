<template>
  <h1>수신메일 조회</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">사이트에서 발송한 메일 내역입니다.</p><TestNote style="margin:-6px 0 14px">메일은 실제로 보내지 않고 여기에만 기록합니다(인증코드·임시 비밀번호는 가려서 기록).</TestNote>
  <div id="g"><MockGrid :cols="cols" :rows="list" pager :filter="r => !k || r.mail_kind_cd === k" row-key="mail_id">
    <template #tools><select class="field" id="f-k" v-model="k"><option value="">구분 전체</option><option v-for="(v, c) in KIND" :key="c" :value="c">{{ v }}</option></select></template>
    <template #c0="{ row }">{{ KIND[row.mail_kind_cd] || row.mail_kind_cd }}</template><template #c1="{ row }"><button class="link" @click="v = row">{{ row.subject }}</button></template><template #c3="{ row }">{{ ymdhm(row.reg_dt) }}</template></MockGrid></div>
  <Modal v-if="v" title="메일 보기" @close="v = null"><p><b>{{ v.subject }}</b></p><p class="muted" style="font-size:13px">받는 사람: {{ v.to_addr }} · {{ ymdhm(v.reg_dt) }}</p><div class="note" style="white-space:pre-line">{{ v.body }}</div><template #foot><button class="btn primary" @click="v = null">닫기</button></template></Modal>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import TestNote from '@/components/TestNote.vue';  import MockGrid from '@/components/MockGrid.vue'; import Modal from '@/components/Modal.vue'; import { api } from '@/api'; import { ymdhm } from '@/domain/format';
const KIND = { INQUIRY: '문의', UPLOAD: '날인본 업로드', CANCEL: '취소', OWNER_CHANGE: '담당자 지정', AUTH_CODE: '인증코드', ACCOUNT_LOCK: '계정 잠금', FIND_ID: '아이디 찾기', RESET_PWD: '비밀번호 재설정' };
const cols = [{ key: 'mail_kind_cd', label: '구분' }, { key: 'subject', label: '제목' }, { key: 'to_addr', label: '받는 사람' }, { key: 'reg_dt', label: '보낸 일시' }];
const list = ref([]), k = ref(''), v = ref(null); onMounted(async () => { list.value = await api.listMails(); });
</script>
