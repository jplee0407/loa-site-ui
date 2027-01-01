// 테스트 사이트의 파일 DB 서비스를 모두 불러오는 유일한 입구.
// 운영 빌드에서는 이 파일 대신 prod/noTestCode.js 를 넣어, 테스트 서비스와 공개된 테스트 키가 함께 빠진다 (scripts/no-test-code.mjs)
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
import * as substances from './service/substances';
import * as manual from './service/manual';
import * as manualCustomers from './service/manualCustomers';
import * as guide from './service/guide';
import * as favorites from './service/favorites';
import * as alphaText from './service/alphaText';
import * as retention from './service/retention';
import * as traffic from './service/traffic';
import * as ownerHistory from './service/ownerHistory';
import * as productOwnerChange from './service/productOwnerChange';
export { fileUrl as testFileUrl, resetLocal, invalidate as clearTestCache } from './store/db';
export const TEST_SERVICE = {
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
  ...substances,
  ...manual,
  ...manualCustomers,
  ...retention,
  ...traffic,
  ...guide,
  ...favorites,
  ...alphaText,
  ...productOwnerChange,
  ...ownerHistory
};
