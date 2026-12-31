// 관리자 탭 (FR-77, docs/screens/SCR-A-00.md): 연 화면을 최대 7개 탭으로 두고, 탭·메뉴·뒤로가기로 돌아오면 보던 상태를 유지한다.
// 화면 안 링크·저장 후 이동은 지금처럼 새로 읽는다(세대 번호 gen을 올려 새로 마운트). 화면(브라우저)만의 기능이라 서버 작업 없음.
import { reactive, computed, onActivated, onDeactivated, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import { toast } from '@/composables/ui';
export const MAX_TABS = 7;
const SS = 'loa.admin.tabs';
export const LEAVE_MSG = '저장하지 않은 내용이 사라집니다.';
const st = reactive({ tabs: [], seq: 0, cur: '' }); // tabs: [{ path, title, sub, tip, gen, seq }]
const dirty = new Map(); // path → () => boolean
const scrolls = new Map(); // path → 창 스크롤 위치
let restoreNext = false,
  lastRestored = '';
function save() {
  try {
    sessionStorage.setItem(
      SS,
      JSON.stringify({
        tabs: st.tabs.map(({ path, title, sub, tip, seq }) => ({ path, title, sub, tip, seq })),
        seq: st.seq
      })
    );
  } catch (e) {}
}
(function load() {
  try {
    const v = JSON.parse(sessionStorage.getItem(SS));
    if (v && Array.isArray(v.tabs)) {
      st.tabs = v.tabs.slice(0, MAX_TABS).map(t => ({ ...t, gen: 0 }));
      st.seq = v.seq || 0;
    }
  } catch (e) {}
})();
if (typeof window !== 'undefined')
  window.addEventListener('popstate', () => {
    restoreNext = true;
  }); // 브라우저 뒤로·앞으로 = 상태 복원

export const tabs = computed(() => st.tabs);
// KeepAlive include 에 쓰는 이름: 탭 경로 + 세대. 목록에서 빠지면 KeepAlive가 그 화면을 버린다
export const nameOf = t => 'tab:' + t.path + '#' + t.gen;
export const cacheNames = computed(() => st.tabs.map(nameOf));
export const tabOf = path => st.tabs.find(t => t.path === path);
export const isDirty = path => {
  const f = dirty.get(path);
  try {
    return !!(f && f());
  } catch (e) {
    return false;
  }
};
const labelOf = t => (t.sub ? t.title + ' ' + t.sub : t.title);

// 탭·왼쪽 메뉴를 누를 때: 다음 이동은 보던 상태를 되살린다
export function markRestore() {
  restoreNext = true;
}
export function rememberScroll(path) {
  if (path) scrolls.set(path, window.scrollY);
}
export function savedScroll(path) {
  return scrolls.get(path) || 0;
}

// 관리자 화면으로 이동이 끝난 뒤(router.afterEach) 부른다. 반환: 상태를 되살렸는지(true면 스크롤 복원)
export function onAdminRoute(to, from, replaced) {
  const path = to.path,
    restore = restoreNext;
  restoreNext = false;
  let t = tabOf(path),
    restored = false;
  if (t) {
    // 이미 있는 탭: 탭·메뉴·뒤로가기면 그대로, 화면 안 링크면 새로 읽음(저장 안 한 내용이 있으면 새로 읽지 않음)
    if (restore || isDirty(path) || path === st.cur) restored = restore;
    else {
      t.gen++;
      scrolls.delete(path);
    }
  } else {
    const prev = replaced && from && tabOf(from.path); // 같은 화면이 주소만 바꾼 경우(새 상품 저장 → /admin/products/5): 그 탭 자리를 이어 받음
    t = { path, title: to.meta.title || '관리자', sub: '', gen: 0, seq: ++st.seq };
    if (prev && prev.path !== path) {
      st.tabs.splice(st.tabs.indexOf(prev), 1, t);
      dirty.delete(prev.path);
    } else {
      st.tabs.push(t);
      autoClose(path);
    }
  }
  st.cur = path;
  save();
  lastRestored = restored && path !== (from && from.path) ? path : '';
}
// 방금 탭을 되살렸으면 그 화면의 예전 스크롤 위치(라우터 scrollBehavior가 씀), 아니면 null
export function restoredScroll(path) {
  return lastRestored === path ? savedScroll(path) : null;
}
// 7개를 넘으면 가장 먼저 연 탭을 닫는다. 지금 탭·저장 안 한 탭은 건너뜀
function autoClose(keep) {
  while (st.tabs.length > MAX_TABS) {
    const old = st.tabs.filter(t => t.path !== keep && !isDirty(t.path)).sort((a, b) => a.seq - b.seq)[0];
    if (!old) break;
    drop(old.path);
    toast("'" + labelOf(old) + "' 탭을 닫았습니다(탭은 " + MAX_TABS + '개까지 열 수 있습니다).');
  }
}
function drop(path) {
  const i = st.tabs.findIndex(t => t.path === path);
  if (i >= 0) st.tabs.splice(i, 1);
  dirty.delete(path);
  scrolls.delete(path);
  save();
}
// [×] 닫기. 반환: 다음에 갈 주소(지금 탭을 닫았을 때), 없으면 null. 취소하면 false
export function closeTab(path) {
  if (isDirty(path) && !confirm(LEAVE_MSG + ' 탭을 닫을까요?')) return false;
  const i = st.tabs.findIndex(t => t.path === path);
  if (i < 0) return null;
  drop(path);
  if (path !== st.cur) return null;
  const next = st.tabs[i] || st.tabs[i - 1];
  return next ? next.path : '/admin/dashboard';
}
// [새로고침]: 지금 탭만 새로 마운트. 취소하면 false
export function refreshTab(path) {
  if (isDirty(path) && !confirm(LEAVE_MSG + ' 새로 읽을까요?')) return false;
  const t = tabOf(path);
  if (!t) return false;
  t.gen++;
  dirty.delete(path);
  scrolls.delete(path);
  return true;
}
export function clearTabs() {
  st.tabs = [];
  st.cur = '';
  dirty.clear();
  scrolls.clear();
  try {
    sessionStorage.removeItem(SS);
  } catch (e) {}
}

// ---- 화면에서 쓰는 것
// 상세 화면의 탭 이름 뒤에 붙일 말(문서번호·CAS 번호). title: 탭에서만 쓰는 짧은 화면 이름, tip: 마우스를 올리면 보이는 전체 이름
export function useTabTitle() {
  const path = useRoute().path;
  return (sub, { title = '', tip = '' } = {}) => {
    const t = tabOf(path);
    if (t) {
      t.sub = String(sub || '');
      if (title) t.title = title;
      t.tip = tip;
      save();
    }
  };
}
// 저장하지 않은 내용 알리기: 닫기·자동 닫기·새로고침에서 확인. 숨은 탭일 때도 판단에 쓰인다
export function useDirty(fn) {
  const path = useRoute().path;
  dirty.set(path, fn);
  onUnmounted(() => {
    if (dirty.get(path) === fn) dirty.delete(path);
  });
}
// 화면이 보일 때만 창(window)에 이벤트를 붙인다(숨은 탭의 단축키가 다른 탭에 영향을 주지 않도록)
export function useWindowEvent(type, fn) {
  let on = false;
  const add = () => {
      if (!on) {
        window.addEventListener(type, fn);
        on = true;
      }
    },
    rm = () => {
      if (on) {
        window.removeEventListener(type, fn);
        on = false;
      }
    };
  add();
  onActivated(add);
  onDeactivated(rm);
  onUnmounted(rm);
}
