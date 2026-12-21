<template>
  <h1>감사로그</h1><p class="muted" style="margin:-8px 0 14px;font-size:14px">관리자와 회원의 로그인, 메뉴 접근, 주요 행위(등록·수정·삭제·다운로드·업로드·담당자 변경 등), 메일 발송 내역을 기록합니다. 기록은 수정·삭제할 수 없습니다.</p>
  <!-- 2026-12-21 AG Grid 무료판 시범 화면 (components/AgList.vue). 테스트 버전에서는 기존 목록(MockGrid)과 바꿔 보며 비교 (운영은 AG Grid만) -->
  <TestNote id="grid-cmp">AG Grid 시범 비교 — 같은 기록을 두 방식으로 볼 수 있습니다:
    <span class="seg"><button type="button" class="btn sm" :class="mode === 'ag' ? 'primary' : 'ghost'" data-mode="ag" @click="setMode('ag')">AG Grid (새 방식)</button> <button type="button" class="btn sm" :class="mode === 'old' ? 'primary' : 'ghost'" data-mode="old" @click="setMode('old')">기존 방식</button></span>
    <span v-if="mode === 'ag'"> 머리글 ☰ = 칸 필터, 칸 경계 끌기 = 너비, 머리글 끌기 = 순서, Shift+머리글 = 여러 칸 정렬</span></TestNote>
  <div id="g" :data-grid="mode"><AgList v-if="mode === 'ag'" ref="grid" :cols="cols" :rows="list" :filter="flt" row-key="log_id" date-key="reg_dt">
    <template #tools><select class="field" id="f-a" v-model="a"><option value="">구분 전체</option><option v-for="(v, c) in ACT" :key="c" :value="c">{{ v }}</option></select><select class="field" id="f-t" v-model="t"><option value="">사용자 전체</option><option value="ADMIN">관리자</option><option value="MEMBER">회원</option><option value="GUEST">비회원</option></select><select class="field" id="f-r" v-model="r"><option value="">결과 전체</option><option value="OK">성공</option><option value="FAIL">실패</option></select><button class="btn sm ghost" @click="xls">엑셀 다운로드</button></template></AgList>
    <MockGrid v-else ref="grid" :cols="oldCols" :rows="list" pager :filter="flt" row-key="log_id" date-key="reg_dt">
    <template #tools><select class="field" id="f-a" v-model="a"><option value="">구분 전체</option><option v-for="(v, c) in ACT" :key="c" :value="c">{{ v }}</option></select><select class="field" id="f-t" v-model="t"><option value="">사용자 전체</option><option value="ADMIN">관리자</option><option value="MEMBER">회원</option><option value="GUEST">비회원</option></select><select class="field" id="f-r" v-model="r"><option value="">결과 전체</option><option value="OK">성공</option><option value="FAIL">실패</option></select><button class="btn sm ghost" @click="xls">엑셀 다운로드</button></template>
    <template #c0="{ row }">{{ ymdhms(row.reg_dt) }}</template><template #c1="{ row }">{{ TYP[row.actor_type_cd] }}</template><template #c3="{ row }"><span class="tag">{{ ACT[row.action_cd] || row.action_cd }}</span></template>
    <template #c6="{ row }"><span class="tag" :class="row.result_cd === 'FAIL' ? 'no' : 'ok'">{{ row.result_cd === 'FAIL' ? '실패' : '성공' }}</span></template></MockGrid></div>
</template>
<script setup>
import { ref, onMounted } from 'vue'; import AgList from '@/components/AgList.vue'; import MockGrid from '@/components/MockGrid.vue'; import TestNote from '@/components/TestNote.vue'; import { IS_TEST } from '@/config'; import { api } from '@/api'; import { downloadXlsx } from '@/composables/xlsx';
const ACT = { LOGIN: '로그인', LOGIN_FAIL: '로그인 실패', MENU: '메뉴 접근', CREATE: '등록', UPDATE: '수정', DELETE: '삭제', DOWNLOAD: '다운로드', UPLOAD: '업로드', MAIL: '메일 발송' }; const TYP = { ADMIN: '관리자', MEMBER: '회원', GUEST: '비회원' };
const ymdhms = d => String(d || '').replace('T', ' ');
const tag = (txt, cls) => { const s = document.createElement('span'); s.className = 'tag' + (cls ? ' ' + cls : ''); s.textContent = txt; return s; }; // 글자는 textContent 로 (HTML 해석 안 함)
// 칸 정의(AG Grid columnDefs): valueGetter = 화면에 보이는 글자 → 정렬·칸 필터·찾기·엑셀이 같은 글자를 씀
const cols = [
  { colId: 'reg_dt', field: 'reg_dt', headerName: '일시', valueGetter: p => ymdhms(p.data.reg_dt), width: 175, sort: 'desc' },
  { colId: 'actor_type', headerName: '사용자 구분', valueGetter: p => TYP[p.data.actor_type_cd] || '', width: 140 },
  { colId: 'actor', headerName: '사용자', valueGetter: p => p.data.actor_id ?? '', width: 120 },
  { colId: 'action', headerName: '구분', valueGetter: p => ACT[p.data.action_cd] || p.data.action_cd, cellRenderer: p => tag(p.value), width: 125 },
  { colId: 'target', headerName: '대상·내용', valueGetter: p => p.data.target || '', flex: 1, minWidth: 260, wrapText: true, autoHeight: true },
  { colId: 'ip', headerName: 'IP', valueGetter: p => p.data.ip_addr || '', width: 130 },
  { colId: 'result', headerName: '결과', valueGetter: p => (p.data.result_cd === 'FAIL' ? '실패' : '성공'), cellRenderer: p => tag(p.value, p.value === '실패' ? 'no' : 'ok'), width: 110 }
];
// 기존 방식(MockGrid) 칸 — 비교용 (AG Grid 로 정하면 지움)
const oldCols = [{ key: 'reg_dt', label: '일시' }, { key: 'actor_type_cd', label: '사용자 구분' }, { key: 'actor_id', label: '사용자' }, { key: 'action_cd', label: '구분' }, { key: 'target', label: '대상·내용', cls: 'wrap' }, { key: 'ip_addr', label: 'IP' }, { key: 'result_cd', label: '결과' }];
const MK = 'loa.auditGrid'; const mode = ref(IS_TEST && localStorage.getItem(MK) === 'old' ? 'old' : 'ag'); // 마지막으로 고른 방식 기억 (테스트 버전만)
function setMode(m) { mode.value = m; try { localStorage.setItem(MK, m); } catch (e) { /* 저장 못 해도 화면은 바뀜 */ } }
const list = ref([]), grid = ref(null), a = ref(''), t = ref(''), r = ref('');
const flt = x => (!a.value || x.action_cd === a.value) && (!t.value || x.actor_type_cd === t.value) && (!r.value || x.result_cd === r.value);
function xls() { downloadXlsx('감사로그.xlsx', ['일시', '사용자 구분', '사용자', '구분', '대상·내용', 'IP', '결과'], (mode.value === 'ag' ? grid.value.visibleRows() : grid.value.visible).map(x => [ymdhms(x.reg_dt), TYP[x.actor_type_cd], x.actor_id, ACT[x.action_cd] || x.action_cd, x.target, x.ip_addr, x.result_cd === 'FAIL' ? '실패' : '성공'])); }
onMounted(async () => { list.value = await api.listAudit(); });
</script>
