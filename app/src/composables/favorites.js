// 로그인한 회원의 관심물질. 검색창과 검색 결과가 같은 목록을 본다 (FR-92)
import { computed, ref, watch } from 'vue';
import { api } from '@/api';
import { auth } from './session';
import { run } from './ui';

const favorites = ref([]);
let owner = null; // 목록을 읽은 회원
const memberId = () => (auth.user && auth.user.type === 'MEMBER' ? auth.user.id : null);

async function load() {
  const id = memberId();
  if (id === owner) return;
  owner = id;
  favorites.value = [];
  if (!id) return;
  try {
    const list = await api.listFavorites();
    if (owner === id) favorites.value = list;
  } catch {
    owner = null; // 검색은 그대로 쓸 수 있게 하고, 다음 화면에서 다시 읽는다
  }
}
export function useFavorites() {
  watch(memberId, load, { immediate: true });
  const has = cas => favorites.value.some(f => f.cas_no === cas);
  const remove = async cas => (favorites.value = await run(() => api.removeFavorite({ cas_no: cas })));
  const add = async cas => (favorites.value = await run(() => api.addFavorite({ cas_no: cas })));
  return {
    favorites,
    isMember: computed(() => !!memberId()),
    has,
    remove,
    toggle: cas => (has(cas) ? remove : add)(cas)
  };
}
