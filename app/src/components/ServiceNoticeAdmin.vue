<!-- SCR-A-07-1 서비스 중지 안내 설정 (FR-80, 2026-12-21): 공지 관리의 두 번째 탭. 왼쪽 입력, 오른쪽 미리보기. 저장은 본부장/팀장만 -->
<template>
  <div class="svc-adm" v-if="f">
    <div class="panel svc-form">
      <div class="svc-now">
        지금 상태
        <span
          class="tag"
          id="svc-state"
          :class="{ ACTIVE: 'no', NOTICE: 'warn', WAIT: 'blue', OFF: '', ENDED: '' }[cur.state]"
          >{{ ST[cur.state] }}</span><span class="muted" v-if="cur.state === 'ACTIVE'"
          >구매자·공개 화면에 안내 화면이 보이는 중입니다.</span
        ><span class="muted" v-else-if="cur.state === 'NOTICE'">사이트 위쪽에 예고 띠가 보이는 중입니다.</span>
      </div>
      <div class="form" style="grid-template-columns: 110px 1fr">
        <label>사용</label>
        <div class="inline" role="radiogroup">
          <label class="check"><input type="radio" name="svc-use" value="N" v-model="f.use_yn" /> 사용 안 함</label
          ><label class="check"
            ><input type="radio" name="svc-use" value="Y" v-model="f.use_yn" id="svc-on" /> 사용 (정한 시간에 자동으로
            켜지고 꺼짐)</label
          >
        </div>
        <label class="req">구분</label>
        <div class="inline">
          <select class="field" id="svc-kind" v-model="f.kind_cd" style="max-width: 160px">
            <option v-for="(v, k) in KINDS" :key="k" :value="k">{{ v }}</option></select
          ><button class="btn sm ghost" type="button" id="svc-preset" @click="preset">이 구분의 기본 문구 넣기</button>
        </div>
        <label class="req">중지 시간</label>
        <div>
          <div class="inline">
            <input class="field" type="datetime-local" id="svc-s" v-model="f.start_dt" /><span>~</span
            ><input class="field" type="datetime-local" id="svc-e" v-model="f.end_dt" />
          </div>
          <p class="hint">
            끝 시각을 비우면 '작업이 끝나는 대로'로 보이고, [사용 안 함]으로 바꿀 때까지 계속 중지됩니다.
          </p>
        </div>
        <label>예고 띠</label>
        <div class="inline">
          <span>시작</span
          ><input
            class="field"
            type="number"
            min="0"
            max="30"
            id="svc-pre"
            v-model.number="f.pre_days"
            style="max-width: 80px"
          /><span>일 전부터 사이트 위쪽에 알림 (0 = 띄우지 않음)</span>
        </div>
        <label class="req">제목</label><input id="svc-title" v-model="f.title" maxlength="100" />
        <label class="req">안내 문구</label><textarea id="svc-body" v-model="f.body" rows="6"></textarea>
        <label>문의 안내</label
        ><input
          id="svc-contact"
          v-model="f.contact"
          maxlength="200"
          placeholder="비우면 판매자 정보의 전화번호·이메일을 보여 줍니다"
        />
      </div>
      <p class="muted svc-help">
        중지 중에도 관리자 화면은 그대로 쓸 수 있습니다. 구매자·비회원이 어느 주소로 들어와도 안내 화면이 보이고, 끝
        시각이 지나면 저절로 원래 화면으로 돌아갑니다.
      </p>
      <div class="sec-foot">
        <span v-if="!lead" class="muted">본부장/팀장만 저장할 수 있습니다.</span
        ><a class="btn ghost" :href="base + 'maintenance?preview=1'" target="_blank" rel="noopener" id="svc-open"
          >저장된 안내 화면 열기</a
        ><button class="btn primary" id="svc-save" type="button" :disabled="!lead || busy" @click="save">저장</button>
      </div>
    </div>
    <div class="svc-pv">
      <p class="svc-pv-h">미리보기 <span class="muted">구매자에게 보이는 모양</span></p>
      <div class="svc-pv-box"><ServiceNoticeCard :n="f" :seller="seller" /></div>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue';
import ServiceNoticeCard from '@/components/ServiceNoticeCard.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { dropServiceNotice } from '@/composables/serviceNotice';
import { KINDS, PRESETS } from '@/domain/serviceNotice';
const emit = defineEmits(['state']);
const base = import.meta.env.BASE_URL,
  ST = { OFF: '사용 안 함', WAIT: '예약됨(시작 전)', NOTICE: '예고 중', ACTIVE: '중지 중', ENDED: '끝남' };
const { lead } = useAdmin();
const f = ref(null),
  saved = ref({ state: 'OFF' }),
  seller = ref(null),
  busy = ref(false);
const cur = computed(() => saved.value);
const loc = v => (v ? String(v).replace(' ', 'T').slice(0, 16) : '');
function fill(d) {
  saved.value = d;
  emit('state', d.state);
  f.value = {
    use_yn: d.use_yn || 'N',
    kind_cd: d.kind_cd || 'REGULAR',
    title: d.title || '',
    body: d.body || '',
    contact: d.contact || '',
    start_dt: loc(d.start_dt),
    end_dt: loc(d.end_dt),
    pre_days: d.pre_days ?? 3
  };
}
function preset() {
  const p = PRESETS[f.value.kind_cd];
  if (!p) return;
  if (
    (f.value.title || f.value.body) &&
    (f.value.title !== p.title || f.value.body !== p.body) &&
    !confirm('지금 입력된 제목과 안내 문구를 기본 문구로 바꿀까요?')
  )
    return;
  f.value.title = p.title;
  f.value.body = p.body;
}
async function save() {
  if (
    f.value.use_yn === 'Y' &&
    f.value.start_dt &&
    f.value.start_dt <= new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) &&
    !confirm('시작 시각이 지났습니다. 저장하면 바로 안내 화면으로 바뀝니다. 계속할까요?')
  )
    return;
  busy.value = true;
  try {
    const d = await run(() => api.saveServiceNotice({ ...f.value }), '저장했습니다.');
    if (d) {
      fill(d);
      dropServiceNotice();
    }
  } finally {
    busy.value = false;
  }
}
onMounted(async () => {
  fill(await api.getServiceNotice());
  try {
    seller.value = await api.getSeller();
  } catch (e) {
    /* */
  }
});
</script>
<style scoped>
.svc-adm {
  display: grid;
  grid-template-columns: minmax(520px, 1fr) minmax(380px, 460px);
  gap: 18px;
  align-items: start;
}
.svc-now {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
  font-weight: 600;
}
.svc-now .muted {
  font-weight: 400;
  font-size: 13px;
}
.hint {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--muted);
}
.svc-help {
  font-size: 12.5px;
  margin: 14px 0 0;
}
.svc-pv {
  position: sticky;
  top: 12px;
}
.svc-pv-h {
  margin: 0 0 8px;
  font-weight: 700;
}
.svc-pv-h .muted {
  font-weight: 400;
  font-size: 12.5px;
  margin-left: 6px;
}
.svc-pv-box {
  background: linear-gradient(180deg, #eef3fb 0%, #f8fafc 70%);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 22px 14px;
}
.svc-pv-box :deep(.svc-card) {
  padding: 28px 22px 22px;
  box-shadow: none;
}
.svc-pv-box :deep(.svc-title) {
  font-size: 20px;
}
@media screen and (max-width: 1200px) {
  .svc-adm {
    grid-template-columns: 1fr;
  }
  .svc-pv {
    position: static;
  }
}
</style>
