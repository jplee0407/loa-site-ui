// 테스트 버전에서만 여는 화면. 운영 빌드에서는 이 파일 대신 prod/noTestCode.js 를 넣어 화면 파일도 만들지 않는다
import { IS_TEST } from '@/config';
export const TEST_PAGES = IS_TEST
  ? [
      {
        path: 'connect',
        name: 'connect',
        meta: { id: 'TEST', title: '데이터 연결' },
        component: () => import('@/views/DataConnect.vue')
      },
      {
        path: 'todo/:id',
        name: 'todo',
        meta: { title: '준비 중' },
        component: () => import('@/views/Todo.vue')
      }
    ]
  : [];
