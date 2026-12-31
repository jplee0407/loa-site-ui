<template>
  <!-- 목록 = AG Grid 무료판(components/AgList.vue, 12-21) -->
  <h1>감사로그</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    관리자와 회원의 로그인, 메뉴 접근, 주요 행위(등록·수정·삭제·다운로드·업로드·담당자 변경 등), 메일 발송 내역을
    기록합니다. 회사 정보를 고치면 고친 사람의 소속·이름과 고치기 전후 내용을 함께 남깁니다. 기록은 수정·삭제할 수
    없습니다.
  </p>
  <div id="g">
    <AgList ref="grid" :cols="cols" :rows="list" pager :filter="flt" :query="query" row-key="log_id" date-key="reg_dt">
      <template #tools
        ><select class="field" id="f-a" v-model="a">
          <option value="">구분 전체</option>
          <option v-for="(v, c) in ACT" :key="c" :value="c">{{ v }}</option></select
        ><select class="field" id="f-t" v-model="t">
          <option value="">사용자 전체</option>
          <option value="ADMIN">관리자</option>
          <option value="MEMBER">회원</option>
          <option value="SYSTEM">시스템</option>
          <option value="GUEST">비회원</option></select
        ><select class="field" id="f-r" v-model="r">
          <option value="">결과 전체</option>
          <option value="OK">성공</option>
          <option value="FAIL">실패</option></select
        ><button class="btn sm ghost" @click="xls">엑셀 다운로드</button></template
      >
      <template #c0="{ row }">{{ ymdhms(row.reg_dt) }}</template><template #c1="{ row }">{{
        TYP[row.actor_type_cd]
      }}</template
      ><template #c3="{ row }"
        ><span class="tag">{{ ACT[row.action_cd] || row.action_cd }}</span></template
      >
      <template #c4="{ row }"
        ><span :title="row.target">{{ shortTarget(row.target) }}</span></template
      >
      <template #c8="{ row }"
        ><span class="tag" :class="row.result_cd === 'FAIL' ? 'no' : 'ok'">{{
          row.result_cd === 'FAIL' ? '실패' : '성공'
        }}</span></template
      ></AgList
    >
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { downloadXlsx } from '@/composables/xlsx';
import { shortTarget } from '@/domain/format';
const ACT = {
  LOGIN: '로그인',
  LOGIN_FAIL: '로그인 실패',
  MENU: '메뉴 접근',
  CREATE: '등록',
  UPDATE: '수정',
  DELETE: '삭제',
  DOWNLOAD: '다운로드',
  UPLOAD: '업로드',
  MAIL: '메일 발송'
};
const TYP = { ADMIN: '관리자', MEMBER: '회원', GUEST: '비회원', SYSTEM: '시스템' };
const ymdhms = d => String(d || '').replace('T', ' ');
// v = 화면에 보이는 글자 → 칸 필터·정렬·찾기가 같은 글자를 씀 (AG Grid, 12-21)
const cols = [
  { key: 'reg_dt', label: '일시', v: r => ymdhms(r.reg_dt) },
  { key: 'actor_type_cd', label: '사용자 구분', v: r => TYP[r.actor_type_cd] || '' },
  { key: 'actor_id', label: '사용자' },
  { key: 'action_cd', label: '구분', v: r => ACT[r.action_cd] || r.action_cd },
  { key: 'target', label: '대상·내용', cls: 'wrap' },
  { label: '소속·이름', srv: 'actor_nm', v: r => [r.actor_company_nm, r.actor_nm].filter(Boolean).join(' ') },
  { key: 'detail', label: '수정 내용(전 → 후)', cls: 'wrap', v: r => (r.detail || '').split('\n').join(' / ') },
  { key: 'ip_addr', label: 'IP' },
  { key: 'result_cd', label: '결과', v: r => (r.result_cd === 'FAIL' ? '실패' : '성공') }
];
const list = ref([]),
  grid = ref(null),
  a = ref(''),
  t = ref(''),
  r = ref('');
const flt = x =>
  (!a.value || x.action_cd === a.value) &&
  (!t.value || x.actor_type_cd === t.value) &&
  (!r.value || x.result_cd === r.value);
const query = computed(() => ({ action: a.value, actorType: t.value, is: { result_cd: r.value } })); // 서버 목록일 때 같은 조건
async function xls() {
  const found = await run(() => grid.value.allRows());
  downloadXlsx(
    '감사로그.xlsx',
    ['일시', '사용자 구분', '사용자', '구분', '대상·내용', '소속', '이름', '수정 내용(전 → 후)', 'IP', '결과'],
    found.map(x => [
      ymdhms(x.reg_dt),
      TYP[x.actor_type_cd],
      x.actor_id,
      ACT[x.action_cd] || x.action_cd,
      x.target,
      x.actor_company_nm,
      x.actor_nm,
      x.detail,
      x.ip_addr,
      x.result_cd === 'FAIL' ? '실패' : '성공'
    ])
  );
}
onMounted(async () => {
  list.value = await api.listAudit();
});
</script>
