import { createRouter, createWebHashHistory } from 'vue-router';
import { api } from '@/api';
import BuyerLayout from '@/layouts/BuyerLayout.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
const Todo = () => import('@/views/Todo.vue');
// 화면 ID는 요구사항 분석서 7장(SCR-xx)과 같다
export const ADMIN_MENU = [
  { key: 'buy', group: '구매·견적', items: [['requests', 'SCR-A-02', '구매요청 관리'], ['quotes', 'SCR-A-03', '견적발급 이력'], ['inquiries', 'SCR-A-05', '문의 이력']] },
  { key: 'prod', group: '상품', items: [['products', 'SCR-A-04', '상품 목록'], ['product-new', 'SCR-A-04-1', '개별 상품등록'], ['product-excel', 'SCR-A-04-2', '엑셀 일괄 등록']] },
  { key: 'ops', group: '회원·운영', items: [['members', 'SCR-A-06', '회원 목록'], ['notices', 'SCR-A-07', '공지 관리'], ['forms', 'SCR-A-08', '참조권 신청서 양식관리'], ['quote-setting', 'SCR-A-12', '견적서 양식 관리'], ['seller', 'SCR-A-13', '판매자 정보 관리'], ['mails', 'SCR-A-09', '수신메일 조회'], ['admins', 'SCR-A-10', '관리자 계정 관리']] },
  { key: 'sec', group: '보안', items: [['audit', 'SCR-A-11', '감사로그']] }
];
const V = { requests: 'Requests', quotes: 'QuotesAdmin', inquiries: 'Inquiries', products: 'Products', 'product-new': 'ProductEdit', 'product-excel': 'ProductExcel', members: 'Members', notices: 'NoticesAdmin', forms: 'Forms', 'quote-setting': 'QuoteSetting', seller: 'Seller', mails: 'Mails', admins: 'Admins', audit: 'Audit' };
const views = import.meta.glob('@/views/admin/*.vue');
const view = n => views['/src/views/admin/' + n + '.vue'];
const adminChildren = ADMIN_MENU.flatMap(g => g.items).map(([path, id, title]) => ({ path, name: 'a-' + path, meta: { id, title }, component: view(V[path]) || Todo }))
  .concat([{ path: 'requests/:id', meta: { id: 'SCR-A-02-1', title: '구매요청 상세', parent: 'requests' }, component: view('RequestDetail') }, { path: 'products/:id', meta: { id: 'SCR-A-04-1', title: '상품 등록·수정', parent: 'products' }, component: view('ProductEdit') }]);
const routes = [
  { path: '/', component: BuyerLayout, children: [
    { path: '', name: 'home', meta: { id: 'SCR-P-01', title: '메인(검색)', foldFoot: true }, component: () => import('@/views/buyer/Home.vue') },
    { path: 'search', name: 'search', meta: { id: 'SCR-P-02', title: '검색 결과' }, component: () => import('@/views/buyer/Search.vue') },
    { path: 'login', name: 'login', meta: { id: 'SCR-M-01', title: '로그인' }, component: () => import('@/views/buyer/Login.vue') },
    { path: 'terms', meta: { id: 'SCR-P-04', title: '이용약관', page: 'terms' }, component: () => import('@/views/buyer/StaticPage.vue') },
    { path: 'privacy', meta: { id: 'SCR-P-05', title: '개인정보처리방침', page: 'privacy' }, component: () => import('@/views/buyer/StaticPage.vue') },
    { path: 'notices', meta: { id: 'SCR-P-06', title: '공지사항 목록' }, component: () => import('@/views/buyer/Notices.vue') },
    { path: 'notices/:id', meta: { id: 'SCR-P-06-1', title: '공지사항 상세' }, component: () => import('@/views/buyer/NoticeDetail.vue') },
    { path: 'signup', meta: { id: 'SCR-M-02', title: '회원가입' }, component: () => import('@/views/buyer/Signup.vue') },
    { path: 'find', meta: { id: 'SCR-M-03', title: '아이디·비밀번호 찾기' }, component: () => import('@/views/buyer/Find.vue') },
    { path: 'cart', meta: { id: 'SCR-M-05', title: '견적 카트', member: true }, component: () => import('@/views/buyer/Cart.vue') },
    { path: 'application', meta: { id: 'SCR-M-06', title: '참조권 구매신청서 작성', member: true }, component: () => import('@/views/buyer/Application.vue') },
    { path: 'mypage', meta: { id: 'SCR-M-07', title: '마이페이지 – 구매목록', member: true }, component: () => import('@/views/buyer/MyPage.vue') },
    { path: 'mypage/:id', meta: { id: 'SCR-M-07-1', title: '구매건 자세히 보기', member: true }, component: () => import('@/views/buyer/MyPurchase.vue') },
    { path: 'myinfo', meta: { id: 'SCR-M-08', title: '내 정보', member: true }, component: () => import('@/views/buyer/MyInfo.vue') },
    { path: 'connect', name: 'connect', meta: { id: 'TEST', title: '데이터 연결' }, component: () => import('@/views/DataConnect.vue') },
    { path: 'todo/:id', name: 'todo', meta: { title: '준비 중' }, component: Todo }
  ] },
  { path: '/admin/find', meta: { id: 'SCR-A-01-1', title: '관리자 아이디·비밀번호 찾기' }, component: () => import('@/views/admin/AdminFind.vue') },
  { path: '/admin/login', name: 'a-login', meta: { id: 'SCR-A-01', title: '관리자 로그인' }, component: () => import('@/views/admin/Login.vue') },
  { path: '/admin', component: AdminLayout, meta: { admin: true }, redirect: '/admin/requests', children: adminChildren }
];
const router = createRouter({ history: createWebHashHistory(), routes });
router.beforeEach(async to => {
  document.title = (to.meta.title ? to.meta.title + ' | ' : '') + 'LOA 참조권 구매 (테스트)';
  if (to.meta.member) { const s = await api.me(); if (!s || s.type !== 'MEMBER') return { name: 'login', query: { next: to.fullPath } }; }
  if (to.matched.some(r => r.meta.admin)) { const s = await api.me(); if (!s || s.type !== 'ADMIN') return { name: 'a-login', query: { next: to.fullPath } }; api.logMenu({ menu: (to.meta.id || '') + ' ' + (to.meta.title || '') }).catch(() => {}); }
});
export default router;
