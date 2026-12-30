<!-- 관심물질 (FR-92): 검색창 위의 CAS 번호. 누르면 검색창에 이어 붙이고, ×로 삭제한다 -->
<template>
  <div v-if="isMember && favorites.length" class="favs" id="favs" :class="{ left }">
    <span class="favs-t"><span class="star" aria-hidden="true">★</span> 관심물질</span>
    <span v-for="f in favorites" :key="f.cas_no" class="fav" :title="f.name_ko || f.name_en"
      ><button
        type="button"
        class="fav-cas"
        :aria-label="f.cas_no + ' ' + f.name_ko + ' 검색어로 넣기'"
        @click="$emit('pick', f.cas_no)"
      >
        {{ f.cas_no }}</button
      ><button type="button" class="fav-x" :aria-label="f.cas_no + ' 관심물질 삭제'" @click="remove(f.cas_no)">
        ×
      </button></span
    >
  </div>
</template>
<script setup>
import { useFavorites } from '@/composables/favorites';
defineProps({ left: Boolean });
defineEmits(['pick']);
const { favorites, isMember, remove } = useFavorites();
</script>
<style scoped>
.favs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
  font-size: 13.5px;
}
.favs.left {
  justify-content: flex-start;
}
.favs-t {
  margin-right: 2px;
  color: var(--muted);
}
.star {
  color: #f59e0b;
}
.fav {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
}
.fav:hover {
  border-color: var(--navy);
}
.fav button {
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}
.fav-cas {
  padding: 5px 2px 5px 12px;
  color: var(--navy);
  font-weight: 600;
}
.fav-x {
  padding: 5px 10px 5px 6px;
  color: var(--muted);
}
.fav-x:hover {
  color: #b91c1c;
}
</style>
