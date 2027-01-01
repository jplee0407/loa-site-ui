// 보관정보 삭제 (FR-94): 서버에 연결했을 때만 된다. 테스트 사이트에는 시스템관리자 계정이 없어 메뉴도 보이지 않는다
import { BizError, requireSystem } from './common';

function serverOnly() {
  requireSystem();
  throw new BizError('테스트 사이트에서는 쓸 수 없는 기능입니다.');
}
export const getRetention = async () => serverOnly();
export const switchRetention = async () => serverOnly();
