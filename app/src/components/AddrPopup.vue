<!-- SCR-M-02-1 주소 검색 팝업. 테스트 단계: 도로명주소 API 대신 예시 주소 (API 연동은 테스트 범위 밖, FR-57) -->
<template>
  <Modal title="주소 검색" wide @close="$emit('close')">
    <form id="aq" class="inline" @submit.prevent="kw2 = kw">
      <input
        class="field"
        id="akw"
        v-model="kw"
        placeholder="도로명, 건물명, 지번 (예: 서초대로 350, 판교역로)"
        autofocus
      /><button class="btn primary">검색</button>
    </form>
    <TestNote style="margin: 6px 0 10px"
      >도로명주소 검색 대신 예시 결과를 보여 줍니다. 운영에서는 행정안전부 도로명주소 API로 검색합니다.</TestNote
    >
    <div id="ares">
      <div class="grid-wrap">
        <table class="grid">
          <thead>
            <tr>
              <th>우편번호</th>
              <th>도로명주소 / 지번주소</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in list" :key="a.zip + a.road">
              <td>{{ a.zip }}</td>
              <td class="wrap">
                <b>{{ a.road }}</b> <span class="muted">{{ a.ref }}</span><br /><small class="muted"
                  >[지번] {{ a.jibun }}</small
                >
              </td>
              <td><button class="btn sm primary" type="button" @click="$emit('pick', a)">선택</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #foot><button class="btn ghost" @click="$emit('close')">닫기</button></template>
  </Modal>
</template>
<script setup>
import { ref, computed } from 'vue';
import TestNote from './TestNote.vue';
import Modal from './Modal.vue';
defineEmits(['close', 'pick']);
const ADDR = [
  // road = 도로명주소(API roadAddrPart1), ref = 참고항목(roadAddrPart2: 동·건물명). 저장할 때 참고항목은 상세주소 뒤에 붙인다(도로명주소 표기 기준, FR-57)
  {
    zip: '06631',
    road: '서울특별시 서초구 서초대로 350',
    ref: '(서초동, 동아빌라트)',
    jibun: '서울특별시 서초구 서초동 1579-1'
  },
  { zip: '06632', road: '서울특별시 서초구 서초대로 342', ref: '(서초동)', jibun: '서울특별시 서초구 서초동 1577-3' },
  {
    zip: '13487',
    road: '경기도 성남시 분당구 판교역로 166',
    ref: '(백현동)',
    jibun: '경기도 성남시 분당구 백현동 532'
  },
  { zip: '44776', road: '울산광역시 남구 산업로 ○○', ref: '(예시)', jibun: '울산광역시 남구 ○○동 ○○' },
  { zip: '59629', road: '전라남도 여수시 여수산단로 ○○', ref: '(예시)', jibun: '전라남도 여수시 ○○동 ○○' }
];
const kw = ref(''),
  kw2 = ref('');
const list = computed(() => {
  const q = kw2.value.replace(/\s/g, '');
  const l = ADDR.filter(a => !q || (a.road + a.ref + a.jibun).replace(/\s/g, '').includes(q));
  return l.length ? l : ADDR;
});
</script>
