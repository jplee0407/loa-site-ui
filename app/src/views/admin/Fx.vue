<!-- SCR-A-14 환율 관리 (FR-17, FR-75): 현재 환율·직접 입력(관리자 누구나)·입력/갱신 이력(누가·언제) -->
<template>
  <h1>환율 관리</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    견적서·금액 표시에는 <b>적용 환율</b>(실제 환율의 1의 자리를 올린 뒤 더하는 금액을 더한 값)을 씁니다. 이미 발급한
    견적서는 발급 당시 환율을 유지합니다.
  </p>
  <TestNote v-if="!usesServer()">테스트 버전에는 API 자동 갱신이 없어 관리자가 입력한 환율만 씁니다.</TestNote>
  <div class="two">
    <div class="panel" id="fx-cur">
      <h2>현재 환율</h2>
      <p v-if="cur && cur.none" class="err">
        저장된 환율이 없습니다. 오른쪽에서 환율을 입력해 주세요. (외화 상품의 금액을 보여 줄 수 없습니다)
      </p>
      <dl v-else-if="cur" class="kv">
        <dt>고시일</dt>
        <dd>
          <b>{{ cur.notice_dt }}</b>
        </dd>
        <dt>환율</dt>
        <dd>
          <table class="grid mini" id="fx-table">
            <thead>
              <tr>
                <th>통화</th>
                <th class="right">매매기준율</th>
                <th class="right">살 때<small>(송금 보낼 때)</small></th>
                <th class="right">팔 때<small>(송금 받을 때)</small></th>
                <th class="right">적용 환율<small>(견적서)</small></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>USD</td>
                <td class="right" id="fx-usd">{{ num(cur.usd_rate) }}원</td>
                <td class="right muted" id="fx-usd-tts">{{ won(cur.usd_tts) }}</td>
                <td class="right muted" id="fx-usd-ttb">{{ won(cur.usd_ttb) }}</td>
                <td class="right" id="fx-usd-ap">
                  <b>{{ num(cur.usd_applied) }}원</b>
                </td>
              </tr>
              <tr>
                <td>EUR</td>
                <td class="right" id="fx-eur">{{ num(cur.eur_rate) }}원</td>
                <td class="right muted" id="fx-eur-tts">{{ won(cur.eur_tts) }}</td>
                <td class="right muted" id="fx-eur-ttb">{{ won(cur.eur_ttb) }}</td>
                <td class="right" id="fx-eur-ap">
                  <b>{{ num(cur.eur_applied) }}원</b>
                </td>
              </tr>
            </tbody>
          </table>
          <small class="muted"
            >적용 환율 = 매매기준율의 1의 자리 올림 + {{ num(cur.margin) }}원. 살 때·팔 때는 참고용입니다.</small
          >
        </dd>
        <dt>은행명</dt>
        <dd>
          <span id="fx-src">{{ cur.src_nm }}</span> · {{ cur.how_nm
          }}<template v-if="cur.reg_admin_nm"> · {{ cur.reg_admin_nm }}</template> ·
          {{ ymdhm(cur.reg_dt) }}
        </dd>
        <dt>상태</dt>
        <dd>
          <span v-if="cur.stale" class="tag no" id="fx-state">갱신 안 됨</span
          ><span v-else class="tag ok" id="fx-state">정상</span>
          <small class="muted" id="fx-state-note">{{ stateNote }}</small>
        </dd>
      </dl>
      <dl class="kv" style="margin-top: 0">
        <dt>업데이트</dt>
        <dd>
          <b id="fx-when">수출입은행 환율정보 업데이트 시간: 영업일 오전 11시 전후</b>
          <small v-if="usesServer()" class="muted" style="display: block; margin-top: 4px"
            >자동으로 받는 시각: 영업일 {{ FX_FETCH_TIMES.join(' · ') }}</small
          >
        </dd>
        <template v-if="usesServer()">
          <dt>가져오기</dt>
          <dd>
            <button type="button" class="btn primary" id="fx-fetch" :disabled="busy" @click="fetchNow">
              {{ fetching ? '가져오는 중…' : '지금 환율 가져오기' }}
            </button>
            <small class="muted" style="margin-left: 8px">바로 필요할 때만 누르세요.</small>
            <p v-if="fetched.text" id="fx-fetch-msg" class="fx-msg" :class="fetched.kind" role="status">
              {{ fetched.text }}
            </p>
          </dd>
        </template>
      </dl>
    </div>
    <form class="panel" id="fx-form" @submit.prevent="save">
      <h2>실제 환율 직접 입력</h2>
      <div class="form" style="grid-template-columns: 110px 1fr">
        <label class="req">고시일</label
        ><input id="fx-dt" class="field" type="date" v-model="f.notice_dt" :max="today" style="max-width: 180px" />
        <label class="req">USD</label>
        <div>
          <input id="fx-in-usd" class="field" type="number" step="0.01" v-model="f.usd" style="max-width: 180px" /> 원
        </div>
        <label class="req">EUR</label>
        <div>
          <input id="fx-in-eur" class="field" type="number" step="0.01" v-model="f.eur" style="max-width: 180px" /> 원
        </div>
        <label class="req">은행명</label>
        <div>
          <input
            id="fx-in-src"
            class="field"
            v-model="f.src_nm"
            maxlength="50"
            required
            placeholder="예) 하나은행"
            style="max-width: 260px"
          />
          <span class="hint">견적서 비고의 '적용 환율(은행명)'에 그대로 표시됩니다.</span>
        </div>
        <label>메모</label
        ><input
          id="fx-memo"
          class="field"
          v-model="f.memo"
          maxlength="200"
          placeholder="예) 은행 고시표를 보고 입력 (선택)"
        />
      </div>
      <div class="actions">
        <button class="btn primary" id="fx-save" :disabled="busy">저장</button
        ><small class="muted" style="margin-left: 8px"
          >저장하면 다음에 보는 금액·발급하는 견적서부터 바로 적용되고, 입력한 사람이 이력에 남습니다.</small
        >
      </div>
    </form>
  </div>
  <form class="panel" id="fx-margin" style="margin-top: 12px" @submit.prevent="saveMargin">
    <h2>더하는 금액</h2>
    <div class="fx-mrow">
      <label for="fx-mg" class="req">금액</label>
      <input id="fx-mg" class="field" type="number" min="0" max="500" step="1" v-model="mg.margin" /> 원
      <label for="fx-mg-memo">메모</label>
      <input id="fx-mg-memo" class="field memo" v-model="mg.memo" maxlength="200" placeholder="바꾸는 이유 (선택)" />
      <button class="btn primary" id="fx-mg-save" :disabled="busy">저장</button>
    </div>
    <p class="muted" style="font-size: 13px; margin: 8px 0">
      달러·유로에 같이 더합니다. 저장하면 다음에 보는 금액·발급하는 견적서부터 적용되고, 이미 발급한 견적서는 바뀌지
      않습니다.
    </p>
    <table class="grid mini" id="fx-mg-hist">
      <thead>
        <tr>
          <th>변경 일시</th>
          <th class="right">더하는 금액</th>
          <th>변경자</th>
          <th>메모</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in mgHist" :key="r.margin_id">
          <td>{{ ymdhm(r.reg_dt) }}</td>
          <td class="right">{{ num(r.margin_amt) }}원</td>
          <td>{{ r.reg_admin_nm || '-' }}</td>
          <td>{{ r.memo || '-' }}</td>
        </tr>
      </tbody>
    </table>
  </form>
  <form class="panel" id="fx-bank" style="margin-top: 12px" @submit.prevent="saveBank">
    <h2>API 연동 은행명</h2>
    <div class="fx-mrow">
      <label for="fx-bk" class="req">은행명</label>
      <input id="fx-bk" class="field bank" v-model="bk.bank_nm" maxlength="50" required />
      <label for="fx-bk-memo">메모</label>
      <input id="fx-bk-memo" class="field memo" v-model="bk.memo" maxlength="200" placeholder="바꾸는 이유 (선택)" />
      <button class="btn primary" id="fx-bk-save" :disabled="busy">저장</button>
    </div>
    <p class="muted" style="font-size: 13px; margin: 8px 0">
      API로 자동 갱신한 환율에 이 이름이 붙고 견적서 비고에 표시됩니다. 바꾸면 다음 자동 갱신부터 적용되며, 이미 저장된
      환율과 발급한 견적서의 은행명은 바뀌지 않습니다.
    </p>
    <table class="grid mini" id="fx-bk-hist">
      <thead>
        <tr>
          <th>변경 일시</th>
          <th>은행명</th>
          <th>변경자</th>
          <th>메모</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in bkHist" :key="r.bank_id">
          <td>{{ ymdhm(r.reg_dt) }}</td>
          <td>{{ r.bank_nm }}</td>
          <td>{{ r.reg_admin_nm || '-' }}</td>
          <td>{{ r.memo || '-' }}</td>
        </tr>
      </tbody>
    </table>
  </form>
  <div class="panel" style="margin-top: 12px">
    <h2>실제 환율 입력·갱신 이력</h2>
    <div id="fx-hist">
      <AgList
        :cols="cols"
        :rows="hist"
        pager
        row-key="fx_id"
        empty-text="이력이 없습니다."
        :date-key="[{ key: 'reg_dt' }, { key: 'notice_dt' }]"
      >
        <template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template><template #c2="{ row }">{{
          num(row.usd_rate)
        }}</template
        ><template #c3="{ row }">{{ num(row.eur_rate) }}</template>
        <template #c6="{ row }">{{ row.reg_admin_nm || (row.src_cd === 'API' ? '(자동)' : '-') }}</template></AgList
      >
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import TestNote from '@/components/TestNote.vue';
import { api } from '@/api';
import { usesServer } from '@/config';
import { run, errMsg } from '@/composables/ui';
import { num, ymdhm } from '@/domain/format';
import { FX_FETCH_TIMES } from '@/domain/fx';
const cols = [
  { key: 'reg_dt', label: '입력 일시' },
  { key: 'notice_dt', label: '고시일' },
  { key: 'usd_rate', label: 'USD(원)', cls: 'right' },
  { key: 'eur_rate', label: 'EUR(원)', cls: 'right' },
  { key: 'src_nm', label: '은행명' },
  { key: 'how_nm', srv: 'src_cd', label: '입력 방법' },
  { key: 'reg_admin_nm', label: '입력자' },
  { key: 'memo', label: '메모', cls: 'wrap' }
];
const cur = ref(null),
  hist = ref([]),
  busy = ref(false),
  today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const mg = reactive({ margin: '', memo: '' }),
  mgHist = ref([]);
const bk = reactive({ bank_nm: '', memo: '' }),
  bkHist = ref([]);
const f = reactive({ notice_dt: '', usd: '', eur: '', src_nm: '', memo: '' });
// 참고 환율: 직접 입력한 환율에는 없음
const won = rate => (rate ? num(rate) + '원' : '-');
const stateNote = computed(() => {
  const c = cur.value;
  if (!c.lag) return '최신 환율입니다.';
  const day = c.expected_dt.slice(5);
  if (c.stale) return `${day} 환율까지 나와 있습니다 (영업일 ${c.lag}일 늦음).`;
  const todo = usesServer() ? '[지금 환율 가져오기]를 눌러 주세요.' : '직접 입력해 주세요.';
  return `${day} 환율이 나와 있습니다. ${todo}`;
});
const FETCH_TEXT = {
  SAVED: day => `${day} 환율을 가져왔습니다. 다음에 보는 금액과 발급하는 견적서부터 적용됩니다.`,
  SAME: day => `이미 최신 환율입니다(고시일 ${day}). 바뀐 것이 없어 새로 저장하지 않았습니다.`,
  NOT_YET: day => `오늘 환율이 아직 나오지 않았습니다. 지금 저장된 ${day} 환율을 그대로 씁니다.`
};
const fetching = ref(false),
  fetched = reactive({ kind: '', text: '' });
async function fetchNow() {
  busy.value = fetching.value = true;
  fetched.text = '';
  try {
    const r = await api.fetchFxRate();
    if (r.status === 'SAVED') {
      window.dispatchEvent(new Event('fx-changed'));
      await load();
    }
    Object.assign(fetched, { kind: r.status, text: FETCH_TEXT[r.status](r.notice_dt) });
  } catch (e) {
    Object.assign(fetched, { kind: 'FAIL', text: errMsg(e) });
  } finally {
    busy.value = fetching.value = false;
  }
}
async function load() {
  cur.value = await api.getFxCurrent();
  hist.value = await api.getFxHist();
  mgHist.value = await api.getFxMarginHist();
  bkHist.value = await api.getFxBankHist();
  Object.assign(bk, { bank_nm: cur.value.api_bank, memo: '' });
  Object.assign(mg, { margin: cur.value.margin, memo: '' });
  const c = cur.value;
  Object.assign(f, {
    notice_dt: c.expected_dt,
    usd: c.none ? '' : c.usd_rate,
    eur: c.none ? '' : c.eur_rate,
    src_nm: '', // 직접 입력할 때마다 은행명을 적게 함
    memo: ''
  });
}
async function save() {
  busy.value = true;
  try {
    await run(() => api.saveFxRate({ ...f }), '환율을 저장했습니다. 다음에 보는 금액·발급하는 견적서부터 적용됩니다.');
    window.dispatchEvent(new Event('fx-changed'));
    await load();
  } catch (e) {
    /* run이 알림 */
  } finally {
    busy.value = false;
  }
}
async function saveMargin() {
  busy.value = true;
  try {
    await run(() => api.saveFxMargin({ ...mg }), '더하는 금액을 저장했습니다. 다음에 발급하는 견적서부터 적용됩니다.');
    window.dispatchEvent(new Event('fx-changed'));
    await load();
  } catch (e) {
    /* run이 알림 */
  } finally {
    busy.value = false;
  }
}
async function saveBank() {
  busy.value = true;
  try {
    await run(() => api.saveFxBank({ ...bk }), 'API 연동 은행명을 저장했습니다. 다음 자동 갱신부터 적용됩니다.');
    await load();
  } catch (e) {
    /* run이 알림 */
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<style scoped>
#fx-table th,
#fx-table td {
  padding: 8px 6px;
  white-space: nowrap;
}
#fx-table th small {
  display: block;
  font-weight: 500;
}
.fx-msg {
  margin: 8px 0 0;
  font-size: 14px;
  color: #475569;
}
.fx-msg.SAVED {
  color: #166534;
}
.fx-msg.NOT_YET {
  color: #92400e;
}
.fx-msg.FAIL {
  color: #b91c1c;
}
.fx-mrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.fx-mrow #fx-mg {
  width: 110px;
}
.fx-mrow .bank {
  width: 220px;
}
.fx-mrow .memo {
  flex: 1 1 220px;
}
</style>
