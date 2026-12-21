<template>
  <section class="page">
    <div class="wrap">
      <h1>공지사항</h1>
      <div id="ngrid">
        <MockGrid :cols="cols" :rows="list" pager find-ph="제목으로 찾기" row-key="notice_id" date-key="reg_dt">
          <template #c1="{ row }"
            ><router-link :to="'/notices/' + row.notice_id">{{ row.title }}</router-link
            ><span v-if="row.file_ids" title="첨부파일"> 📎</span
            ><span v-if="row.is_new" class="new-badge">New</span></template
          >
          <template #c2="{ row }">{{ row.target_cd === 'MEMBER' ? '회원' : '전체' }}</template><template
            #c3="{ row }"
            >{{ ymd(row.reg_dt) }}</template
          >
        </MockGrid>
      </div>
    </div>
  </section>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import MockGrid from '@/components/MockGrid.vue';
import { api } from '@/api';
import { ymd } from '@/domain/format';
const cols = [
  { key: 'notice_id', label: '번호', cls: 'center' },
  { key: 'title', label: '제목' },
  { key: 'target_cd', label: '공개 대상', cls: 'center' },
  { key: 'reg_dt', label: '작성일', cls: 'center' }
];
const list = ref([]);
onMounted(async () => {
  list.value = await api.listNotices({});
});
</script>
