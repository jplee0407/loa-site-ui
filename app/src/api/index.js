// 화면은 이 모듈만 부른다. 테스트 단계: 파일 DB 서비스 / 운영: REST (NFR-11)
import { usesServer } from '@/config';
import { restCall, serverFileUrl } from './rest';
import * as auth from './service/auth';
import * as settings from './service/settings';
import * as fx from './service/fx';
import * as products from './service/products';
import * as notices from './service/notices';
import * as member from './service/member';
import * as trade from './service/trade';
import * as files from './service/files';
import * as address from './service/address';
import * as context from './service/context';
import * as admin from './service/admin';
import * as productOwnerChange from './service/productOwnerChange';
import { fileUrl as fUrl, writable, resetLocal, invalidate } from './store/db';
const SERVICE = {
  ...auth,
  ...settings,
  ...fx,
  ...products,
  ...notices,
  ...member,
  ...trade,
  ...files,
  ...address,
  ...context,
  ...admin,
  ...productOwnerChange
};
export async function call(op, payload) {
  if (usesServer()) return restCall(op, payload);
  const fn = SERVICE[op];
  if (!fn) throw new Error('정의되지 않은 기능: ' + op);
  return fn(payload || {});
}
export const api = new Proxy({}, { get: (_, op) => payload => call(op, payload) });
export function fileUrl(file) {
  if (!file) return '';
  return usesServer() ? serverFileUrl(file) : fUrl(file.storage_path);
}
export { writable, resetLocal };
// [새로고침](FR-77): 테스트 버전의 짧은 읽기 캐시(3초)를 비운다. 운영(REST)에서는 할 일 없음
export function dropCache() {
  if (!usesServer()) invalidate();
}
