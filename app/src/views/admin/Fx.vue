<!-- SCR-A-14 환율 관리 (FR-17, FR-75): 현재 환율·직접 입력(관리자 누구나)·입력/갱신 이력(누가·언제) -->
<template>
  <h1>환율 관리</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    견적서에는 <b>적용 환율</b>을 씁니다. 이미 발급한 견적서는 바뀌지 않습니다.
  </p>
  <TestNote v-if="!usesServer()">테스트 버전에는 API 자동 갱신이 없어 관리자가 입력한 환율만 씁니다.</TestNote>
  <div class="two" id="fx-top">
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
                <td class="right muted" id="fx-usd">{{ won(cur.usd_rate) }}</td>
                <td class="right" id="fx-usd-tts">{{ won(cur.usd_tts) }}</td>
                <td class="right muted" id="fx-usd-ttb">{{ won(cur.usd_ttb) }}</td>
                <td class="right" id="fx-usd-ap">
                  <b>{{ num(cur.usd_applied) }}원</b>
                </td>
              </tr>
              <tr>
                <td>EUR</td>
                <td class="right muted" id="fx-eur">{{ won(cur.eur_rate) }}</td>
                <td class="right" id="fx-eur-tts">{{ won(cur.eur_tts) }}</td>
                <td class="right muted" id="fx-eur-ttb">{{ won(cur.eur_ttb) }}</td>
                <td class="right" id="fx-eur-ap">
                  <b>{{ num(cur.eur_applied) }}원</b>
                </td>
              </tr>
            </tbody>
          </table>
          <small class="muted"
            >적용 환율 = 살 때(1원 단위로 올림) + {{ num(cur.margin) }}원 · 매매기준율·팔 때는 참고용</small
          >
          <small v-if="!cur.usd_tts" class="muted" id="fx-old" style="display: block"
            >예전에 매매기준율로 입력한 환율이라, 새 환율이 들어올 때까지 매매기준율로 계산합니다.</small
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
          <span v-if="stopped && cur.lag" class="tag wait" id="fx-state">중단 중</span
          ><span v-else-if="cur.stale" class="tag no" id="fx-state">갱신 안 됨</span
          ><span v-else class="tag ok" id="fx-state">정상</span>
          <small class="muted" id="fx-state-note">{{ stateNote }}</small>
        </dd>
      </dl>
      <dl class="kv" style="margin-top: 0">
        <dt>업데이트</dt>
        <dd>
          <b id="fx-when">수출입은행 환율정보 업데이트 시간: 영업일 오전 11시 전후</b>
          <small v-if="usesServer()" class="muted" style="display: block; margin-top: 4px"
            >자동 갱신: 영업일 {{ firstTime }} (실패하면 {{ retryTimes.join(' · ') }}에 다시 시도)</small
          >
        </dd>
        <template v-if="usesServer()">
          <dt>은행 연동</dt>
          <dd id="fx-feed">
            <template v-if="stopped"
              ><span class="tag wait">중단됨</span>
              <button type="button" class="btn sm primary" id="fx-feed-on" :disabled="busy" @click="switchFeed(true)">
                다시 시작
              </button>
              <small class="muted"
                >{{ cur.feed.reg_admin_nm }} · {{ ymdhm(cur.feed.reg_dt) }}에 중단. 다시 시작할 때까지 지금 환율을 계속
                씁니다.</small
              ></template
            >
            <template v-else
              ><span class="tag ok">켜짐</span>
              <button type="button" class="btn sm" id="fx-feed-off" :disabled="busy || !cur" @click="asking = true">
                가져오기 중단
              </button>
              <small class="muted">직접 입력한 환율을 계속 쓰려면 중단하세요.</small></template
            >
          </dd>
          <dt>가져오기</dt>
          <dd>
            <button type="button" class="btn primary" id="fx-fetch" :disabled="busy || stopped" @click="fetchNow">
              {{ fetching ? '가져오는 중…' : '지금 환율 가져오기' }}
            </button>
            <small v-if="stopped" class="muted" style="margin-left: 8px">중단 중에는 가져올 수 없습니다.</small>
            <p v-if="fetched.text" id="fx-fetch-msg" class="fx-msg" :class="fetched.kind" role="status">
              {{ fetched.text }}
            </p>
          </dd>
        </template>
      </dl>
    </div>
    <form class="panel" id="fx-form" @submit.prevent="save">
      <h2>환율 직접입력(살 때)</h2>
      <p class="muted" style="font-size: 13px; margin: 0 0 8px">
        은행 고시표의 <b>송금 보낼 때</b>(전신환매도율) 값을 넣어 주세요.
      </p>
      <div class="form" style="grid-template-columns: 72px minmax(0, 1fr)">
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
          <span class="hint" style="display: block; margin-top: 4px">견적서 비고에 표시</span>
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
        ><small class="muted" style="margin-left: 8px">저장하면 바로 적용됩니다.</small>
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
      달러와 유로에 똑같이 더합니다. 다음 견적서부터 적용됩니다.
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
      은행에서 받은 환율에 붙어 견적서 비고에 표시됩니다. 다음에 받는 환율부터 적용됩니다.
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
    <h2>환율 입력·갱신 이력(살 때)</h2>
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
          histRate(row, 'usd')
        }}</template
        ><template #c3="{ row }">{{ histRate(row, 'eur') }}</template>
        <template #c6="{ row }">{{ row.reg_admin_nm || (row.src_cd === 'API' ? '(자동)' : '-') }}</template></AgList
      >
    </div>
  </div>
  <Modal v-if="asking" title="은행 환율 가져오기를 중단할까요?" @close="asking = false">
    <p>다시 시작할 때까지 자동 갱신과 [지금 환율 가져오기]가 모두 멈추고, 지금 환율을 계속 씁니다.</p>
    <p v-if="!cur.none">
      <b>USD {{ num(cur.usd_applied) }}원 · EUR {{ num(cur.eur_applied) }}원</b> (적용 환율)
    </p>
    <template #foot
      ><button type="button" class="btn" @click="asking = false">취소</button
      ><button type="button" class="btn primary" id="fx-feed-ok" :disabled="busy" @click="switchFeed(false)">
        중단
      </button></template
    >
  </Modal>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import TestNote from '@/components/TestNote.vue';
import { api } from '@/api';
import { usesServer } from '@/config';
import { run, errMsg } from '@/composables/ui';
import { num, ymdhm } from '@/domain/format';
import { FX_FETCH_TIMES, quoteRate } from '@/domain/fx';
const cols = [
  { key: 'reg_dt', label: '입력 일시' },
  { key: 'notice_dt', label: '고시일' },
  { key: 'usd_tts', label: 'USD(원)', cls: 'right', v: r => quoteRate(r, 'usd') },
  { key: 'eur_tts', label: 'EUR(원)', cls: 'right', v: r => quoteRate(r, 'eur') },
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
// 직접 입력한 환율에는 매매기준율과 팔 때가 없음
const won = rate => (rate ? num(rate) + '원' : '-');
const histRate = (row, currency) => num(quoteRate(row, currency)) + (row[currency + '_tts'] ? '' : ' (매매기준율)');
const [firstTime, ...retryTimes] = FX_FETCH_TIMES;
// 은행 환율 가져오기 중단·다시 시작: 중단한 적이 없으면 feed가 없음
const stopped = computed(() => !!cur.value?.feed && !cur.value.feed.on),
  asking = ref(false);
async function switchFeed(on) {
  busy.value = true;
  try {
    await run(
      () => api.switchFxFeed({ on }),
      on ? '환율 가져오기를 다시 시작했습니다.' : '환율 가져오기를 중단했습니다.'
    );
    asking.value = false;
    fetched.text = '';
    window.dispatchEvent(new Event('fx-changed'));
    await load();
  } catch (e) {
    /* run이 알림 */
  } finally {
    busy.value = false;
  }
}
const stateNote = computed(() => {
  const c = cur.value;
  if (!c.lag) return '최신 환율입니다.';
  const day = c.expected_dt.slice(5);
  if (stopped.value) return `${day} 환율까지 나와 있습니다.`;
  if (c.stale) return `${day} 환율까지 나와 있습니다 (영업일 ${c.lag}일 늦음).`;
  const todo = usesServer() ? '[지금 환율 가져오기]를 눌러 주세요.' : '직접 입력해 주세요.';
  return `${day} 환율이 나와 있습니다. ${todo}`;
});
const FETCH_TEXT = {
  SAVED: day => `${day} 환율로 갱신했습니다.`,
  SAME: day => `이미 최신 환율입니다 (${day}).`,
  NOT_YET: day => `오늘 환율이 아직 나오지 않아 ${day} 환율을 그대로 씁니다.`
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
    usd: c.usd_tts || '',
    eur: c.eur_tts || '',
    src_nm: '', // 직접 입력할 때마다 은행명을 적게 함
    memo: ''
  });
}
async function save() {
  busy.value = true;
  try {
    await run(() => api.saveFxRate({ ...f }), '환율을 저장했습니다.');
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
    await run(() => api.saveFxMargin({ ...mg }), '더하는 금액을 저장했습니다.');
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
    await run(() => api.saveFxBank({ ...bk }), 'API 연동 은행명을 저장했습니다.');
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
/* 이름 칸을 줄이고 현재 환율 쪽을 넓혀 표가 답답하지 않게 (12-25) */
#fx-top {
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
}
#fx-cur .kv {
  grid-template-columns: 68px minmax(0, 1fr);
  gap: 14px 16px;
}
@media screen and (max-width: 860px) {
  #fx-top {
    grid-template-columns: 1fr;
  }
}
#fx-feed .btn {
  margin-left: 8px;
}
#fx-feed small {
  display: block;
  margin-top: 4px;
}
#fx-table th,
#fx-table td {
  padding: 10px 12px;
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
