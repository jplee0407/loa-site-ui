<!-- SCR-A-07-1 서비스 중지 안내 설정 (FR-80, 2026-12-21): 공지사항의 두 번째 탭. 왼쪽 입력, 오른쪽 미리보기. 저장은 본부장/팀장만 -->
<template>
  <div v-if="f" class="svc-target" role="tablist" aria-label="안내할 사이트">
    <button
      v-for="t in TARGETS"
      :key="t.cd"
      type="button"
      role="tab"
      :id="'svc-t-' + t.cd"
      :aria-selected="target === t.cd"
      :class="[t.cd, { on: target === t.cd }]"
      @click="target = t.cd"
    >
      <svg
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path v-for="line in t.icon" :key="line" :d="line" />
      </svg>
      <span class="svc-t-nm"
        ><b>{{ t.nm }}</b
        ><small>{{ t.who }}</small></span
      >
      <span class="tag" :class="TAG[stateOf(t.cd)]">{{ ST[stateOf(t.cd)] }}</span>
    </button>
  </div>
  <div class="svc-adm" :class="target" v-if="f">
    <div class="panel svc-form">
      <h2 class="svc-h">{{ isAdmin ? '관리자 사이트' : '구매자 사이트' }} 중지 안내</h2>
      <div class="svc-now">
        지금 상태
        <span class="tag" id="svc-state" :class="TAG[cur.state]">{{ ST[cur.state] }}</span><span
          class="muted"
          v-if="cur.state === 'ACTIVE'"
          >{{
            isAdmin ? '실무 담당자에게 안내 화면이 보이는 중입니다.' : '구매자·공개 화면에 안내 화면이 보이는 중입니다.'
          }}</span
        ><span class="muted" v-else-if="cur.state === 'NOTICE'"
          >{{ isAdmin ? '관리자 사이트' : '사이트' }} 위쪽에 예고 띠가 보이는 중입니다.</span
        >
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
            <DateTimePick id="svc-s" v-model="f.start_dt" label="중지 시작 시각" /><span>~</span
            ><DateTimePick
              id="svc-e"
              v-model="f.end_dt"
              label="중지 끝 시각"
              placeholder="작업이 끝나는 대로"
              clearable
            /><button v-if="isAdmin" class="btn sm ghost" type="button" id="svc-same" @click="sameTime">
              구매자 사이트와 같은 시간으로
            </button>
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
          /><span>일 전부터 {{ isAdmin ? '관리자 사이트' : '사이트' }} 위쪽에 알림 (0 = 띄우지 않음)</span>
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
      <p v-if="isAdmin" class="muted svc-help">
        중지 중에는 실무 담당자가 로그인하거나 관리자 사이트를 쓸 수 없고 안내 화면이 보입니다.
        <b>본부장/팀장은 로그인해서 계속 쓸 수 있으며</b>, 이 화면에서 중지를 풉니다. 구매자 사이트는 따로 정합니다.
      </p>
      <p v-else class="muted svc-help">
        중지 중에도 관리자 사이트는 그대로 쓸 수 있습니다. 구매자·비회원이 어느 주소로 들어와도 안내 화면이 보이고, 끝
        시각이 지나면 저절로 원래 화면으로 돌아갑니다.
      </p>
      <div class="sec-foot">
        <span v-if="!lead" class="muted">본부장/팀장만 저장할 수 있습니다.</span
        ><a
          class="btn ghost"
          :href="base + (isAdmin ? 'admin/' : '') + 'maintenance?preview=1'"
          target="_blank"
          rel="noopener"
          id="svc-open"
          >저장된 안내 화면 열기</a
        ><button class="btn primary" id="svc-save" type="button" :disabled="!lead || busy" @click="save">저장</button>
      </div>
    </div>
    <div class="svc-pv">
      <p class="svc-pv-h">
        미리보기 <span class="muted">{{ isAdmin ? '실무 담당자' : '구매자' }}에게 보이는 모양</span>
      </p>
      <div class="svc-pv-box"><ServiceNoticeCard :n="f" :seller="seller" /></div>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import DateTimePick from '@/components/DateTimePick.vue';
import ServiceNoticeCard from '@/components/ServiceNoticeCard.vue';
import { api } from '@/api';
import { run } from '@/composables/ui';
import { useAdmin } from '@/composables/admin';
import { dropServiceNotice, loadAdminNotice } from '@/composables/serviceNotice';
import { ADMIN_PRESETS, KINDS, PRESETS, mainState, periodText } from '@/domain/serviceNotice';
const TARGETS = [
  {
    cd: 'buyer',
    nm: '구매자 사이트',
    who: '구매자·비회원에게 보이는 안내',
    icon: ['M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H6.2', 'M9.5 19.5h.01M17 19.5h.01']
  },
  {
    cd: 'admin',
    nm: '관리자 사이트',
    who: '실무 담당자에게 보이는 안내',
    icon: ['M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3Z', 'm9 12 2 2 4-4']
  }
];
const TAG = { ACTIVE: 'no', NOTICE: 'warn', WAIT: 'blue', OFF: '', ENDED: '' };
const target = ref('buyer'),
  saved = reactive({ buyer: null, admin: null }), // 저장된 값
  forms = reactive({ buyer: null, admin: null }); // 입력 중인 값. 탭을 옮겨도 남는다
const isAdmin = computed(() => target.value === 'admin'),
  siteNm = computed(() => (isAdmin.value ? '관리자 사이트' : '구매자 사이트')),
  f = computed(() => forms[target.value]),
  cur = computed(() => saved[target.value]);
const stateOf = cd => saved[cd].state;
const emit = defineEmits(['state']);
const base = import.meta.env.BASE_URL,
  ST = { OFF: '사용 안 함', WAIT: '예약됨(시작 전)', NOTICE: '예고 중', ACTIVE: '중지 중', ENDED: '끝남' };
const { lead } = useAdmin();
const seller = ref(null),
  busy = ref(false);
const loc = v => (v ? String(v).replace(' ', 'T').slice(0, 16) : '');
function fill(cd, d) {
  saved[cd] = d;
  forms[cd] = {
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
const tellState = () => emit('state', mainState([saved.buyer.state, saved.admin.state]));
function sameTime() {
  f.value.start_dt = forms.buyer.start_dt;
  f.value.end_dt = forms.buyer.end_dt;
}
function preset() {
  const p = (isAdmin.value ? ADMIN_PRESETS : PRESETS)[f.value.kind_cd];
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
/** 어느 사이트를 언제 멈추는지 한 번 더 확인한다. 엉뚱한 사이트를 멈추면 업무가 끊긴다 */
function confirmStop() {
  if (f.value.use_yn !== 'Y' || !f.value.start_dt) return true;
  const korea = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16),
    isOver = f.value.end_dt && f.value.end_dt <= korea,
    startsNow = f.value.start_dt <= korea && !isOver;
  return confirm(
    siteNm.value +
      '를 중지합니다.\n' +
      periodText(f.value) +
      (startsNow ? '\n\n시작 시각이 지나 저장하면 바로 중지됩니다.' : '') +
      '\n\n저장할까요?'
  );
}
async function save() {
  if (!confirmStop()) return;
  const cd = target.value;
  busy.value = true;
  try {
    const d = await run(() => api.saveServiceNotice({ ...f.value, site_cd: cd.toUpperCase() }), '저장했습니다.');
    if (!d) return;
    fill(cd, d);
    tellState();
    dropServiceNotice();
    loadAdminNotice(true); // 위쪽 띠를 바로 바꾼다
  } finally {
    busy.value = false;
  }
}
onMounted(async () => {
  const [buyer, admin] = await Promise.all([api.getServiceNotice(), api.getAdminServiceNotice()]);
  fill('admin', admin);
  fill('buyer', buyer);
  tellState();
  seller.value = await api.getSeller().catch(() => null);
});
</script>
<style scoped>
.svc-adm {
  display: grid;
  grid-template-columns: minmax(520px, 1fr) minmax(380px, 460px);
  gap: 18px;
  align-items: start;
  padding-top: 16px;
}
/* 두 사이트를 색으로 나눔: 구매자 파랑, 관리자 남색. 고른 탭은 색을 채우고 아래 상자와 이어 보이게 */
.svc-target {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.svc-target button {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 20px;
  border: 1px solid var(--line);
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
  background: #e2e8f0;
  color: #64748b;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.svc-target button:not(.on):hover {
  background: #fff;
}
.svc-target .on.buyer {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}
.svc-target .on.admin {
  border-color: #0f172a;
  background: #0f172a;
  color: #fff;
}
.svc-t-nm b {
  display: block;
  font-size: 17px;
}
.svc-t-nm small {
  font-size: 12.5px;
}
.svc-target .tag {
  margin-left: auto;
}
.svc-h {
  margin: 0 0 14px;
  font-size: 17px;
}
.svc-adm.buyer {
  border-top: 4px solid #2563eb;
}
.svc-adm.admin {
  border-top: 4px solid #0f172a;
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
