// ⚠ 테스트 전용 키 — 이 저장소는 공개라 이 키도 누구나 볼 수 있다. 비밀이 아니며, 암호화 '구조'를 시험하는 용도다.
// 운영에서는 절대 이 값을 쓰지 않는다. 운영 키는 서버 환경변수(또는 키 관리 서비스)에만 둔다:
//   LOA_ENC_KEYS = v1:<base64 32바이트>[,v2:<…>]   LOA_ENC_CUR = v1   LOA_BIDX_KEY = <base64 32바이트>
// (docs/dev/security.md '운영 키 관리')
export const TEST_KEYS = {
  cur: 'v1',
  enc: { v1: 'nMMj/UlpG67vfq7IhhLtTEmKFYnFxhp8GQVSJ3Jo3us=' },
  bidx: 'ZQiucGkD7taSbR15d500o+2cMATL/ce3wYMa4fi/bhs='
};
