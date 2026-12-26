// 운영 빌드에서 테스트 전용 파일 대신 들어가는 빈 껍데기 (바꿔 끼우는 목록: scripts/no-test-code.mjs)
// api/testService.js 대신
export const TEST_SERVICE = {};
export const testFileUrl = () => '';
export const resetLocal = () => {};
export const clearTestCache = () => {};
// router/testPages.js 대신
export const TEST_PAGES = [];
// components/TestNote.vue, MockBar.vue, views/Todo.vue(준비 중 화면) 대신: 아무것도 그리지 않는다
export default { render: () => null };
