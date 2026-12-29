<!-- 견적서를 발급한 뒤 (FR-91): 1. 회사 정보 → 2. 견적서 → 3. 구매신청서. 목록의 [신청서 만들기]·[고치기]로도 연다 -->
<template>
  <div v-if="info" id="mq-done">
    <section class="panel">
      <h2>
        1. 회사 정보 <small class="muted">여기서 고치면 신청서에만 들어갑니다. 발급한 견적서는 바뀌지 않습니다</small>
      </h2>
      <ManualCompany v-model="company" locked :disabled="!editing" :tried="tried"
        ><label>기업 구분</label
        ><span
          >{{ manualSizeNm(info.quote.company_size_cd) }}
          <small class="muted">금액이 달라지므로 고칠 수 없습니다</small></span
        ></ManualCompany
      >
      <p v-if="editing" class="muted mq-small">
        신청서에는 업체명·대표이사·주소가 들어갑니다. 다른 칸은 견적서에만 있습니다.
      </p>
    </section>
    <section class="panel">
      <h2>
        2. 견적서
        <small class="muted"
          >{{ quoteNo }} · {{ ymdhm(info.quote.issue_dt) }} 발급 · {{ info.quote.company_nm }} ·
          {{ info.quote.valid_until }}까지 유효</small
        >
      </h2>
      <ManualItems id="mq-quoted" :items="items" />
      <div class="btns end mq-gap">
        <button class="btn" type="button" id="mq-view" @click="shown = true">견적서 보기</button
        ><button class="btn primary" type="button" id="mq-quote-pdf" :disabled="!!busy" @click="downloadQuote">
          {{
            busy === 'quote'
              ? progress
              : '견적서 다운로드 (' + (parts.length > 1 ? parts.length + '부, ZIP' : partName) + ')'
          }}
        </button>
      </div>
    </section>
    <section class="panel">
      <h2>
        3. 구매신청서 <small class="muted">고객이 구매하기로 하면 이어서 만듭니다. 나중에 목록에서 열어도 됩니다</small>
      </h2>
      <p v-if="info.expired" class="note warn" id="mq-expired">
        견적유효기간({{ info.quote.valid_until }}까지)이 지나 신청서를 새로 만들거나 고칠 수 없습니다. 견적서를 새로
        발급해 주세요.
      </p>
      <div class="mq-fields">
        <label class="req" for="mq-party">구매자 구분</label
        ><select id="mq-party" v-model="application.party" class="field" :disabled="!editing">
          <option value="NONPARTY">규약(협약)당사자가 아닌 공동제출의무자</option>
          <option v-if="hasChange" value="PARTY">규약(협약)당사자</option>
        </select>
        <label class="req" for="mq-date">계약일</label
        ><input
          id="mq-date"
          v-model="application.date"
          class="field"
          type="date"
          :class="{ invalid: tried && !application.date }"
          :disabled="!editing"
        />
        <label for="mq-no">선임번호</label
        ><input
          id="mq-no"
          v-model="application.no"
          class="field"
          maxlength="200"
          placeholder="해당하는 경우만"
          :disabled="!editing"
        />
      </div>
      <p class="muted mq-small">
        물질·조건·금액은 2번 견적서, 회사 정보는 1번의 내용이 그대로 들어갑니다.<template v-if="hasChange">
          구매자 구분은 변경등록 신청서에만 들어갑니다.</template
        >
      </p>
      <p v-if="error" class="note err" id="mq-error" role="alert">{{ error }}</p>
      <div v-if="!info.expired" class="btns end mq-confirm">
        <button v-if="editing" class="btn primary" type="button" id="mq-ok" :disabled="!!busy" @click="confirmContent">
          확인</button
        ><button v-else class="btn" type="button" id="mq-edit" @click="editing = true">내용 고치기</button>
      </div>
      <table class="grid" id="mq-apps">
        <thead>
          <tr>
            <th>신청서 (물질마다 1부)</th>
            <th>CAS 번호</th>
            <th>문서번호</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(x, i) in items" :key="i">
            <td>
              <b>{{ x.name_ko }}</b> 구매신청서
            </td>
            <td>{{ x.cas_no }}</td>
            <td>{{ editing || !info.applications[i] ? '-' : info.applications[i].doc_no }}</td>
            <td class="right">
              <button
                class="btn sm primary"
                type="button"
                :disabled="!ready || !!busy"
                @click="downloadApplications([i])"
              >
                {{ busy === 'app' + i ? progress : '신청서 다운로드' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="btns end mq-gap">
        <span v-if="editing && !info.expired" class="muted mq-small mq-wait">[확인]을 누르면 받을 수 있습니다</span
        ><button
          v-if="items.length > 1"
          class="btn"
          type="button"
          id="mq-zip"
          :disabled="!ready || !!busy"
          @click="downloadApplications(items.map((_, i) => i))"
        >
          {{ busy === 'all' ? progress : '신청서 모두 다운로드 (ZIP)' }}
        </button>
      </div>
    </section>
    <div class="btns end"><button class="btn" type="button" id="mq-back" @click="$emit('back')">목록으로</button></div>
  </div>
  <QuoteModal v-if="shown" :snapshot="info.snapshot" :parts="parts" :download="downloadQuote" @close="shown = false" />
</template>
<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import ManualCompany from './ManualCompany.vue';
import ManualItems from './ManualItems.vue';
import QuoteModal from '@/components/QuoteModal.vue';
import { api } from '@/api';
import { saveManualApplications, saveManualQuote } from '@/composables/manualDocs';
import { errMsg, run, toast } from '@/composables/ui';
import { localYmd, ymdhm } from '@/domain/format';
import { manualSizeNm, quoteParts } from '@/domain/manualQuote';

const props = defineProps({ quoteNo: { type: String, required: true }, startEditing: Boolean });
const emit = defineEmits(['back', 'dirty']);
const info = ref(null), // 발급한 견적서와 마지막 신청서 (api.getManualQuote)
  company = ref({}),
  application = reactive({ party: 'NONPARTY', date: '', no: '' }),
  editing = ref(false),
  tried = ref(false),
  error = ref(''),
  shown = ref(false);

const parts = computed(() => quoteParts(info.value.snapshot)),
  partName = computed(() => (info.value.quote.kind_cd === 'COMBINED' ? '통합 1부' : '1부'));
const items = computed(() =>
  info.value.items.map((x, i) => {
    const line = info.value.snapshot.items[i];
    return { name_ko: x.name_ko, cas_no: x.cas_no, order: line, krw: line.krw };
  })
);
const hasChange = computed(() => items.value.some(x => x.order.reg !== 'NEW')), // 변경등록이 있는지
  ready = computed(() => !editing.value && info.value.applications.length > 0);

/** 신청서를 만든 적이 있으면 그때 적은 값, 없으면 견적서의 회사 정보로 채운다 */
function fill(detail) {
  const { ME } = detail.snapshot,
    last = detail.conditions;
  company.value = { company: ME.company, ceo: ME.ceo, bizno: ME.bizno, addr: ME.addr, name: ME.name, phone: ME.phone };
  company.value.email = ME.email;
  Object.assign(application, { party: 'NONPARTY', date: localYmd(new Date()), no: '' });
  if (last) {
    Object.assign(company.value, { company: last.b.co, ceo: last.b.ceo, addr: last.b.addr });
    Object.assign(application, { party: last.party, date: last.b.date, no: last.b.no });
  }
  info.value = detail;
}
onMounted(async () => {
  fill(await run(() => api.getManualQuote({ quote_no: props.quoteNo })));
  editing.value = !info.value.expired && (props.startEditing || !info.value.applications.length);
});

const content = () => JSON.stringify([company.value, application]);
let filled = '';
watch(editing, on => {
  filled = on ? content() : '';
  emit('dirty', false);
});
watch([company, application], () => editing.value && emit('dirty', content() !== filled), { deep: true });

async function confirmContent() {
  tried.value = true;
  error.value = '';
  const { company: co, ceo, addr } = company.value,
    { party, date, no } = application;
  busy.value = 'confirm';
  try {
    const buyer = { co, ceo, addr, date, no };
    fill(await api.confirmManualApplication({ quote_no: props.quoteNo, buyer, party }));
    editing.value = false;
    toast('확인했습니다. 신청서를 내려받을 수 있습니다.');
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    busy.value = '';
  }
}

const busy = ref(''), // 만드는 중인 문서
  progress = ref('');
async function download(name, work) {
  busy.value = name;
  progress.value = '만드는 중';
  try {
    await run(() => work((done, all) => (progress.value = all > 1 ? `만드는 중 (${done}/${all})` : '만드는 중')));
  } finally {
    busy.value = '';
  }
}
const downloadQuote = () => download('quote', onStep => saveManualQuote(props.quoteNo, onStep));
const downloadApplications = indexes =>
  download(indexes.length > 1 ? 'all' : 'app' + indexes[0], onStep =>
    saveManualApplications(
      indexes.map(i => info.value.applications[i].manual_app_id),
      props.quoteNo,
      onStep
    )
  );
</script>
<style scoped>
.right {
  text-align: right;
}
.mq-small {
  margin: 10px 0 0;
  font-size: 13px;
}
.mq-gap {
  margin-top: 12px;
}
.mq-confirm {
  margin: 10px 0 14px;
}
.mq-wait {
  margin: 0;
  align-self: center;
}
</style>
