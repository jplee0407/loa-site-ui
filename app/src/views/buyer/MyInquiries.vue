<template>
  <section class="page">
    <div class="wrap">
      <h1>마이페이지</h1>
      <div class="tabs" style="margin-top: -6px">
        <router-link to="/mypage">구매목록</router-link><router-link class="on" to="/myinquiries">문의 목록</router-link
        ><router-link to="/myinfo">내 정보</router-link>
      </div>
      <div class="panel subpanel" id="inq">
        <MockGrid
          v-if="loaded"
          :cols="cols"
          :rows="list"
          pager
          row-key="inquiry_id"
          date-key="reg_dt"
          find-ph="물질명·CAS 번호로 찾기"
          empty-text="문의 내역이 없습니다."
        >
          <template #c0="{ row }"
            ><span style="white-space: nowrap">{{ ymdhm(row.reg_dt) }}</span></template
          >
          <template #c1="{ row }"
            ><span style="white-space: nowrap">{{ row.cas_no }}</span></template
          >
          <template #c2="{ row }"
            ><span class="nm1" :title="row.name_ko">{{ row.name_ko }}</span></template
          >
          <template #c3="{ row }">{{ BANDS[row.band_no] }}</template>
          <template #c4="{ row }"
            ><a href="#" class="subj" :data-inq="row.inquiry_id" title="보낸 메일 보기" @click.prevent="open(row)">{{
              row.subject
            }}</a></template
          >
        </MockGrid>
      </div>
    </div>
  </section>
  <!-- SCR-M-09-1 보낸 문의 메일 -->
  <Modal v-if="mailView" title="보낸 문의 메일" @close="mailView = null">
    <div id="inq-mail">
      <dl class="kv">
        <dt>보낸 일시</dt>
        <dd>{{ ymdhm(mailView.reg_dt) }}</dd>
        <dt>제목</dt>
        <dd>
          <b>{{ mailView.subject }}</b>
        </dd>
      </dl>
      <div class="mv-body">{{ mailView.body }}</div>
    </div>
    <template #foot><button class="btn primary" @click="mailView = null">닫기</button></template>
  </Modal>
</template>
<script setup>
// SCR-M-09 문의 목록 (FR-81, 2026-12-21): 보낸 문의 → 제목을 누르면 그때 보낸 메일
import { ref, onMounted } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { toast, errMsg } from '@/composables/ui';
import { BANDS, ymdhm } from '@/domain/format';
const cols = [
  { key: 'reg_dt', label: '문의일' },
  { key: 'cas_no', label: 'CAS' },
  { key: 'name_ko', srv: 'product_nm', label: '물질명' },
  { key: 'band_no', label: '톤수' },
  { key: 'subject', label: '제목' }
];
const list = ref([]),
  loaded = ref(false),
  mailView = ref(null);
async function load() {
  try {
    list.value = await api.listMyInquiries();
  } catch (e) {
    toast(errMsg(e), true);
  }
  loaded.value = true;
}
async function open(r) {
  try {
    mailView.value = await api.getMyInquiryMail({ inquiry_id: r.inquiry_id });
  } catch (e) {
    toast(errMsg(e), true);
  }
}
onMounted(load);
</script>
<style scoped>
.subj {
  color: var(--navy);
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}
.mv-body {
  white-space: pre-wrap;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px 14px;
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.7;
  background: #fafbfc;
  max-height: 50vh;
  overflow: auto;
}
</style>
