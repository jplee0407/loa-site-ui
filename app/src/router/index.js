import { browserIsPhone } from '@/domain/device';
import { createRouter, createWebHistory } from 'vue-router';
import { applyRouteSeo } from '@/seo';
import { api } from '@/api';
import { useBusyCursor } from '@/composables/busyCursor';
import { setLoginArea } from '@/api/area';
import BuyerLayout from '@/layouts/BuyerLayout.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { loadAdminNotice, loadServiceNotice } from '@/composables/serviceNotice';
import { auth } from '@/composables/session';
import { recordVisit } from '@/composables/visit';
import { onAdminRoute, clearTabs, rememberScroll, restoredScroll } from '@/composables/adminTabs';
import { TEST_PAGES } from './testPages';
import { canLead } from '@/domain/permission';
const Todo = () => import('@/views/Todo.vue');
// 화면 ID는 요구사항 분석서 7장(SCR-xx)과 같다
// 순서는 준비(기준정보, 상품) → 판매 업무 → 고객, 맨 아래에 시스템과 매뉴얼 (2027-01-01 상무)
// 항목의 네 번째 값이 true면 시스템관리자에게만 보인다 (FR-94)
export const ADMIN_MENU = [
  { key: 'home', group: '대시보드', link: true, items: [['dashboard', 'SCR-A-15', '대시보드']] }, // 로그인 후 첫 화면 (FR-76)
  {
    key: 'base',
    group: '기준정보 관리',
    items: [
      ['fx', 'SCR-A-14', '환율 설정'],
      ['quote-setting', 'SCR-A-12', '견적서 양식'],
      ['forms', 'SCR-A-08', '참조권 신청서 양식'],
      ['seller', 'SCR-A-13', '판매자 정보'],
      ['substances', 'SCR-A-19', '기존화학물질 등록']
    ]
  },
  {
    key: 'prod',
    group: '상품 관리',
    items: [
      ['products', 'SCR-A-04', '상품 목록'],
      ['product-new', 'SCR-A-04-1', '개별 상품 등록'],
      ['product-excel', 'SCR-A-04-2', '엑셀 일괄 등록']
    ]
  },
  {
    key: 'buy',
    group: '판매 관리',
    items: [
      ['inquiries', 'SCR-A-05', '판매문의 이력'],
      ['quotes', 'SCR-A-03', '견적서 발급이력'],
      ['requests', 'SCR-A-02', '신청서 접수이력'],
      ['manual-quotes', 'SCR-A-18', '견적·신청서 수기발급'],
      ['mails', 'SCR-A-09', '업무메일 이력']
    ]
  },
  {
    key: 'ops',
    group: '고객 관리',
    items: [
      ['members', 'SCR-A-06', '회원 목록'],
      ['notices', 'SCR-A-07', '공지사항'],
      ['traffic', 'SCR-A-17', '유입 통계']
    ]
  },
  {
    key: 'sys',
    group: '시스템 관리',
    items: [
      ['admins', 'SCR-A-10', '관리자 계정'],
      ['sys-mails', 'SCR-A-09-1', '시스템 메일 이력'],
      ['audit', 'SCR-A-11', '감사로그'],
      ['retention', 'SCR-A-21', '보관정보 삭제', true]
    ]
  },
  { key: 'help', group: '관리자 매뉴얼', link: true, items: [['guide', 'SCR-A-20', '관리자 매뉴얼']] }
];
const V = {
  dashboard: 'Dashboard',
  requests: 'Requests',
  quotes: 'QuotesAdmin',
  'manual-quotes': 'ManualQuotes',
  inquiries: 'Inquiries',
  products: 'Products',
  'product-new': 'ProductEdit',
  'product-excel': 'ProductExcel',
  substances: 'Substances',
  members: 'Members',
  notices: 'NoticesAdmin',
  forms: 'Forms',
  'quote-setting': 'QuoteSetting',
  fx: 'Fx',
  seller: 'Seller',
  mails: 'Mails',
  'sys-mails': 'Mails',
  admins: 'Admins',
  audit: 'Audit',
  traffic: 'Traffic',
  retention: 'Retention',
  guide: 'AdminGuide'
};
const views = import.meta.glob('@/views/admin/*.vue');
const view = n => views['/src/views/admin/' + n + '.vue'];
const adminChildren = ADMIN_MENU.flatMap(g => g.items)
  .map(([path, id, title, system]) => ({
    path,
    name: 'a-' + path,
    meta: { id, title, system },
    component: view(V[path]) || Todo
  }))
  .concat([
    {
      path: 'requests/:id',
      meta: { id: 'SCR-A-02-1', title: '구매요청 상세', parent: 'requests' },
      component: view('RequestDetail')
    },
    {
      path: 'products/:id',
      meta: { id: 'SCR-A-04-1', title: '상품 등록·수정', parent: 'products' },
      component: view('ProductEdit')
    },
    { path: 'me', name: 'a-me', meta: { id: 'SCR-A-16', title: '내 정보' }, component: view('AdminMe') }
  ]); // 내 정보: 오른쪽 위 이름을 누름 (12-20)
const routes = [
  { path: '/card', redirect: '/' }, // 명함 QR의 주소 (FR-89). 인쇄한 명함에 들어 있으므로 지우지 않는다
  {
    path: '/',
    component: BuyerLayout,
    children: [
      {
        path: '',
        name: 'home',
        meta: {
          id: 'SCR-P-01',
          title: '메인(검색)',
          seoTitle: 'LOAHUB | LOA 참조권 구매',
          public: true,
          foldFoot: true
        },
        component: () => import('@/views/buyer/Home.vue')
      },
      {
        path: 'search',
        name: 'search',
        meta: { id: 'SCR-P-02', title: '검색 결과' },
        component: () => import('@/views/buyer/Search.vue')
      },
      {
        path: 'login',
        name: 'login',
        meta: { id: 'SCR-M-01', title: '로그인' },
        component: () => import('@/views/buyer/Login.vue')
      },
      {
        path: 'terms',
        meta: {
          id: 'SCR-P-04',
          title: '이용약관',
          page: 'terms',
          public: true,
          desc: 'LOAHUB LOA 참조권 구매 사이트 이용약관입니다.'
        },
        component: () => import('@/views/buyer/StaticPage.vue')
      },
      {
        path: 'privacy',
        meta: {
          id: 'SCR-P-05',
          title: '개인정보처리방침',
          page: 'privacy',
          public: true,
          desc: '㈜티오이십일 LOAHUB의 개인정보 수집·이용, 보유기간, 파기 절차를 안내합니다.'
        },
        component: () => import('@/views/buyer/StaticPage.vue')
      },
      {
        path: 'notices',
        meta: {
          id: 'SCR-P-06',
          title: '공지사항 목록',
          seoTitle: '공지사항',
          public: true,
          desc: 'LOAHUB LOA 참조권 판매 소식과 화평법 관련 안내를 전해 드립니다.'
        },
        component: () => import('@/views/buyer/Notices.vue')
      },
      {
        path: 'notices/:id',
        meta: { id: 'SCR-P-06-1', title: '공지사항 상세', public: true },
        component: () => import('@/views/buyer/NoticeDetail.vue')
      },
      { path: 'guide', redirect: '/guide/loa' },
      {
        path: 'guide/:slug',
        name: 'guide',
        meta: { id: 'SEO-G', title: '이용 안내', public: true },
        component: () => import('@/views/buyer/Guide.vue')
      },
      {
        path: 'signup',
        meta: { id: 'SCR-M-02', title: '회원가입' },
        component: () => import('@/views/buyer/Signup.vue')
      },
      {
        path: 'find',
        meta: { id: 'SCR-M-03', title: '아이디·비밀번호 찾기' },
        component: () => import('@/views/buyer/Find.vue')
      },
      {
        path: 'new-password',
        name: 'new-pw',
        meta: { id: 'SCR-M-03-1', title: '새 비밀번호 정하기', member: true },
        component: () => import('@/views/buyer/NewPassword.vue')
      },
      {
        path: 'cart',
        meta: { id: 'SCR-M-05', title: '견적 카트', member: true },
        component: () => import('@/views/buyer/Cart.vue')
      },
      {
        path: 'application',
        meta: { id: 'SCR-M-06', title: '참조권 구매신청서 작성', member: true },
        component: () => import('@/views/buyer/Application.vue')
      },
      {
        path: 'mypage',
        meta: { id: 'SCR-M-07', title: '마이페이지 – 구매목록', member: true },
        component: () => import('@/views/buyer/MyPage.vue')
      },
      {
        path: 'mypage/:id',
        meta: { id: 'SCR-M-07-1', title: '구매건 자세히 보기', member: true },
        component: () => import('@/views/buyer/MyPurchase.vue')
      },
      {
        path: 'myinquiries',
        meta: { id: 'SCR-M-09', title: '마이페이지 – 문의 목록', member: true },
        component: () => import('@/views/buyer/MyInquiries.vue')
      },
      {
        path: 'myinfo',
        meta: { id: 'SCR-M-08', title: '내 정보', member: true },
        component: () => import('@/views/buyer/MyInfo.vue')
      },
      ...TEST_PAGES,
      {
        path: ':pathMatch(.*)*',
        name: 'notfound',
        meta: { title: '페이지를 찾을 수 없습니다' },
        component: () => import('@/views/NotFound.vue')
      }
    ]
  },
  {
    path: '/maintenance',
    name: 'maintenance',
    meta: { id: 'SCR-P-08', title: '서비스 중지 안내' },
    component: () => import('@/views/Maintenance.vue')
  }, // FR-80: 레이아웃 없이 안내만 (noindex)
  {
    path: '/admin/find',
    name: 'a-find',
    meta: { id: 'SCR-A-01-1', title: '관리자 아이디·비밀번호 찾기' },
    component: () => import('@/views/admin/AdminFind.vue')
  },
  {
    path: '/admin/new-password',
    name: 'a-new-pw',
    meta: { id: 'SCR-A-01-3', title: '관리자 새 비밀번호 정하기' },
    component: () => import('@/views/admin/NewPassword.vue')
  },
  {
    path: '/admin/mobile',
    name: 'a-mobile',
    meta: { id: 'SCR-A-01-2', title: '관리자 휴대폰 접속 안내' },
    component: () => import('@/views/admin/AdminMobile.vue')
  },
  {
    path: '/admin/maintenance',
    name: 'a-maintenance',
    meta: { id: 'SCR-A-01-4', title: '관리자 사이트 중지 안내' },
    component: () => import('@/views/admin/AdminMaintenance.vue')
  },
  {
    path: '/admin/login',
    name: 'a-login',
    meta: { id: 'SCR-A-01', title: '관리자 로그인' },
    component: () => import('@/views/admin/Login.vue')
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { admin: true },
    redirect: '/admin/dashboard',
    children: adminChildren
  }
];
// 예전 주소(#/notices/3)로 들어오면 새 주소(/notices/3)로 바꿔 준다 (북마크·메일 링크 호환). 라우터를 만들기 전에 해야 한다
if (typeof location !== 'undefined' && location.hash.startsWith('#/'))
  history.replaceState(null, '', import.meta.env.BASE_URL + location.hash.slice(2));
// 의미 있는 주소(/notices/3, /guide/loa)를 쓰도록 history 방식 (NFR-01). # 주소는 바로 위에서 옮겨 준다
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (to, from, saved) => {
    const r = restoredScroll(to.path);
    if (r != null) return { top: r };
    return saved || (to.hash ? { el: to.hash } : { top: 0 });
  }
}); // 관리자 탭을 되살리면 보던 위치로 (FR-77)
/** 로그인한 사람. 다른 기기 로그인 등으로 로그아웃됐으면 null (이유 안내는 App.vue 가 한다) */
async function signedInUser() {
  try {
    return await api.me();
  } catch (e) {
    if (e.code !== 'SIGNED_OUT') throw e;
    return null;
  }
}
/** 임시 비밀번호로 로그인했으면 새 비밀번호부터 정하고, 아니면 그 화면은 열지 않는다 (FR-12, FR-58) */
function newPasswordStep(to, user, page, home) {
  if (user && user.pw_change) return to.name === page || { name: page, query: { next: to.fullPath } };
  return to.name !== page || { path: home };
}
const FREE_PAGES = ['maintenance', 'connect'];
async function checkMember(to) {
  if (FREE_PAGES.includes(to.name)) return true;
  if (!to.meta.member) return newPasswordStep(to, auth.user, 'new-pw', '/');
  const s = await signedInUser();
  if (!s || s.type !== 'MEMBER') return { name: 'login', query: { next: to.fullPath } };
  return newPasswordStep(to, s, 'new-pw', '/');
}
/** 관리자 사이트가 중지 중인지 (FR-80). 본부장/팀장은 계속 쓰므로 안내 화면의 링크(lead=1)로 로그인할 수 있다 */
async function adminStopped(to, inAdmin) {
  if (to.name === 'a-maintenance' || to.name === 'a-find' || (to.name === 'a-login' && to.query.lead)) return false;
  if ((await loadAdminNotice()).state !== 'ACTIVE') return false;
  const user = inAdmin || to.name === 'a-new-pw' ? await signedInUser() : null;
  return !user || !canLead(user.role);
}
async function checkAdmin(to) {
  const s = await signedInUser();
  if (!s || s.type !== 'ADMIN') return { name: 'a-login', query: { next: to.fullPath } };
  if (to.meta.system && s.role !== 'SYSTEM') return { path: '/admin' };
  return newPasswordStep(to, s, 'a-new-pw', '/admin');
}
useBusyCursor(router);
router.beforeEach(async (to, from) => {
  setLoginArea(to.path);
  if (from.matched.some(r => r.meta.admin)) rememberScroll(from.path); // 관리자 탭: 떠나는 화면의 스크롤 위치 기억 (FR-77)
  // 관리자 화면은 PC 전용 (NFR-03): 휴대폰이면 로그인 화면을 포함한 모든 관리자 주소에서 안내만 보여 준다
  if (to.path.startsWith('/admin') && to.name !== 'a-mobile' && browserIsPhone()) return { name: 'a-mobile' };
  // 서비스 중지 안내 (FR-80): 중지 중이면 구매자·공개 화면 대신 안내 화면. 관리자 화면과 [데이터 연결](테스트)은 그대로
  if (!to.path.startsWith('/admin') && to.name !== 'maintenance' && to.name !== 'connect') {
    const n = await loadServiceNotice();
    if (n.state === 'ACTIVE') return { name: 'maintenance', query: to.fullPath === '/' ? {} : { next: to.fullPath } };
  }
  if (!to.path.startsWith('/admin')) return checkMember(to);
  const inAdmin = to.matched.some(r => r.meta.admin);
  if (to.name !== 'a-mobile' && (await adminStopped(to, inAdmin)))
    return { name: 'a-maintenance', query: inAdmin ? { next: to.fullPath } : { next: to.query.next } };
  if (!inAdmin && to.name !== 'a-new-pw') return true;
  const answer = await checkAdmin(to);
  if (inAdmin && answer === true)
    api.logMenu({ menu: (to.meta.id || '') + ' ' + (to.meta.title || '') }).catch(() => {});
  return answer;
});
router.afterEach((to, from, failure) => {
  if (failure) setLoginArea(from.path); // 이동이 취소되면 있던 화면의 칸으로
  applyRouteSeo(to);
  if (failure) return;
  recordVisit(to); // 유입 통계 (FR-89)
  // 관리자 탭 (FR-77): 연 화면을 탭으로 기록. 로그인 화면에 오면(로그아웃·자동 로그아웃) 탭을 비운다
  if (to.name === 'a-login') clearTabs();
  else if (to.matched.some(r => r.meta.admin)) onAdminRoute(to, from, !!(history.state && history.state.replaced));
});
export default router;
