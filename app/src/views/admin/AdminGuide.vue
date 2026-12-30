<!-- SCR-A-20 관리자 매뉴얼 (FR-93). 글은 content/adminGuide 에 있고 프로그램과 함께 배포한다. ?c=장 이름표 로 바로 연다 -->
<template>
  <h1>관리자 매뉴얼</h1>
  <div class="mn">
    <aside class="panel mn-toc" id="gd-toc">
      <input
        id="gd-find"
        v-model="typed"
        class="field"
        type="search"
        placeholder="매뉴얼에서 찾기 (예: 유효기간)"
        aria-label="매뉴얼에서 찾기"
      />
      <template v-if="typed.trim()">
        <p class="mn-g" id="gd-count">찾은 장 {{ found.length }}개</p>
        <button
          v-for="{ chapter, line } in found"
          :key="chapter.id"
          type="button"
          class="mn-hit"
          :class="{ on: chapter.id === openId }"
          @click="open(chapter.id)"
        >
          <b>{{ chapter.title }}</b><small>{{ line }}</small>
        </button>
      </template>
      <template v-else>
        <div v-for="g in groups" :key="g">
          <p class="mn-g">{{ g }}</p>
          <button
            v-for="c in CHAPTERS.filter(x => x.group === g)"
            :key="c.id"
            type="button"
            :data-c="c.id"
            :class="{ on: c.id === openId }"
            @click="open(c.id)"
          >
            {{ c.title }}<span v-if="isNewChapter(c)" class="new-tag">NEW</span>
          </button>
        </div>
        <button type="button" :data-c="RELEASE_ID" :class="{ on: openId === RELEASE_ID }" @click="open(RELEASE_ID)">
          버전 기록
        </button>
      </template>
    </aside>
    <div>
      <section v-if="recent.length" class="panel mn-recent" id="gd-recent">
        <b>최근 바뀐 내용</b>
        <button v-for="c in recent" :key="c.id" type="button" @click="open(c.id)">
          <span class="muted">{{ c.date.slice(5) }}</span><b>{{ c.title }}</b
          ><span>{{ c.change }}</span>
        </button>
      </section>
      <article v-if="cur" class="panel mn-body" id="gd-body">
        <header>
          <div>
            <p class="muted">{{ cur.group }}</p>
            <h2>{{ cur.title }}</h2>
            <p class="muted">{{ cur.date }} 갱신</p>
          </div>
          <router-link class="btn sm primary" id="gd-go" :to="'/admin/' + cur.path">이 화면 열기</router-link>
        </header>
        <GuideBody :text="cur.body" />
        <section class="mn-effect" id="gd-effect">
          <h3>구매자 화면에 미치는 영향</h3>
          <GuideTable
            v-if="cur.effects"
            :head="['관리자가 바꾼 것', '구매자 화면에서 보이는 곳', '바뀌는 때']"
            :rows="cur.effects"
          />
          <p v-else>{{ cur.noEffect }}</p>
        </section>
      </article>
      <article v-else class="panel mn-body" id="gd-release">
        <header>
          <div>
            <h2>버전 기록</h2>
            <p class="muted">지금 버전은 {{ RELEASES[0].ver }}입니다. 새 버전이 나오면 맨 위에 더해집니다.</p>
          </div>
        </header>
        <section v-for="r in RELEASES" :key="r.ver" class="mn-ver">
          <h3>
            {{ r.ver }} <small class="muted">{{ r.date }}</small>
          </h3>
          <ul>
            <li v-for="x in r.items" :key="x">{{ x }}</li>
          </ul>
        </section>
      </article>
    </div>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import GuideBody from '@/components/GuideBody.vue';
import GuideTable from '@/components/GuideTable.vue';
import { CHAPTERS, RELEASE_ID } from '@/content/adminGuide';
import { RELEASES } from '@/content/release';
import { findChapters, isRecent } from '@/domain/adminGuide';
import { localYmd } from '@/domain/format';
import { isNewChapter, loadGuideReads, markChapterRead } from '@/composables/guideReads';
const route = useRoute(),
  router = useRouter(),
  home = route.path;
const groups = [...new Set(CHAPTERS.map(c => c.group))],
  recent = CHAPTERS.filter(c => isRecent(c, localYmd(new Date())));
const typed = ref(''),
  openId = ref(CHAPTERS[0].id);
const found = computed(() => findChapters(CHAPTERS, typed.value));
const cur = computed(() => CHAPTERS.find(c => c.id === openId.value));
const open = id => router.replace({ path: home, query: { c: id } });
async function show(id) {
  openId.value = id === RELEASE_ID || CHAPTERS.some(c => c.id === id) ? id : CHAPTERS[0].id;
  window.scrollTo({ top: 0 });
  await loadGuideReads();
  if (cur.value) markChapterRead(cur.value);
}
watch(
  () => route.fullPath,
  () => {
    if (route.path === home) show(route.query.c || openId.value);
  },
  { immediate: true }
);
</script>
<style scoped>
.mn {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.mn-toc {
  position: sticky;
  top: 12px;
  max-height: calc(100vh - 90px);
  padding: 14px;
  overflow-y: auto;
}
.mn-toc .field {
  width: 100%;
  box-sizing: border-box;
}
.mn-g {
  margin: 14px 0 4px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--muted);
}
.mn-toc button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.mn-toc button:hover {
  background: #f1f5f9;
}
.mn-toc button.on {
  background: var(--tint);
  color: var(--navy);
  font-weight: 700;
}
.mn-toc .new-tag {
  margin-left: auto;
}
.mn-toc .mn-hit {
  display: block;
}
.mn-hit small {
  display: block;
  overflow: hidden;
  color: var(--muted);
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mn-recent {
  display: grid;
  gap: 4px;
  margin-bottom: 12px;
  padding: 12px 18px;
}
.mn-recent button {
  display: flex;
  gap: 12px;
  padding: 3px 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.mn-recent button b {
  flex: none;
  color: var(--navy);
}
.mn-body {
  padding: 20px 26px 28px;
}
.mn-body header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.mn-body header p {
  margin: 0;
  font-size: 12.5px;
}
.mn-body h2 {
  margin: 2px 0 4px;
  font-size: 20px !important;
}
.mn-effect {
  margin-top: 26px;
  padding: 16px 20px 6px;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  background: #eff6ff;
  font-size: 14px;
}
.mn-effect h3 {
  margin: 0 0 8px;
  color: #1d4ed8;
  font-size: 16px;
}
.mn-effect p {
  margin: 0 0 12px;
}
.mn-effect :deep(td) {
  background: #fff;
}
.mn-ver h3 {
  margin: 18px 0 6px;
  font-size: 16px;
}
.mn-ver ul {
  margin: 0;
  padding-left: 20px;
  font-size: 14px;
  line-height: 1.8;
}
</style>
