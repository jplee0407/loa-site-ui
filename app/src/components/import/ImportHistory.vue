<!-- 엑셀 일괄 등록 이력 (FR-42): 누가 언제 무엇을 올렸는지와 원본 엑셀. 원본은 암호화해 저장하고 서버가 풀어서 준다 -->
<template>
  <AgList
    id="xhistory"
    :cols="COLS"
    :rows="list"
    pager
    :filter="r => !admin || r.admin_nm === admin"
    :query="{ is: { admin_nm: admin } }"
    row-key="import_id"
    date-key="reg_dt"
    find-ph="등록자·파일 이름 찾기"
    empty-text="등록 이력이 없습니다."
  >
    <template #tools
      ><select class="field" id="xhist-admin" v-model="admin" aria-label="등록자">
        <option value="">등록자 전체</option>
        <option v-for="name in names" :key="name">{{ name }}</option>
      </select></template
    >
    <template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template>
    <template #c7="{ row }"
      ><button v-if="row.file_id" type="button" class="link nm1 xfile-link" :title="row.file_nm" @click="open(row)">
        {{ row.file_nm }}</button
      ><span v-else class="nm1" :title="row.file_nm + ' (원본을 저장하지 않음)'">{{ row.file_nm }}</span></template
    >
  </AgList>
  <TestNote v-if="!usesServer()" style="margin-top: 10px"
    >누구나 볼 수 있는 테스트 저장소라 원본 엑셀은 저장하지 않고 이력만 남깁니다.</TestNote
  >
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import TestNote from '@/components/TestNote.vue';
import { api, fileUrl } from '@/api';
import { usesServer } from '@/config';
import { run } from '@/composables/ui';
import { downloadFile } from '@/composables/file';
import { ymdhm } from '@/domain/format';
// 변경과 변경 없음을 나눠 세기 전의 이력(same_cnt 없음)은 두 칸 모두 '-'
const COLS = [
  { key: 'reg_dt', label: '등록일시' },
  { key: 'admin_nm', label: '등록자' },
  ...[
    ['total_cnt', '전체'],
    ['created_cnt', '신규'],
    ['updated_cnt', '변경', r => (r.same_cnt == null ? null : r.updated_cnt - r.same_cnt)],
    ['same_cnt', '변경 없음'],
    ['failed_cnt', '실패']
  ].map(([key, label, count = r => r[key]]) => ({ key, label, v: r => count(r)?.toLocaleString('ko-KR') ?? '-' })),
  { key: 'file_nm', label: '원본 엑셀' }
];
const list = ref([]),
  admins = ref([]),
  admin = ref('');
const names = computed(() => [...new Set(admins.value.filter(a => a.role_cd === 'LEAD').map(a => a.admin_nm))]);
const open = row => run(() => downloadFile(fileUrl(row), row.file_nm));
async function load() {
  [list.value, admins.value] = await Promise.all([api.listImports(), api.listAdmins()]);
}
onMounted(load);
</script>
<style scoped>
.xfile-link {
  max-width: 420px;
}
</style>
