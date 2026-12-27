<template>
  <h1>참조권 구매신청서 양식 관리</h1>
  <div class="tabs" id="fregs">
    <button
      v-for="g in REGS"
      :key="g.t"
      :class="{ on: isChg === g.chg }"
      type="button"
      @click="pickCd((isKc ? 'KCIA' : 'TO21') + (g.chg ? '_CHG' : ''))"
    >
      {{ g.t }}
    </button>
  </div>
  <div class="seg tabs" id="ftabs">
    <button
      v-for="o in ORGS"
      :key="o.cd"
      :class="{ on: isKc === (o.cd === 'KCIA') }"
      type="button"
      @click="pickCd(o.cd + (isChg ? '_CHG' : ''))"
    >
      {{ o.t }}
    </button>
  </div>
  <template v-if="F">
    <div class="two">
      <div class="panel">
        <h2>
          양식 정보
          <span class="tag blue" id="f-ver">{{ F.cur_version_no ? 'v' + F.cur_version_no : '아직 없음' }}</span>
        </h2>
        <dl class="kv">
          <dt>적용 대상</dt>
          <dd id="f-use">{{ isKc ? '화산협 물질' : '비화산협 물질' }} · {{ isChg ? '변경등록' : '후발등록' }}</dd>
          <dt>원본 파일</dt>
          <dd>
            <span id="f-file">{{ F.src_file_nm || '없음' }}</span><br /><label
              class="btn sm ghost"
              style="margin-top: 6px"
              >원본 올리기 (docx)<input type="file" id="f-up" accept=".docx" hidden @change="up('src', $event)"
            /></label>
            <p class="src-note" id="f-src-note">
              ℹ 원본 파일은 <b>보관용</b>입니다. 올려도 아래 본문은 바뀌지 않고 <b>버전도 그대로</b>입니다(버전은 본문을
              저장할 때 올라갑니다). 문구를 고치려면 Word에서 해당 부분을 복사해 본문에 붙여 넣으세요.
            </p>
          </dd>
        </dl>
        <details class="src-hist" :open="F.sources.length <= 3">
          <summary>보관 이력 {{ F.sources.length }}건</summary>
          <table class="grid mini" id="f-src">
            <thead>
              <tr>
                <th>파일</th>
                <th>올린 날짜</th>
                <th>올린 사람</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="x in F.sources" :key="x.src_id">
                <td>{{ x.file_nm }}</td>
                <td>{{ ymd(x.reg_dt) }}</td>
                <td>{{ x.reg_admin_nm }}</td>
                <td>
                  <FileLink v-if="x.file" class="btn sm ghost" :file="x.file" :name="x.file_nm" data-srcdl
                    >내려받기</FileLink
                  ><small v-else class="muted">초기 자료(파일 없음)</small>
                </td>
              </tr>
            </tbody>
          </table>
        </details>
      </div>
      <div class="panel">
        <h2>워터마크</h2>
        <div class="wm-prev">
          <span id="f-wm"
            ><img
              v-if="F.watermark_file"
              :src="fileUrl(F.watermark_file)"
              :alt="F.form_cd"
              style="max-height: 70px; opacity: 0.35"
          /></span>
        </div>
        <p class="muted" style="font-size: 13px; margin: 6px 0">
          <span id="f-wmname">{{ F.watermark_file && F.watermark_file.file_nm }}</span>
        </p>
        <label class="btn sm ghost"
          >이미지 바꾸기<input type="file" id="f-wmup" accept=".png,.jpg" hidden @change="up('wm', $event)"
        /></label>
      </div>
    </div>

    <div class="panel" id="f-editor">
      <h2>
        본문
        <small class="muted"
          >문단을 고치면 오른쪽 미리보기에 바로 반영됩니다. <span v-pre>{{ 업체명 }}</span> 같은 자리표시는 구매자
          정보로 바뀝니다</small
        >
      </h2>
      <div class="fe-bar">
        <select class="field" id="f-ins" v-model="ins" @change="insertPh">
          <option value="">입력 항목 자리 넣기…</option>
          <option v-for="x in PH" :key="x">{{ x }}</option>
        </select>
        <button
          class="btn sm ghost"
          type="button"
          id="f-undo"
          :disabled="!undoStack.length"
          title="되돌리기 (문구 칸 밖에서 Ctrl+Z)"
          @click="undo"
        >
          ↶ 되돌리기
        </button>
        <span class="sp"></span>
        <label class="muted" style="font-size: 12.5px" title="이 양식을 쓰는 물질 중 미리보기에 쓸 예시를 고릅니다"
          >미리보기 예시 물질
          <select
            class="field"
            id="f-sample"
            v-model="sampleId"
            style="width: auto; display: inline-block; padding: 4px 8px"
          >
            <option v-for="m in samples" :key="m.id" :value="m.id">
              {{ short(m.name) }} ({{ m.cas }}) ·
              {{ diffOf(m).length ? diffOf(m).join('·') + ' 개별' : '[별지 2] 공통' }}
            </option>
          </select></label
        >
        <span
          v-if="sampleDiff.length"
          class="muted"
          id="f-sdiff"
          style="font-size: 12px; flex-basis: 100%; text-align: right"
          >이 물질은 [별지 2] {{ sampleDiff.join('·') }}을(를) 개별 상품등록에서 따로 정해, 미리보기에는 공통 문구 대신
          그 값이 보입니다.</span
        >
        <span v-if="dirty" class="tag" id="f-dirty" style="background: #fef3c7; color: #92400e"
          >저장하지 않은 변경</span
        >
      </div>
      <p class="fe-help">
        문단 사이의 <b>＋</b>를 누르면 그 자리에 새 문단이 들어갑니다. 왼쪽 <b>⋮⋮</b>를 끌어 순서를 바꿉니다. Word에서
        여러 줄을 복사해 붙이면 줄마다 문단으로 나눠 넣습니다(표는 넣지 않음).
      </p>
      <div class="fe-wrap">
        <div class="fe-edit" id="f-body">
          <section v-for="sec in SECS" :key="sec[0]" class="fe-sec" :data-sec="sec[0]">
            <div class="fe-sec-h">
              <b>{{ sec[1] }}</b> <small class="muted">문단 {{ body[sec[0]].length }}개</small>
            </div>
            <button
              class="fe-gap"
              type="button"
              :data-gap="sec[0] + ':0'"
              title="여기에 문단 넣기"
              @click="addAt(sec[0], 0)"
              @dragover.prevent="dragOver(sec[0], 0, $event)"
              @drop.prevent="drop"
            >
              ＋
            </button>
            <template v-for="(blk, i) in body[sec[0]]" :key="keyOf(blk)">
              <div
                class="fe-row"
                :class="{
                  on: isCur(sec[0], i),
                  'drop-b': dropMark === sec[0] + ':' + i + ':b',
                  'drop-a': dropMark === sec[0] + ':' + i + ':a'
                }"
                :data-row="sec[0] + ':' + i"
                @dragover.prevent="dragOver(sec[0], i, $event)"
                @drop.prevent="drop"
              >
                <span
                  class="fe-hd"
                  draggable="true"
                  title="끌어서 옮기기"
                  @dragstart="dragStart(sec[0], i, $event)"
                  @dragend="dragEnd"
                  >⋮⋮</span
                >
                <select class="field fe-type" v-model="blk[0]" :title="'문단 종류'" @change="snapNow">
                  <option value="t">제목</option>
                  <option value="h">소제목</option>
                  <option value="c">가운데</option>
                  <option value="p">본문</option>
                </select>
                <textarea
                  class="field fe-text"
                  :class="'ty-' + blk[0]"
                  v-model="blk[1]"
                  rows="1"
                  :data-fb="sec[0] + ':' + i"
                  @focus="onFocus(sec[0], i, $event)"
                  @input="onInput($event)"
                  @paste="onPaste(sec[0], i, $event)"
                  @keyup="caretOf($event)"
                  @click="caretOf($event)"
                ></textarea>
                <div class="fe-tools" @mousedown="keepFocus">
                  <button type="button" title="위로" :disabled="i === 0" @click="move(sec[0], i, -1)">▲</button
                  ><button
                    type="button"
                    title="아래로"
                    :disabled="i === body[sec[0]].length - 1"
                    @click="move(sec[0], i, 1)"
                  >
                    ▼
                  </button>
                  <button type="button" title="위에 새 문단 넣기" data-act="ins-up" @click="addAt(sec[0], i)">
                    ＋위</button
                  ><button type="button" title="아래에 새 문단 넣기" data-act="ins-down" @click="addAt(sec[0], i + 1)">
                    ＋아래
                  </button>
                  <button type="button" title="이 문단 복제" data-act="dup" @click="dup(sec[0], i)">복제</button>
                  <button
                    type="button"
                    title="커서 위치에서 두 문단으로 나누기"
                    data-act="split"
                    @click="split(sec[0], i)"
                  >
                    나누기</button
                  ><button
                    type="button"
                    title="위 문단과 합치기"
                    data-act="merge"
                    :disabled="i === 0"
                    @click="merge(sec[0], i)"
                  >
                    합치기
                  </button>
                  <select title="다른 묶음으로 옮기기" data-act="to" @change="moveTo(sec[0], i, $event)">
                    <option value="">옮기기…</option>
                    <option v-for="t in SECS.filter(x => x[0] !== sec[0])" :key="t[0]" :value="t[0]">
                      → {{ t[1] }}
                    </option>
                  </select>
                  <button type="button" class="del" title="문단 삭제" data-act="del" @click="del(sec[0], i)">
                    삭제
                  </button>
                </div>
              </div>
              <button
                class="fe-gap"
                type="button"
                :data-gap="sec[0] + ':' + (i + 1)"
                title="여기에 문단 넣기"
                @click="addAt(sec[0], i + 1)"
              >
                ＋
              </button>
            </template>
            <div
              v-if="AUTO[sec[0]]"
              class="fe-auto"
              :id="'fe-auto-' + sec[0]"
              role="button"
              tabindex="0"
              title="누르면 미리보기의 이 부분으로 이동"
              @click="toAuto(AUTO[sec[0]].n)"
              @keydown.enter="toAuto(AUTO[sec[0]].n)"
            >
              <div class="fe-auto-t">
                🔒 자동 생성 — {{ AUTO[sec[0]].t }} <small>(여기서 고치지 않음 · 누르면 미리보기로 이동)</small>
              </div>
              <ul>
                <li v-for="x in AUTO[sec[0]].src" :key="x[0]">
                  <b>{{ x[0] }}</b> = {{ x[1] }}
                </li>
              </ul>
            </div>
          </section>
        </div>
        <div class="fe-prev">
          <div class="fe-prev-h">미리보기 <small class="muted">A4 · 실시간 · 문단을 누르면 왼쪽으로 이동</small></div>
          <div class="fe-scroll" ref="scrollBox">
            <div class="fe-paper" id="f-live" :style="{ zoom }" @click="prevClick" v-html="live"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel" id="f-common">
      <h2>
        [별지 2] 공통 문구
        <small class="muted"
          >개별 상품등록 ④에서 '공통 따름'인 물질에 들어갑니다 · 물질마다 다르면 개별 상품등록 ④에서 직접 입력</small
        >
      </h2>
      <div class="form" style="grid-template-columns: 150px 1fr">
        <label>판매 범위 각주</label>
        <div>
          <textarea
            class="field"
            id="c-foot"
            v-model="common.foot"
            rows="2"
            placeholder="예) * 협의체의 최대 등록 톤수구간은 … 참조권만 판매 (없으면 비워 둠)"
          ></textarea>
        </div>
        <label>비고 항목</label>
        <div>
          <textarea
            class="field"
            id="c-notes"
            v-model="common.notes"
            rows="6"
            placeholder="한 줄에 한 항목, 번호도 직접 입력 (예: 1. …)"
          ></textarea
          ><span class="hint">한 줄에 한 항목, 번호도 직접 입력</span>
        </div>
        <label>α 안내 박스</label>
        <div>
          <select class="field" id="c-alpha" v-model="common.alpha" style="max-width: 280px">
            <option value="none">없음</option>
            <option v-for="o in ALPHA_OPTS" :key="o[0]" :value="o[0]">{{ o[1] }}</option>
          </select>
        </div>
      </div>
    </div>
    <div class="btns end fe-save">
      <span v-if="dirty" class="muted" style="font-size: 13px">저장하지 않은 변경이 있습니다</span
      ><button class="btn" type="button" id="f-prev" :disabled="!samples.length" @click="openBig">
        A4 미리보기·PDF 확인</button
      ><button class="btn primary" id="f-save" type="button" @click="save">저장 (새 버전)</button>
    </div>

    <div class="panel">
      <h2>
        구매자 입력 항목
        <small class="muted"
          >구매자가 신청서 화면에서 채울 칸과 자동으로 채울 값 (안내용 · 이 화면에서 고치지 않습니다)</small
        >
        <button
          class="btn sm"
          type="button"
          id="f-fields-tg"
          style="float: right"
          :aria-expanded="fieldsOpen"
          aria-controls="f-fields"
          @click="fieldsOpen = !fieldsOpen"
        >
          {{ fieldsOpen ? '접기 ▲' : '펼치기 ▼' }}
        </button>
      </h2>
      <div v-if="fieldsOpen" id="f-fields">
        <AgList :cols="fcols" :rows="FIELDS" no-find
          ><template #c2="{ row }">{{ row.req ? '필수' : '선택' }}</template></AgList
        >
      </div>
    </div>
    <div class="panel">
      <h2>버전 이력 <small class="muted">이미 발급한 신청서는 발급 당시 버전을 유지</small></h2>
      <ul class="timeline" id="f-hist">
        <li v-for="v in F.versions" :key="v.version_no">
          v{{ v.version_no }} · {{ ymd(v.reg_dt) }} · {{ v.reg_admin_nm }}
        </li>
      </ul>
    </div>
  </template>
  <Modal v-if="big" :title="'미리보기 – ' + F.form_nm + ' (A4)'" wide a4 @close="big = ''"
    ><div v-html="big"></div>
    <template #foot
      ><button class="btn ghost" @click="big = ''">닫기</button
      ><button class="btn primary" data-fpdf @click="bigPdf">PDF 다운로드 (구매자 양식과 동일)</button></template
    ></Modal
  >
</template>
<script setup>
import FileLink from '@/components/FileLink.vue';
// 참조권 구매신청서 양식 관리 (SCR-A-08, FR-49). 본문은 문단 단위 편집 + 실시간 A4 미리보기. 원본 docx는 보관만(자동으로 읽지 않음)
import { FORM_CDS, ALPHA_OPTS } from '@/domain/docs-v2';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted, onActivated } from 'vue';
import { useDirty, useWindowEvent } from '@/composables/adminTabs';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import { api, fileUrl } from '@/api';
import { short } from '@/domain/format';
import { run, toast } from '@/composables/ui';
import { readFile } from '@/composables/file';
import { docsFor } from '@/composables/docs';
import { savePdf } from '@/domain/docs';
import { ymd, localYmd } from '@/domain/format';
const SECS = [
  ['head', '머리말·약관'],
  ['b1', '[별지 1]'],
  ['b3', '[별지 3]']
];
const PH = ['{{업체명}}', '{{주소}}', '{{물질}}', '{{계약일}}'];
const fieldsOpen = ref(false); // 구매자 입력 항목: 처음에는 접어 둠 (FR-49, 12-24)
const FIELDS = [
  { n: '업체명', ph: '{{업체명}}', req: true, auto: '회원정보(업체명)' },
  { n: '주소', ph: '{{주소}}', req: true, auto: '회원정보(사업장 주소)' },
  { n: '대표이사', ph: '구매자 정보 표', req: true, auto: '회원정보(대표자명)' },
  { n: '선임번호(해당 시)', ph: '구매자 정보 표', req: false, auto: '-' },
  { n: '계약일', ph: '{{계약일}}', req: true, auto: '오늘 날짜' },
  { n: '물질명·CAS No.', ph: '{{물질}}', req: true, auto: '상품 정보' },
  { n: '구매 동의사항 O/-', ph: '구매 동의사항 표', req: true, auto: '고른 톤수·선택 항목' },
  { n: '소비자용도 유무(O/X)', ph: '구매 동의사항 표', req: true, auto: '구매자가 선택' },
  { n: '[별지 2] 가격표', ph: '별지 2', req: true, auto: '상품 가격' },
  {
    n: '물질별 문구',
    ph: '별지 2 비고',
    req: false,
    auto: '상품 등록의 신청서 물질별 문구 (없으면 [별지 2] 공통 문구)'
  }
];
const fcols = [
  { key: 'n', label: '입력 항목' },
  { key: 'ph', label: '본문 위치' },
  { label: '필수', v: r => (r.req ? '필수' : '선택') },
  { key: 'auto', label: '미리 채우는 값' }
];
// 왼쪽 편집에서 신청서 순서대로 보여 주는 '자동 생성' 안내 (머리말·약관 다음 / 별지 1 다음)
const AUTO = {
  head: {
    n: 0,
    t: '< 구매 동의사항 > 표 · 구매자 정보 표 (티오이십일 변경등록은 소비자용도 O/X 포함)',
    src: [
      ['구매항목·톤수구간', '개별 상품등록 ① 최대 톤수 · ② 가격 (표에서 뺄 항목은 ④)'],
      ['구매동의 O/- · 소비자용도 O/X', '구매자가 신청서 작성 화면에서 선택'],
      ['업체명·선임번호·주소·대표이사', '회원 정보 (구매자가 신청서 작성 화면에서 확인·수정)']
    ]
  },
  b1: {
    n: 1,
    t: '[별지 2] 참조권 구매항목별 비용 표 + 판매 범위 각주·비고·α 안내',
    src: [
      ['비용', '개별 상품등록 ② 가격'],
      ['표에서 뺄 항목 · 물질별 각주·비고·α', '개별 상품등록 ④ 참조권 구매신청서'],
      ['공통 각주·비고·α', "이 화면 아래 '[별지 2] 공통 문구' (④에서 '공통 따름'인 물질)"]
    ]
  }
};
const TABLE_MSG =
  '표는 붙여 넣을 수 없습니다. 구매 동의사항·구매자 정보·[별지 2] 표는 프로그램이 상품·회원 정보로 만듭니다.';
const LEAVE_MSG = '저장하지 않은 변경이 있습니다. 이 화면을 떠날까요?';

const forms = ref([]),
  cur = ref(0),
  F = ref(null),
  body = reactive({ head: [], b1: [], b3: [] }),
  common = reactive({ foot: '', notes: '', alpha: 'none' });
const ins = ref(''),
  live = ref(''),
  big = ref(''),
  zoom = ref(0.6),
  scrollBox = ref(null),
  sampleId = ref(null),
  data = ref(null),
  undoStack = ref([]);
let D = null,
  baseline = '',
  focusRef = null,
  focusEl = null,
  pendingSnap = null,
  liveT = null,
  ro = null;
const clone = x => JSON.parse(JSON.stringify(x));
const state = () => JSON.stringify({ b: { head: body.head, b1: body.b1, b3: body.b3 }, c: { ...common } });
const dirty = computed(() => !!F.value && state() !== baseline); // 저장 안 한 변경

// ---- 불러오기 ----
async function load(i = cur.value) {
  forms.value = await api.getFormsAdmin();
  setForm(i);
}
function setForm(i) {
  cur.value = i;
  F.value = forms.value[i];
  const v = F.value.versions.find(x => x.version_no === F.value.cur_version_no) || F.value.versions[0];
  ['head', 'b1', 'b3'].forEach(k => {
    body[k] = clone((v && v.body[k]) || []);
  });
  const c = (v && v.body.b2c) || F.value.common; // 옛 버전(v1)은 b2c가 없으면 현재 공통 문구
  common.foot = c.foot || '';
  common.notes = (c.notes || []).join('\n');
  common.alpha = c.alpha || 'none';
  undoStack.value = [];
  baseline = state();
  focusRef = null;
  // 미리보기 물질: 판매 물질 중 [별지 2]를 공통 따름으로 둔 것(개별 값이 가장 적은 것)부터
  const list = [...samples.value].sort((a, b) => b.sale - a.sale || diffOf(a).length - diffOf(b).length);
  sampleId.value = (list[0] || {}).id || null;
  renderLive();
}
// 위 탭 = 등록 구분, 아래 탭 = 화산협·티오이십일 (12-23)
const REGS = [
  { t: '후발등록', chg: false },
  { t: '변경등록', chg: true }
];
const ORGS = [
  { cd: 'KCIA', t: '화산협 양식' },
  { cd: 'TO21', t: '티오이십일 양식' }
];
const pickCd = cd => pick(forms.value.findIndex(f => f.form_cd === cd));
function pick(i) {
  if (i < 0 || i === cur.value) return;
  if (dirty.value && !confirm(LEAVE_MSG)) return;
  setForm(i);
}
const diffOf = m => (D ? D.appDiff(m) : []);
const sampleDiff = computed(() => {
  const m = samples.value.find(x => x.id === sampleId.value);
  return m ? diffOf(m) : [];
}); // 이 물질이 개별로 정한 [별지 2] 부분
// 양식 4종 (FR-87): 화산협·티오이십일 × 후발등록·변경등록
const fkOf = cd => Object.keys(FORM_CDS).find(k => FORM_CDS[k] === cd);
const isKc = computed(() => !!F.value && F.value.form_cd.startsWith('KCIA')),
  isChg = computed(() => !!F.value && F.value.form_cd.endsWith('_CHG'));
const samples = computed(() => {
  if (!data.value || !F.value) return [];
  const l = data.value.products.filter(p => p.kcia === isKc.value);
  return l.length ? l : data.value.products.slice(0, 1);
});

// ---- 미리보기 (실시간) ----
function sampleDoc() {
  const fk = fkOf(F.value.form_cd),
    kc = isKc.value;
  data.value.APPFORMS[fk] = clone({ head: body.head, b1: body.b1, b3: body.b3 });
  data.value.COMMONAPP[fk] = {
    foot: common.foot.trim(),
    notes: common.notes
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean),
    alpha: common.alpha
  };
  const m0 = samples.value.find(m => m.id === sampleId.value) || samples.value[0];
  const pm = { ...m0, kcia: kc };
  let band = 0;
  for (let b = 0; b <= pm.max; b++)
    if (D.bandOk(pm, b)) {
      band = b;
      break;
    }
  // 변경등록 양식은 톤수 상향 예시로 보여 줌
  const from = isChg.value ? band : null;
  if (isChg.value) band = [1, 2, 3].find(b => b > from && b <= pm.max && D.bandOk(pm, b)) || Math.min(from + 1, 3);
  return {
    pm,
    st: {
      reg: isChg.value ? 'UP' : 'NEW',
      from,
      uses: 1,
      band,
      cu: 'O',
      opt: { doc: false, exp: false, risk: band >= 1 },
      b: {
        co: '예시화학(주)',
        no: '',
        addr: '서울시 ○○구 ○○로 123',
        ceo: '김대표',
        date: localYmd(new Date())
      }
    }
  };
}
function renderLive() {
  if (!D || !F.value) return;
  if (!samples.value.length) {
    live.value =
      '<p class="muted" style="font-size: 22px; padding: 24px">상품을 하나 이상 등록하면 미리보기가 나옵니다. 양식은 지금도 저장할 수 있습니다.</p>';
    return;
  }
  const { pm, st } = sampleDoc();
  live.value = D.fullApp(pm, st, '', false, { blk: true, auto: true });
  nextTick(markLive);
}
watch([() => state(), sampleId], () => {
  clearTimeout(liveT);
  liveT = setTimeout(renderLive, 250);
});
function markLive(scroll) {
  const box = scrollBox.value;
  if (!box) return;
  box.querySelectorAll('.blk-on').forEach(e => e.classList.remove('blk-on'));
  if (!focusRef) return;
  const el = box.querySelector('[data-blk="' + focusRef[0] + ':' + focusRef[1] + '"]');
  if (!el) return;
  el.classList.add('blk-on');
  if (scroll) {
    const d = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (d < 20 || d > box.clientHeight - 40) box.scrollTop += d - box.clientHeight / 3;
  }
}
function prevClick(e) {
  const el = e.target.closest('[data-blk]');
  if (!el) return;
  const [k, i] = el.getAttribute('data-blk').split(':');
  focusBlock(k, +i);
}
function fitZoom() {
  const box = scrollBox.value;
  if (box) zoom.value = Math.max(0.35, Math.min(1, (box.clientWidth - 24) / 800));
}
function openBig() {
  const { pm, st } = sampleDoc();
  big.value = D.fullApp(pm, st, '', false);
}
async function bigPdf() {
  const { pm, st } = sampleDoc();
  const box = document.createElement('div');
  box.className = 'pdf-stage';
  box.innerHTML = D.fullApp(pm, st, '미리보기', false);
  document.body.appendChild(box);
  try {
    await savePdf(box.firstChild, '참조권 구매신청서_' + F.value.form_nm + '_미리보기.pdf', true);
  } finally {
    box.remove();
  }
}

// ---- 편집: 되돌리기 ----
function snapNow() {
  undoStack.value.push(JSON.stringify({ head: body.head, b1: body.b1, b3: body.b3 }));
  if (undoStack.value.length > 100) undoStack.value.shift();
}
function undo() {
  const s = undoStack.value.pop();
  if (!s) return;
  const o = JSON.parse(s);
  ['head', 'b1', 'b3'].forEach(k => {
    body[k] = o[k];
  });
  pendingSnap = null;
}
function onFocus(k, i, e) {
  focusRef = [k, i];
  focusEl = e.target;
  pendingSnap = JSON.stringify({ head: body.head, b1: body.b1, b3: body.b3 });
  grow(e.target);
  markLive(true);
}
function onInput(e) {
  if (pendingSnap) {
    undoStack.value.push(pendingSnap);
    pendingSnap = null;
  }
  grow(e.target);
}
function caretOf(e) {
  focusEl = e.target;
}
const keyMap = new WeakMap();
let keySeq = 0;
function keyOf(b) {
  if (!keyMap.has(b)) keyMap.set(b, ++keySeq);
  return keyMap.get(b);
} // 문단을 옮겨도 칸이 섞이지 않게
function grow(el) {
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 2 + 'px';
}
function isCur(k, i) {
  return focusRef && focusRef[0] === k && focusRef[1] === i;
}
async function focusBlock(k, i, caret) {
  await nextTick();
  const el = document.querySelector('[data-fb="' + k + ':' + i + '"]');
  if (!el) return;
  el.focus({ preventScroll: true });
  const r = el.getBoundingClientRect();
  if (r.top < 70 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: 'center' });
  if (caret != null) el.setSelectionRange(caret, caret);
}

// ---- 편집: 넣기·옮기기·복제·나누기·합치기·삭제 ----
function addAt(k, i, blk) {
  snapNow();
  body[k].splice(i, 0, blk || ['p', '']);
  focusBlock(k, i);
}
function move(k, i, d) {
  const j = i + d;
  if (j < 0 || j >= body[k].length) return;
  snapNow();
  const [b] = body[k].splice(i, 1);
  body[k].splice(j, 0, b);
  focusBlock(k, j);
}
function dup(k, i) {
  snapNow();
  body[k].splice(i + 1, 0, clone(body[k][i]));
  focusBlock(k, i + 1);
}
function del(k, i) {
  snapNow();
  body[k].splice(i, 1);
  focusRef = null;
  toast('문단을 삭제했습니다. 잘못 지웠으면 [되돌리기]를 누르세요.');
}
function split(k, i) {
  const el = document.querySelector('[data-fb="' + k + ':' + i + '"]'),
    t = body[k][i][1],
    pos = el && document.activeElement === el ? el.selectionStart : focusEl === el && el ? el.selectionStart : -1;
  if (!(pos > 0 && pos < t.length)) {
    toast('나눌 위치에 커서를 두고 [나누기]를 눌러 주세요.');
    return;
  }
  snapNow();
  body[k][i][1] = t.slice(0, pos).trimEnd();
  body[k].splice(i + 1, 0, ['p', t.slice(pos).trimStart()]);
  focusBlock(k, i + 1, 0);
}
function merge(k, i) {
  if (i < 1) return;
  snapNow();
  const a = body[k][i - 1],
    at = a[1].length;
  a[1] = (a[1] + ' ' + body[k][i][1]).trim();
  body[k].splice(i, 1);
  focusBlock(k, i - 1, at);
}
function moveTo(k, i, e) {
  const t = e.target.value;
  e.target.value = '';
  if (!t) return;
  snapNow();
  const [b] = body[k].splice(i, 1);
  body[t].push(b);
  focusBlock(t, body[t].length - 1);
  toast(SECS.find(x => x[0] === t)[1] + ' 맨 끝으로 옮겼습니다.');
}
// 끌어서 옮기기
let drag = null,
  dropAt = null;
const dropMark = ref('');
function dragStart(k, i, e) {
  drag = [k, i];
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('application/x-loa-blk', k + ':' + i);
  /* 일반 글자로 넣지 않음: 문구 칸에 끌어 놓아도 글자가 들어가지 않게 */ const row = e.target.closest('.fe-row');
  if (row) e.dataTransfer.setDragImage(row, 20, 20);
}
function dragOver(k, i, e) {
  if (!drag) return;
  const row = e.currentTarget,
    r = row.getBoundingClientRect(),
    after = row.classList.contains('fe-row') && e.clientY > r.top + r.height / 2;
  dropAt = [k, after ? i + 1 : i];
  dropMark.value = row.classList.contains('fe-row') ? k + ':' + i + ':' + (after ? 'a' : 'b') : '';
}
function drop() {
  if (!drag || !dropAt) return dragEnd();
  const [k, i] = drag;
  let [t, j] = dropAt;
  if (k === t && (j === i || j === i + 1)) return dragEnd();
  snapNow();
  const [b] = body[k].splice(i, 1);
  if (k === t && j > i) j--;
  body[t].splice(j, 0, b);
  dragEnd();
  focusBlock(t, j);
}
function dragEnd() {
  drag = null;
  dropAt = null;
  dropMark.value = '';
}
// 도구 버튼을 눌러도 문구 칸의 커서를 유지 (목록 상자는 열려야 하므로 제외)
function keepFocus(e) {
  if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'OPTION') e.preventDefault();
}
// 자동 생성 부분 안내 칸 → 미리보기의 그 위치로
function toAuto(n) {
  const box = scrollBox.value;
  const el = box && box.querySelectorAll('.auto-gen')[n];
  if (!el) return;
  box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 20;
  el.classList.add('auto-on');
  setTimeout(() => el.classList.remove('auto-on'), 1500);
}
// 자리표시 넣기
function insertPh() {
  const v = ins.value;
  ins.value = '';
  if (!v) return;
  if (!focusRef || !focusEl) {
    toast('자리를 넣을 문단을 먼저 눌러 주세요.');
    return;
  }
  const [k, i] = focusRef,
    b = body[k][i];
  if (!b) return;
  snapNow();
  const s = focusEl.selectionStart ?? b[1].length;
  b[1] = b[1].slice(0, s) + v + b[1].slice(focusEl.selectionEnd ?? s);
  focusBlock(k, i, s + v.length);
}
// 붙여넣기: 여러 줄 → 문단으로 나눔, 표 → 넣지 않음
const guess = l =>
  l.length <= 60 && (/^제\s*\d+\s*조/.test(l) || /^[<＜〈].*[>＞〉]$/.test(l) || /^\[\s*별지\s*\d/.test(l)) ? 'h' : 'p';
function onPaste(k, i, e) {
  const cd = e.clipboardData;
  if (!cd) return;
  const html = cd.getData('text/html') || '';
  if (/<table[\s>]/i.test(html)) {
    e.preventDefault();
    toast(TABLE_MSG, true);
    return;
  }
  const lines = (cd.getData('text/plain') || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(s => s.replace(/\t+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length < 2) return; // 한 줄은 그대로
  e.preventDefault();
  snapNow();
  pendingSnap = null;
  const el = e.target,
    a = el.selectionStart,
    z = el.selectionEnd,
    t = body[k][i][1],
    before = t.slice(0, a).trimEnd(),
    after = t.slice(z).trim();
  const add = lines.map(l => [guess(l), l]);
  if (before) body[k][i][1] = before;
  else body[k][i] = add.shift(); // 커서 앞 글이 없으면 첫 줄이 이 문단이 됨
  body[k].splice(i + 1, 0, ...add);
  const at = i + add.length; // 마지막으로 넣은 문단
  if (after) body[k].splice(at + 1, 0, ['p', after]);
  toast('붙여 넣은 내용을 문단 ' + lines.length + '개로 나눠 넣었습니다.');
  focusBlock(k, at);
}

// ---- 저장·올리기 ----
async function save() {
  const r = await run(() =>
    api.saveFormVersion({
      form_cd: F.value.form_cd,
      body: clone({ head: body.head, b1: body.b1, b3: body.b3 }),
      common: { foot: common.foot, notes: common.notes.split('\n'), alpha: common.alpha }
    })
  );
  const nm = F.value.form_nm;
  await load();
  toast(nm + ' v' + r.version_no + ' 저장 · 다음 신청서부터 적용, 이미 발급한 신청서는 그대로입니다.');
}
async function up(kind, e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    await run(
      async () => api.uploadFormFile({ form_cd: F.value.form_cd, kind, file: await readFile(f) }),
      kind === 'src'
        ? '원본 파일을 보관했습니다. 본문은 자동으로 바뀌지 않으니, 바뀐 문구는 본문에서 직접 고쳐 주세요.'
        : '워터마크 이미지를 바꿨습니다. 다음 신청서부터 적용됩니다.'
    );
  } finally {
    e.target.value = '';
  }
  forms.value = await api.getFormsAdmin();
  F.value = forms.value[cur.value]; // 고치던 본문은 그대로 둔다
  if (kind === 'wm') {
    D = await docsFor(data.value);
    renderLive();
  }
}

// ---- 저장 안 한 내용 보호 (FR-77): 탭을 옮겨도 화면은 남아 있으므로 묻지 않고, 탭 닫기·새로고침·자동 닫기 때만 확인 ----
useDirty(() => dirty.value);
const beforeUnload = e => {
  if (dirty.value) {
    e.preventDefault();
    e.returnValue = '';
  }
};
let growT = null;
const regrow = () => {
  clearTimeout(growT);
  growT = setTimeout(() => document.querySelectorAll('.fe-text').forEach(grow), 150);
}; // 창 크기가 바뀌면 문구 칸 높이 다시 맞춤
const keyUndo = e => {
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.shiftKey &&
    e.key.toLowerCase() === 'z' &&
    !/^(TEXTAREA|INPUT|SELECT)$/.test((document.activeElement || {}).tagName || '') &&
    undoStack.value.length
  ) {
    e.preventDefault();
    undo();
  }
};
useWindowEvent('keydown', keyUndo);
useWindowEvent('resize', regrow); // 숨은 탭일 때는 떼어 둠(다른 탭의 Ctrl+Z가 양식을 되돌리지 않도록)
onActivated(regrow); // 숨어 있는 동안 창 크기가 바뀌었을 수 있음
onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload);
  data.value = await api.adminDocData();
  D = await docsFor(data.value);
  await load(0);
  await nextTick();
  document.querySelectorAll('.fe-text').forEach(grow);
  fitZoom();
  if (window.ResizeObserver && scrollBox.value) {
    ro = new ResizeObserver(fitZoom);
    ro.observe(scrollBox.value);
  }
});
onUnmounted(() => {
  window.removeEventListener('beforeunload', beforeUnload);
  if (ro) ro.disconnect();
  clearTimeout(liveT);
});
watch(
  () => [body.head.length, body.b1.length, body.b3.length, cur.value],
  () => nextTick(() => document.querySelectorAll('.fe-text').forEach(grow))
);
</script>
<style scoped>
.src-note {
  margin: 8px 0 0;
  padding: 7px 10px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  color: #1e3a8a;
  font-size: 12.5px;
  line-height: 1.55;
}
.src-hist {
  margin-top: 10px;
  font-size: 13px;
}
.src-hist summary {
  cursor: pointer;
  color: var(--muted);
  margin-bottom: 6px;
}
.fe-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.fe-bar .sp {
  flex: 1;
}
.fe-bar #f-ins {
  max-width: 240px;
}
.fe-help {
  font-size: 12.5px;
  color: var(--muted);
  margin: 0 0 10px;
}
.fe-wrap {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.fe-sec {
  margin-bottom: 14px;
}
.fe-sec-h {
  padding: 6px 2px;
  border-bottom: 2px solid var(--line);
  margin-bottom: 2px;
  font-size: 14px;
}
.fe-row {
  display: grid;
  grid-template-columns: 18px 82px minmax(0, 1fr);
  gap: 6px;
  align-items: start;
  padding: 4px;
  border-radius: 8px;
  border: 1px solid transparent;
  position: relative;
}
.fe-row:hover {
  background: #f8fafc;
}
.fe-row.on {
  background: #fffbeb;
  border-color: #fcd34d;
}
.fe-row.drop-b {
  box-shadow: inset 0 3px 0 #2563eb;
}
.fe-row.drop-a {
  box-shadow: inset 0 -3px 0 #2563eb;
}
.fe-hd {
  cursor: grab;
  color: #94a3b8;
  font-size: 13px;
  line-height: 32px;
  text-align: center;
  user-select: none;
  letter-spacing: -3px;
}
.fe-hd:active {
  cursor: grabbing;
}
.fe-type {
  padding: 5px 4px;
  font-size: 12.5px;
}
.fe-text {
  resize: vertical;
  min-height: 34px;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.55;
  padding: 6px 8px;
}
.fe-text.ty-t {
  font-weight: 800;
  font-size: 14.5px;
}
.fe-text.ty-h {
  font-weight: 700;
}
.fe-text.ty-c {
  text-align: center;
}
.fe-tools {
  grid-column: 3;
  display: none;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 2px;
}
.fe-row:hover .fe-tools,
.fe-row.on .fe-tools,
.fe-row:focus-within .fe-tools {
  display: flex;
}
.fe-tools button,
.fe-tools select {
  font: inherit;
  font-size: 11.5px;
  padding: 2px 7px;
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 5px;
  cursor: pointer;
  color: #334155;
}
.fe-tools button:hover:not(:disabled) {
  border-color: var(--navy);
  color: var(--navy);
}
.fe-tools button:disabled {
  opacity: 0.35;
  cursor: default;
}
.fe-tools .del {
  color: #b91c1c;
}
.fe-gap {
  display: block;
  width: 100%;
  height: 10px;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: transparent;
  font-size: 11px;
  line-height: 10px;
  cursor: pointer;
  border-radius: 4px;
}
.fe-gap:hover,
.fe-gap:focus-visible {
  background: #dbeafe;
  color: #1d4ed8;
  height: 18px;
  line-height: 18px;
}
.fe-auto {
  margin: 8px 0 4px 24px;
  padding: 8px 12px;
  border: 1.5px dashed #94a3b8;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12.5px;
  cursor: pointer;
}
.fe-auto:hover {
  border-color: var(--navy);
  background: #eef2ff;
}
.fe-auto-t {
  font-weight: 700;
  color: #334155;
}
.fe-auto-t small {
  font-weight: 400;
  color: var(--muted);
}
.fe-auto ul {
  margin: 4px 0 0;
  padding-left: 18px;
  line-height: 1.6;
}
.fe-prev {
  position: sticky;
  top: 64px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #f1f5f9;
  overflow: hidden;
}
.fe-prev-h {
  padding: 7px 12px;
  font-size: 13px;
  font-weight: 700;
  background: #fff;
  border-bottom: 1px solid var(--line);
}
.fe-scroll {
  height: calc(100vh - 140px);
  min-height: 420px;
  overflow: auto;
  padding: 12px;
}
.fe-save {
  position: sticky;
  bottom: 0;
  background: rgba(241, 245, 249, 0.95);
  padding: 10px 0;
  z-index: 5;
  align-items: center;
  gap: 10px;
}
@media screen and (max-width: 1100px) {
  .fe-wrap {
    grid-template-columns: 1fr;
  }
  .fe-prev {
    position: static;
  }
  .fe-scroll {
    height: 520px;
  }
}
</style>
