<template>
  <section class="page guide-page">
    <div class="wrap">
      <nav class="guide-tabs" aria-label="이용 안내">
        <router-link v-for="x in GUIDES" :key="x.slug" :to="'/guide/' + x.slug" :class="{ on: x.slug === g.slug }">{{
          x.nav
        }}</router-link>
      </nav>
      <article class="article guide-art">
        <h1>{{ g.title }}</h1>
        <div class="text">
          <template v-for="(b, i) in g.body || []" :key="i">
            <h2 v-if="b[0] === 'h2'">{{ b[1] }}</h2>
            <p v-else-if="b[0] === 'p'">{{ b[1] }}</p>
            <ul v-else-if="b[0] === 'ul'">
              <li v-for="t in b[1]" :key="t">{{ t }}</li>
            </ul>
            <ol v-else-if="b[0] === 'ol'" class="guide-steps">
              <li v-for="t in b[1]" :key="t">
                <b>{{ t.split(' — ')[0] }}</b><span v-if="t.includes(' — ')">
                  — {{ t.split(' — ').slice(1).join(' — ') }}</span
                >
              </li>
            </ol>
            <template v-else-if="b[0] === 'steps'">
              <ol class="flow" aria-label="구매 절차 한눈에 보기">
                <li v-for="(x, k) in b[1]" :key="k">
                  <span class="fn">{{ k + 1 }}</span>{{ x.t }}
                </li>
              </ol>
              <template v-for="(x, k) in b[1]" :key="'s' + k">
                <h2 v-if="x.phase" class="phase">{{ x.phase }}</h2>
                <section class="pstep" :class="{ staff: x.who === '담당자' || x.who === '협의체 대표자' }">
                  <span class="pnum" aria-hidden="true">{{ k + 1 }}</span>
                  <div class="pbody">
                    <h3>
                      {{ k + 1 }}단계. {{ x.t }} <span class="who">{{ x.who }}</span>
                    </h3>
                    <p>{{ x.d }}</p>
                    <p v-if="x.note" class="pnote">{{ x.note }}</p>
                  </div>
                </section>
              </template>
            </template>
            <table v-else-if="b[0] === 'table'" class="guide-table">
              <thead>
                <tr>
                  <th v-for="h in b[1][0]" :key="h">{{ h }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in b[1].slice(1)" :key="r[0]">
                  <td v-for="c in r" :key="c">{{ c }}</td>
                </tr>
              </tbody>
            </table>
          </template>
          <div v-if="g.faq" class="faq">
            <section v-for="(q, i) in g.faq" :key="i" class="faq-item">
              <h2>{{ q[0] }}</h2>
              <p>{{ withTeamMail(q[1]) }}</p>
            </section>
          </div>
        </div>
        <div class="guide-cta">
          <router-link class="btn primary" to="/">물질 검색하기</router-link
          ><router-link v-if="g.slug !== 'process'" class="btn" to="/guide/process">구매 절차 보기</router-link>
        </div>
      </article>
    </div>
  </section>
</template>
<script setup>
import { computed, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { GUIDES, guideBySlug } from '@/content/guide';
import { withTeamMail } from '@/composables/teamMail';
import { setPageSeo, absUrl, ORG_LD } from '@/seo';
const route = useRoute();
const g = computed(() => guideBySlug(route.params.slug) || GUIDES[0]);
// 화면 제목·설명·구조화 데이터(FAQPage / Article) — 검색엔진과 AI 검색이 내용을 정확히 읽도록
watchEffect(() => {
  const x = g.value,
    path = '/guide/' + x.slug;
  const ld = x.faq
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: x.faq.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: withTeamMail(a) }
        }))
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: x.title,
        description: x.desc,
        inLanguage: 'ko-KR',
        url: absUrl(path) || undefined,
        author: ORG_LD,
        publisher: ORG_LD
      };
  setPageSeo({ title: x.title, description: x.desc, index: true, path, jsonld: [ld], type: 'article' });
});
</script>
<style scoped>
.guide-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 18px;
}
.guide-tabs a {
  padding: 7px 14px;
  border: 1px solid #d6dbe4;
  border-radius: 999px;
  font-size: 14px;
  color: #334155;
  text-decoration: none;
  background: #fff;
}
.guide-tabs a.on {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.guide-art h1 {
  font-size: 26px;
  margin: 0 0 14px;
}
.guide-art .text h2 {
  font-size: 18px;
  margin: 26px 0 8px;
}
.guide-art .text p,
.guide-art .text li {
  line-height: 1.75;
  color: #1f2937;
}
.guide-art .text ul,
.guide-art .text ol {
  padding-left: 22px;
}
.guide-steps li {
  margin: 0 0 10px;
}
.guide-table {
  border-collapse: collapse;
  width: 100%;
  max-width: 640px;
  margin: 8px 0 4px;
  font-size: 14px;
}
.guide-table th,
.guide-table td {
  border: 1px solid #e2e8f0;
  padding: 8px 12px;
  text-align: left;
}
.guide-table th {
  background: #f1f5f9;
}
.faq-item {
  border-bottom: 1px solid #e5e7eb;
  padding: 0 0 12px;
}
.guide-art .text .faq-item h2 {
  margin: 14px 0 6px;
}
.guide-art .text .faq-item p {
  margin: 0;
}
.faq-item h2::before {
  content: 'Q. ';
  color: #1d4ed8;
}
/* 구매 절차: 위에 한 줄 요약, 아래 단계 카드(세로 연결선) */
.flow {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 0;
  padding: 12px 14px !important;
  margin: 4px 0 8px;
  background: #f1f5f9;
  border-radius: 10px;
  font-size: 14px;
}
.flow li {
  display: flex;
  align-items: center;
  color: #1f2937;
  line-height: 1.4 !important;
}
.flow li:not(:last-child)::after {
  content: '→';
  margin: 0 10px;
  color: #94a3b8;
}
.flow .fn {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #1d4ed8;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  margin-right: 5px;
}
.guide-art .text h2.phase {
  font-size: 15px;
  color: #1d4ed8;
  margin: 18px 0 8px;
  padding-bottom: 6px;
  border-bottom: 2px solid #dbe4f3;
}
.pstep {
  position: relative;
  display: flex;
  gap: 14px;
  padding: 0 0 10px;
}
.pstep:not(:last-of-type)::before {
  content: '';
  position: absolute;
  left: 15px;
  top: 34px;
  bottom: -2px;
  width: 2px;
  background: #dbe4f3;
}
.pnum {
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #1d4ed8;
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 15px;
}
.pstep.staff .pnum {
  background: #64748b;
}
.pbody {
  flex: 1;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 9px 16px;
  background: #fff;
}
.pbody h3 {
  margin: 0 0 2px;
  font-size: 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.pbody .who {
  font-size: 12px;
  font-weight: 600;
  color: #1d4ed8;
  background: #eff4ff;
  border-radius: 999px;
  padding: 2px 9px;
}
.pstep.staff .who {
  color: #475569;
  background: #f1f5f9;
}
.guide-art .text .pbody p {
  margin: 0;
}
.guide-art .text .pbody .pnote {
  margin-top: 3px;
  font-size: 13.5px;
  color: #475569;
}
.pnote::before {
  content: '※ ';
}
.guide-cta {
  display: flex;
  gap: 8px;
  margin: 28px 0 0;
}
</style>
