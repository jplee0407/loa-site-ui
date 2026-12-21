<template>
  <section class="page">
    <div class="wrap" style="max-width: 760px">
      <h1>데이터 연결 (테스트용)</h1>
      <p class="muted">
        테스트 데이터는 공개 저장소 <a :href="repoUrl" target="_blank" rel="noopener">{{ R.owner }}/{{ R.repo }}</a
        >의 파일(테이블마다 1개)에 저장됩니다. 저장하려면 테스트용 토큰을 넣으세요. 토큰은 이 브라우저에만 보관됩니다.
      </p>
      <div class="panel">
        <div class="form" style="grid-template-columns: 120px 1fr">
          <label>데이터 모드</label>
          <div class="modes">
            <label v-for="m in modes" :key="m[0]"><input type="radio" v-model="mode" :value="m[0]" /> {{ m[1] }}</label>
          </div>
          <label>테스트용 토큰</label>
          <div>
            <input
              class="field"
              type="password"
              v-model="token"
              placeholder="github_pat_..."
              autocomplete="off"
            /><small class="muted">저장소 하나(파일 읽기·쓰기)만 허용한 토큰. 비우면 읽기 전용</small>
          </div>
        </div>
        <div class="actions">
          <span class="muted small">{{ status }}</span><button class="btn ghost" @click="check">연결 확인</button
          ><button class="btn primary" @click="save">적용</button>
        </div>
      </div>
      <div class="panel" style="margin-top: 14px" v-if="mode === 'local'">
        <h2>로컬 데이터</h2>
        <p class="muted small">
          로컬 모드는 이 브라우저에만 저장합니다(개발·자동 테스트용). 처음 상태로 되돌릴 수 있습니다.
        </p>
        <button class="btn ghost" @click="reset">로컬 데이터 초기화</button>
      </div>
    </div>
  </section>
</template>
<script setup>
import { ref } from 'vue';
import { DATA_REPO as R, getToken, setToken, dataMode, setDataMode } from '@/config';
import { api, resetLocal } from '@/api';
import { toast } from '@/composables/ui';
const repoUrl = `https://github.com/${R.owner}/${R.repo}`;
const modes = [
  ['auto', '저장소 (토큰 있으면 읽기·쓰기, 없으면 읽기 전용)'],
  ['local', '이 브라우저 (로컬)']
];
const mode = ref(dataMode() === 'local' ? 'local' : 'auto');
const token = ref(getToken());
const status = ref('');
function apply() {
  setToken(token.value);
  setDataMode(mode.value === 'local' ? 'local' : null);
}
async function check() {
  apply();
  status.value = '확인 중…';
  try {
    const s = await api.getSeller();
    status.value =
      '연결됨: ' +
      s.corp_nm +
      ' (' +
      (dataMode() === 'github' ? '읽기·쓰기' : dataMode() === 'local' ? '로컬' : '읽기 전용') +
      ')';
  } catch (e) {
    status.value = '실패: ' + e.message;
  }
}
function save() {
  apply();
  toast('적용했습니다.');
  setTimeout(() => location.reload(), 500);
}
function reset() {
  resetLocal();
  toast('로컬 데이터를 처음 상태로 되돌렸습니다.');
}
</script>
<style scoped>
.modes {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
}
</style>
