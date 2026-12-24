<template>
  <h1>문의 이력</h1>
  <p class="muted" style="margin: -8px 0 14px; font-size: 14px">
    구매자가 보낸 문의입니다(조회만). 문의 구분: 판매문의 · 1,000톤 이상 · 등록톤수 상향 · 기타. 회신은 사이트 밖에서
    담당자가 직접 합니다.
  </p>
  <div id="g">
    <AgList :cols="cols" :rows="list" pager :filter="flt" row-key="inquiry_id" date-key="reg_dt">
      <template #tools
        ><label class="check" style="align-items: center"
          ><input type="checkbox" class="mine" v-model="mine" /> 내 담당만</label
        ></template
      >
      <template #c3="{ row }"
        ><button class="link" :data-user="row.member_id" @click="user(row)">{{ row.buyer }}</button></template
      ><template #c4="{ row }">{{ BANDS[row.band_no] }}</template
      ><template #c7="{ row }">{{ ymdhm(row.reg_dt) }}</template></AgList
    >
  </div>
  <Modal v-if="u" :title="'문의자 상세 – ' + u.member_nm" wide @close="u = null"
    ><div class="two">
      <div>
        <h3 style="margin: 0 0 8px; font-size: 15px">회원 정보</h3>
        <dl class="kv">
          <dt>아이디</dt>
          <dd>{{ u.login_id }}</dd>
          <dt>이름</dt>
          <dd>{{ u.member_nm }}</dd>
          <dt>휴대폰</dt>
          <dd>{{ u.phone_no }}</dd>
          <dt>회사 이메일</dt>
          <dd>{{ u.email }}</dd>
          <dt>가입일</dt>
          <dd>{{ ymd(u.reg_dt) }}</dd>
          <dt>최근 로그인</dt>
          <dd>{{ ymdhm(u.last_login_dt) || '-' }}</dd>
        </dl>
      </div>
      <div>
        <h3 style="margin: 0 0 8px; font-size: 15px">기업 정보</h3>
        <dl class="kv">
          <dt>회사</dt>
          <dd>{{ u.company_nm }}</dd>
          <dt>사업자등록번호</dt>
          <dd>{{ u.biz_no }}</dd>
          <dt>대표자</dt>
          <dd>{{ u.ceo_nm }}</dd>
          <dt>문의 건수</dt>
          <dd>{{ u.inquiry_cnt }}건</dd>
          <dt>구매(접수) 건수</dt>
          <dd>{{ u.buy_cnt }}건</dd>
        </dl>
      </div>
    </div>
    <template #foot><button class="btn primary" @click="u = null">닫기</button></template></Modal
  >
</template>
<script setup>
import { ref, onMounted } from 'vue';
import AgList from '@/components/AgList.vue';
import Modal from '@/components/Modal.vue';
import { api } from '@/api';
import { useAdmin } from '@/composables/admin';
import { BANDS, ymd, ymdhm } from '@/domain/format';
import { inqKindNm } from '@/domain/inquiry';
const { me } = useAdmin();
// 문의 내용 칸: 톤수 상향에서 문의했으면 기존 톤수를 앞에 붙임(구매한 회사는 예전 문의에만 있음)
const detail = r =>
  [
    r.from_band_no != null && '기존 ' + BANDS[r.from_band_no],
    r.buy_from_nm && '구매한 회사 ' + r.buy_from_nm,
    r.content
  ]
    .filter(Boolean)
    .join(' · ') || '-';
const cols = [
  { key: 'product_nm', label: '물질', nm: true },
  { key: 'cas_no', label: 'CAS' },
  { key: 'company', label: '회사명' },
  { key: 'buyer', label: '문의자' },
  { key: 'band_no', label: '톤수', v: r => BANDS[r.band_no] },
  { label: '문의 구분', v: r => inqKindNm(r.kind_cd) },
  { label: '문의 내용', v: detail },
  { key: 'reg_dt', label: '문의 일시' }
];
const list = ref([]),
  mine = ref(false),
  u = ref(null);
const flt = r => !mine.value || r.owner_admin_id === me.value.id;
async function user(r) {
  u.value = await api.getMemberDetail({ member_id: r.member_id });
}
onMounted(async () => {
  list.value = await api.listInquiries();
});
</script>
