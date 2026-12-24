<!-- SCR-M-02-1 주소 검색 창 (FR-57). 노트북·운영 서버는 행정안전부 도로명주소 검색, 테스트 사이트는 예시 주소 -->
<template>
  <Modal title="주소 검색" wide @close="$emit('close')">
    <form id="aq" class="inline aq" @submit.prevent="search(1)">
      <input
        class="field"
        id="akw"
        v-model="keyword"
        placeholder="도로명, 건물명, 지번 (예: 판교역로 166)"
        aria-label="주소 검색어"
        maxlength="40"
        autofocus
      /><button class="btn primary" :disabled="busy">검색</button>
    </form>
    <TestNote v-if="!usesServer()" style="margin: 6px 0 10px">도로명주소 검색 대신 예시 주소를 보여 줍니다.</TestNote>
    <div id="ares" aria-live="polite">
      <p v-if="message" class="a-msg">{{ message }}</p>
      <template v-else-if="found">
        <p class="a-cnt">
          검색 결과 <b>{{ num(found.total) }}</b>건
        </p>
        <ul class="a-list">
          <li v-for="a in found.list" :key="a.zip + a.road + a.jibun">
            <button type="button" @click="$emit('pick', a)">
              <span class="a-zip">{{ a.zip }}</span>
              <span class="a-txt"
                ><b>{{ a.road }}</b> <span class="muted">{{ a.ref }}</span><small class="muted"
                  >지번 {{ a.jibun }}</small
                ></span
              >
            </button>
          </li>
        </ul>
        <nav v-if="pages > 1" class="a-pager" aria-label="검색 결과 쪽">
          <button
            class="btn sm ghost"
            type="button"
            :disabled="found.page <= 1 || busy"
            @click="search(found.page - 1)"
          >
            이전</button
          ><span>{{ found.page }} / {{ num(pages) }}</span
          ><button
            class="btn sm ghost"
            type="button"
            :disabled="found.page >= pages || busy"
            @click="search(found.page + 1)"
          >
            다음
          </button>
        </nav>
      </template>
      <p v-else class="a-msg">도로명이나 건물명 뒤에 번호까지 입력하면 빨리 찾을 수 있습니다.</p>
    </div>
    <form v-if="typing" id="a-manual" class="a-manual" @submit.prevent="pickTyped">
      <input class="field" v-model.trim="typed.zip" inputmode="numeric" maxlength="5" placeholder="우편번호" /><input
        class="field"
        v-model.trim="typed.road"
        maxlength="100"
        placeholder="도로명주소"
      /><button class="btn" :disabled="!/^\d{5}$/.test(typed.zip) || !typed.road">입력</button>
    </form>
    <template #foot
      ><button v-if="!typing" class="btn ghost a-typing" type="button" @click="typing = true">주소 직접 입력</button
      ><button class="btn ghost" type="button" @click="$emit('close')">닫기</button></template
    >
  </Modal>
</template>
<script setup>
import { ref, reactive, computed } from 'vue';
import TestNote from './TestNote.vue';
import Modal from './Modal.vue';
import { api } from '@/api';
import { errMsg } from '@/composables/ui';
import { num } from '@/domain/format';
import { usesServer } from '@/config';
const emit = defineEmits(['close', 'pick']);
const keyword = ref(''),
  found = ref(null), // { total, page, size, list: [{ zip, road, ref, jibun }] }
  message = ref(''),
  busy = ref(false),
  typing = ref(false), // 주소 직접 입력
  typed = reactive({ zip: '', road: '' });
const pages = computed(() => Math.ceil(found.value.total / found.value.size));
let searched = ''; // 쪽을 넘길 때는 입력칸을 고쳤어도 처음 찾은 말로
async function search(page) {
  if (page === 1) searched = keyword.value.trim();
  busy.value = true;
  message.value = '';
  try {
    found.value = await api.searchAddress({ q: searched, page });
    if (!found.value.total) message.value = '검색 결과가 없습니다. 검색어를 확인해 주세요.';
  } catch (e) {
    message.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
const pickTyped = () => emit('pick', { ...typed, ref: '', jibun: '' });
</script>
<style scoped>
.aq .field {
  flex: 1;
}
.a-msg {
  margin: 18px 0;
  text-align: center;
  color: var(--muted);
}
.a-cnt {
  margin: 14px 0 6px;
  font-size: 13.5px;
}
.a-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}
.a-list button {
  display: flex;
  gap: 14px;
  width: 100%;
  padding: 11px 8px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.a-list button:hover,
.a-list button:focus-visible {
  background: var(--tint);
}
.a-zip {
  color: var(--navy);
  font-weight: 700;
}
.a-txt small {
  display: block;
  margin-top: 2px;
}
.a-pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  margin-top: 14px;
}
.a-manual {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding: 12px;
  border-radius: 10px;
  background: var(--tint);
}
.a-manual .field:first-child {
  width: 100px;
}
.a-manual .field:nth-child(2) {
  flex: 1 1 200px;
}
.a-typing {
  margin-right: auto;
}
</style>
