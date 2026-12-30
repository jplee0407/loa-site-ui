<!-- 공지 팝업 (SCR-P-03, FR-08, CFG-10): 게시 기간·공개 대상에 맞는 팝업 공지를 최대 8개 바둑판식으로 -->
<template>
  <div id="notice-layer" class="notice-layer" :class="{ admin }" :hidden="!pops.length" :style="{ '--cols': cols }">
    <section v-for="n in pops" :key="n.notice_id" class="notice" role="dialog" :aria-labelledby="'np' + n.notice_id">
      <h2 :id="'np' + n.notice_id">
        <span v-if="n.kind_cd === 'PATCH'" class="patch-tag">패치 안내</span>{{ n.title }}
      </h2>
      <div class="body">
        <p>{{ n.content }}</p>
      </div>
      <ul v-if="files[n.notice_id]" class="att" aria-label="첨부파일">
        <li v-for="f in files[n.notice_id]" :key="f.file_id">
          <FileLink :file="f" :title="f.file_nm">📎 {{ f.file_nm }}</FileLink>
          <small>{{ Math.round(f.file_size / 1024) }}KB</small>
        </li>
      </ul>
      <div class="foot">
        <button type="button" @click="hideToday(n)">오늘 하루 보지 않기</button
        ><button type="button" @click="close(n)">닫기</button>
      </div>
    </section>
  </div>
</template>
<script setup>
import FileLink from '@/components/FileLink.vue';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { localYmd } from '@/domain/format';
import { api } from '@/api';
const props = defineProps({ admin: Boolean }); // 관리자 사이트의 팝업 (12-31)
const MAX = 8;
const pops = ref([]);
const files = ref({}); // 공지 번호 → 첨부파일 목록 (첨부가 있는 팝업만)
const today = localYmd(new Date());
const key = n => 'loa.notice.hide.' + n.notice_id;
// 이번 방문(브라우저 탭)에서 이미 본 팝업은 로그인하거나 메인으로 돌아와도 다시 띄우지 않음 (FR-08, 12-23)
const SEEN = 'loa.notice.seen';
const seen = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SEEN) || '[]');
  } catch (e) {
    return [];
  }
};
const cols = computed(() => {
  const n = pops.value.length;
  return n <= 4 ? Math.max(n, 1) : Math.ceil(n / 2);
});
onMounted(async () => {
  if (window.__PRERENDER__) return;
  try {
    const old = seen();
    pops.value = (await (props.admin ? api.listAdminPopups() : api.listPopups()))
      .filter(n => localStorage.getItem(key(n)) !== today && !old.includes(n.notice_id))
      .slice(0, MAX);
  } catch (e) {
    /* */
  }
  pops.value.filter(n => n.file_ids).forEach(loadFiles);
});
// 팝업을 먼저 띄우고 첨부는 뒤이어 채운다. 못 읽어도 팝업은 그대로 보임(상세 화면에서 받을 수 있음)
async function loadFiles(n) {
  try {
    const x = await (props.admin ? api.getNoticeAdmin : api.getNotice)({ notice_id: n.notice_id });
    if (x?.files.length) files.value = { ...files.value, [n.notice_id]: x.files };
  } catch (e) {
    /* */
  }
}
// 닫거나 다른 화면으로 옮기면 '본 것'. 새로고침만 하면 아직 닫지 않은 팝업은 그대로 보임
function markSeen(list) {
  try {
    sessionStorage.setItem(SEEN, JSON.stringify([...new Set([...seen(), ...list.map(n => n.notice_id)])]));
  } catch (e) {
    /* */
  }
}
onUnmounted(() => markSeen(pops.value));
function close(n) {
  markSeen([n]);
  pops.value = pops.value.filter(x => x !== n);
}
function hideToday(n) {
  try {
    localStorage.setItem(key(n), today);
  } catch (e) {}
  close(n);
}
</script>
