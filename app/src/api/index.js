// 화면은 이 모듈만 부른다. 테스트 사이트: 파일 DB 서비스 / 노트북 서버·운영: REST (NFR-11)
import { usesServer } from '@/config';
import { countRequest } from '@/composables/busyCursor';
import { restCall, serverFileUrl } from './rest';
import { TEST_SERVICE, testFileUrl, resetLocal, clearTestCache } from './testService';
async function send(op, payload) {
  if (usesServer()) return restCall(op, payload);
  const fn = TEST_SERVICE[op];
  if (!fn) throw new Error('정의되지 않은 기능: ' + op);
  return fn(payload || {});
}
export const call = (op, payload) => countRequest(send(op, payload));
export const api = new Proxy({}, { get: (_, op) => payload => call(op, payload) });
export function fileUrl(file) {
  if (!file) return '';
  return usesServer() ? serverFileUrl(file) : testFileUrl(file.storage_path);
}
export { resetLocal };
// [새로고침](FR-77): 테스트 버전의 짧은 읽기 캐시(3초)를 비운다. 운영(REST)에서는 할 일 없음
export function dropCache() {
  if (!usesServer()) clearTestCache();
}
