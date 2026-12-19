<template>
  <section class="hero with-guide">
    <div class="wrap">
      <h1>LOA 참조권 구매</h1>
      <p class="lead">화평법 등록에 필요한 LOA 참조권을 물질별로 찾아보세요.</p>
      <SearchForm />
    </div>
  </section>
  <section class="guide" aria-labelledby="g">
    <div class="wrap">
      <h2 id="g" style="position:absolute;left:-9999px">이용 절차</h2>
      <ol class="steps">
        <li><h2>물질 검색</h2><p>CAS 번호나 물질명으로 LOA 참조권이 있는 물질을 찾습니다.</p></li>
        <li><h2>톤수 선택 · 견적서 발급</h2><p>로그인 후 등록 톤수 구간을 고르면 금액을 확인하고 견적서를 받을 수 있습니다.</p></li>
        <li><h2>참조권 구매신청서 작성 · 날인본 업로드</h2><p>참조권 구매신청서를 내려받아 날인한 뒤 업로드하면 담당자가 연락드립니다.</p></li>
      </ol>
      <p class="guide-more"><router-link to="/guide/loa">LOA 참조권이란?</router-link><router-link to="/guide/k-reach">화평법 공동제출과 참조권</router-link><router-link to="/guide/process">구매 절차 자세히</router-link><router-link to="/guide/faq">자주 묻는 질문</router-link></p>
    </div>
  </section>
  <NoticePopups />
</template>
<style scoped>.guide-more{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;margin:18px 0 0;font-size:14px}.guide-more a{color:#1d4ed8;text-decoration:none}.guide-more a:hover{text-decoration:underline}</style>
<script setup>import SearchForm from '@/components/SearchForm.vue'; import NoticePopups from '@/components/NoticePopups.vue';</script>
