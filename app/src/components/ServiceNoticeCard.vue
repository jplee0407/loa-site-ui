<!-- 서비스 중지 안내 카드 (FR-80): 안내 화면(/maintenance)과 관리자 미리보기가 함께 쓴다. 문구는 글자로만 보여 준다(v-html 안 씀) -->
<template>
  <div class="svc-card" id="svc-card">
    <div class="svc-ico" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="34"
        height="34"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path
          d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
        />
      </svg>
    </div>
    <p class="svc-kind">{{ KINDS[n.kind_cd] || '안내' }}</p>
    <h1 class="svc-title">{{ n.title }}</h1>
    <dl v-if="n.start_dt" class="svc-when">
      <dt>{{ n.kind_cd === 'MOVE' ? '작업 시간' : '중지 시간' }}</dt>
      <dd id="svc-period">{{ periodText(n) }}</dd>
    </dl>
    <p class="svc-body">{{ n.body }}</p>
    <p class="svc-contact">
      {{
        n.contact ||
        (seller ? '문의 ' + [seller.tel_no && 'Tel. ' + seller.tel_no, seller.email].filter(Boolean).join(' · ') : '')
      }}
    </p>
    <slot />
  </div>
</template>
<script setup>
import { KINDS, periodText } from '@/domain/serviceNotice';
defineProps({ n: { type: Object, required: true }, seller: { type: Object, default: null } });
</script>
<style scoped>
.svc-card {
  max-width: 560px;
  margin: 0 auto;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 40px 40px 32px;
  text-align: center;
  box-shadow: 0 12px 40px rgba(15, 23, 42, 0.08);
}
.svc-ico {
  width: 68px;
  height: 68px;
  margin: 0 auto 14px;
  border-radius: 50%;
  background: #eff4ff;
  color: #1e3a8a;
  display: grid;
  place-items: center;
}
.svc-kind {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: #2563eb;
  letter-spacing: 0.02em;
}
.svc-title {
  text-align: center;
  margin: 6px 0 18px;
  font-size: 24px;
  color: #0f172a;
}
.svc-when {
  display: inline-flex;
  gap: 10px;
  align-items: center;
  margin: 0 0 18px;
  padding: 10px 16px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.svc-when dt {
  font-size: 13px;
  color: #64748b;
}
.svc-when dd {
  margin: 0;
  font-weight: 700;
  color: #1e3a8a;
}
.svc-body {
  white-space: pre-line;
  line-height: 1.75;
  color: #334155;
  margin: 0 0 18px;
  text-align: left;
}
.svc-contact {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}
@media (max-width: 600px) {
  .svc-card {
    padding: 28px 20px 24px;
  }
  .svc-title {
    font-size: 20px;
  }
  .svc-when {
    display: block;
  }
}
</style>
