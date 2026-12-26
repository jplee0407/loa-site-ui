<template>
  <section class="page">
    <div class="wrap">
      <h1>공지사항</h1>
      <article v-if="n" class="article" id="art">
        <h2>{{ n.title }} <span v-if="n.is_new" class="new-badge">New</span></h2>
        <div class="meta">
          <span>작성일 {{ ymd(n.reg_dt) }}</span
          ><span>공개 대상 {{ n.target_cd === 'MEMBER' ? '회원' : '전체' }}</span>
        </div>
        <div class="text">
          <p style="white-space: pre-line">{{ n.content }}</p>
          <template v-if="n.files.length"
            ><p style="font-weight: 700; margin: 20px 0 0">첨부파일</p>
            <ul class="att">
              <li v-for="f in n.files" :key="f.file_id">
                <FileLink :file="f">📎 {{ f.file_nm }}</FileLink
                ><small> {{ Math.round(f.file_size / 1024) }}KB</small>
              </li>
            </ul></template
          >
        </div>
      </article>
      <div v-else-if="loaded" class="empty">삭제되었거나 공개가 종료된 공지입니다.</div>
      <ul v-if="n" class="pager" id="pager">
        <li>
          <span>이전글</span
          ><router-link v-if="n.next" :to="'/notices/' + n.next.notice_id">{{ n.next.title }}</router-link
          ><template v-else>이전 글이 없습니다.</template>
        </li>
        <li>
          <span>다음글</span
          ><router-link v-if="n.prev" :to="'/notices/' + n.prev.notice_id">{{ n.prev.title }}</router-link
          ><template v-else>다음 글이 없습니다.</template>
        </li>
      </ul>
      <p class="btn-row"><router-link class="btn" to="/notices">목록</router-link></p>
    </div>
  </section>
</template>
<script setup>
import FileLink from '@/components/FileLink.vue';
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '@/api';
import { ymd } from '@/domain/format';
import { setPageSeo, absUrl, ORG_LD } from '@/seo';
const route = useRoute();
const n = ref(null),
  loaded = ref(false);
watch(
  () => route.params.id,
  async id => {
    if (!id) return;
    n.value = await api.getNotice({ notice_id: id });
    loaded.value = true;
    const x = n.value;
    if (!x) {
      setPageSeo({ title: '공지를 찾을 수 없습니다', index: false });
      return;
    }
    const path = '/notices/' + x.notice_id,
      desc = String(x.content || '')
        .replace(/\s+/g, ' ')
        .slice(0, 150);
    setPageSeo({
      title: x.title,
      description: desc,
      index: x.target_cd === 'ALL',
      path,
      type: 'article',
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: x.title,
          description: desc,
          datePublished: x.reg_dt,
          inLanguage: 'ko-KR',
          url: absUrl(path) || undefined,
          publisher: ORG_LD
        }
      ]
    });
  },
  { immediate: true }
);
</script>
