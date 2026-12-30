// 관리자 매뉴얼에서 내가 읽은 장 (FR-93). 바뀐 장을 아직 읽지 않았으면 메뉴에 NEW 를 띄운다
import { computed, ref } from 'vue';
import { api } from '@/api';
import { CHAPTERS } from '@/content/adminGuide';
import { isUnread } from '@/domain/adminGuide';
import { localYmd } from '@/domain/format';

const reads = ref(null); // 읽기 전에는 null: NEW 가 잠깐 떴다 사라지지 않게 한다
const keep = list => (reads.value = Object.fromEntries(list.map(r => [r.chapter_cd, r.read_ver])));

export const isNewChapter = chapter => !!reads.value && isUnread(chapter, reads.value, localYmd(new Date()));
export const hasNewChapter = computed(() => CHAPTERS.some(isNewChapter));
export const loadGuideReads = async () => {
  try {
    keep(await api.listGuideReads());
  } catch (e) {
    reads.value = null; // 표시만 하지 않고 매뉴얼은 그대로 쓴다
  }
};
export async function markChapterRead(chapter) {
  if (!isNewChapter(chapter)) return;
  try {
    keep(await api.markGuideRead({ chapter_cd: chapter.id, read_ver: chapter.ver }));
  } catch (e) {
    /* 다음에 열 때 다시 남긴다 */
  }
}
