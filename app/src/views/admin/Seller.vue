<template>
  <h1>판매자 정보</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    견적서와 사이트 하단에 나오는 회사 정보입니다. 본부장/팀장만 고칠 수 있습니다.
  </p>
  <form v-if="f" id="sform" @submit.prevent="save">
    <div class="panel" id="team-mail">
      <h2>대표 이메일</h2>
      <div class="form" style="grid-template-columns: 120px minmax(0, 420px)">
        <label class="req" for="s-email">이메일 주소</label
        ><input id="s-email" v-model="f.email" type="email" :disabled="!lead" />
      </div>
      <ul class="muted tm-help">
        <li>문의(판매문의 이력), 날인본 접수, 구매신청 취소 메일을 이 주소로 받습니다.</li>
        <li>고객이 받는 모든 메일의 문의처와 사이트 하단에도 표시됩니다.</li>
        <li>담당자들이 함께 보는 메일을 입력해 주세요. 관리자 계정에 등록된 개인 메일은 쓸 수 없습니다.</li>
      </ul>
    </div>
    <div class="two">
      <div class="panel">
        <h2>회사 정보</h2>
        <div class="form" style="grid-template-columns: 120px 1fr">
          <label class="req">법인명</label><input id="s-co" v-model="f.corp_nm" :disabled="!lead" /><label class="req"
            >사업자등록번호</label
          ><input id="s-bizno" v-bizno v-model="f.biz_no" placeholder="000-00-00000" :disabled="!lead" /><label
            class="req"
            >대표자</label
          ><input id="s-ceo" v-model="f.ceo_nm" :disabled="!lead" /> <label>우편번호</label
          ><input id="s-zip" v-model="f.zip_cd" style="max-width: 140px" :disabled="!lead" /><label class="req"
            >주소1</label
          ><input id="s-addr1" v-model="f.addr1" placeholder="도로명주소" :disabled="!lead" /><label>주소2</label
          ><input
            id="s-addr2"
            v-model="f.addr2"
            placeholder="상세주소 (견적서에 2줄째로 표시)"
            :disabled="!lead"
          /><label class="req">대표 전화</label><input v-tel id="s-tel" v-model="f.tel_no" :disabled="!lead" /><label
            >팩스</label
          ><input id="s-fax" v-model="f.fax_no" :disabled="!lead" /><label>홈페이지</label
          ><input id="s-url" v-model="f.homepage_url" :disabled="!lead" />
        </div>
      </div>
      <div class="panel">
        <h2>로고·직인</h2>
        <div class="imgset">
          <div>
            <div class="imgbox"><img id="s-logo" :src="fileUrl(f.logo_file)" alt="로고" /></div>
            <label class="btn sm ghost" :class="{ disabled: !lead }"
              >로고 바꾸기<input
                type="file"
                accept="image/png,image/jpeg"
                hidden
                id="s-logo-up"
                :disabled="!lead"
                @change="img('logo', $event)" /></label
            ><small class="muted">견적서 하단 · PNG(배경 투명) 권장</small>
          </div>
          <div>
            <div class="imgbox"><img id="s-seal" :src="fileUrl(f.seal_file)" alt="직인" /></div>
            <label class="btn sm ghost" :class="{ disabled: !lead }"
              >직인 바꾸기<input
                type="file"
                accept="image/png"
                hidden
                id="s-seal-up"
                :disabled="!lead"
                @change="img('seal', $event)" /></label
            ><small class="muted">견적서 대표자 옆 · PNG(배경 투명)</small>
          </div>
        </div>
      </div>
    </div>
    <div class="actions">
      <button class="btn primary" :disabled="!lead || busy">저장</button>
      <p v-if="!lead" class="muted" style="font-size: 13px; margin: 6px 0 0">
        판매자 정보 수정은 본부장·팀장 권한이 필요한 기능입니다.
      </p>
    </div>
  </form>
  <div class="panel" style="margin-top: 12px">
    <h2>변경 이력</h2>
    <div id="s-hist">
      <AgList
        :cols="hcols"
        :rows="hist"
        pager
        no-find
        row-key="hist_id"
        date-key="reg_dt"
        empty-text="변경 이력이 없습니다."
        ><template #c0="{ row }">{{ ymdhm(row.reg_dt) }}</template></AgList
      >
    </div>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
const hcols = [
  { key: 'reg_dt', label: '일시' },
  { key: 'reg_admin_nm', label: '수정자' },
  { key: 'chg_items', label: '바뀐 항목', cls: 'wrap' }
];
import { api, fileUrl } from '@/api';
import { run, toast } from '@/composables/ui';
import { ymdhm } from '@/domain/format';
import { readFile } from '@/composables/file';
import { keepTeamMail } from '@/composables/teamMail';
import { canLead } from '@/domain/permission';
const f = ref(null),
  hist = ref([]),
  lead = ref(false),
  busy = ref(false);
async function load() {
  const me = await api.me();
  lead.value = !!me && canLead(me.role);
  f.value = keepTeamMail(await api.getSeller());
  hist.value = await api.getSellerHist();
}
async function save() {
  busy.value = true;
  try {
    const r = await run(() => api.saveSeller({ ...f.value }));
    toast(
      r.changed.length
        ? '저장했습니다. 다음에 발급하는 견적서와 사이트 하단에 바로 적용됩니다.'
        : '바뀐 내용이 없습니다.'
    );
    await load();
  } finally {
    busy.value = false;
  }
}
async function img(kind, e) {
  const f = e.target.files[0];
  if (!f) return;
  await run(
    async () => api.uploadSellerImage({ kind, file: await readFile(f) }),
    (kind === 'seal' ? '직인' : '로고') + '을 바꿨습니다. 다음에 발급하는 견적서부터 적용됩니다.'
  );
  e.target.value = '';
  await load();
}
onMounted(load);
</script>
<style scoped>
#team-mail {
  margin-bottom: 16px;
}
.tm-help {
  margin: 12px 0 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
}
</style>
