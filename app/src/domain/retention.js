// 보관정보 삭제 (FR-94): 항목의 설명과 지운 결과의 이름표. 기간은 서버(net.loahub.api.retention)와 같다
export const RETENTION_ITEMS = {
  WITHDRAWN: {
    name: '탈퇴 회원 정보',
    period: '탈퇴한 지 1년이 지난',
    text: '탈퇴한 지 1년이 지난 회원의 아이디, 회사 정보, 사업자등록증. 구매·견적·문의 기록이 남아 있으면 지우지 않습니다.'
  },
  PURCHASE: {
    name: '구매신청과 견적 기록',
    period: '5년이 지난',
    text: '마지막 처리 뒤 5년이 지난 구매신청서, 날인본, 견적서와 관련 메일'
  },
  INQUIRY: { name: '문의 기록', period: '3년이 지난', text: '3년이 지난 판매문의와 문의 메일' },
  CUSTOMER: {
    name: '비회원 고객 정보',
    period: '3년이 지난',
    text: '3년 동안 쓰지 않은 수기 발급 고객과 3년이 지난 수기 견적서. 신청서까지 발급한 견적서는 5년이 지나면 지웁니다.'
  },
  MAIL: {
    name: '시스템 메일 이력',
    period: '1년이 지난',
    text: '1년이 지난 인증코드, 임시 비밀번호, 계정 안내, 오류 알림 메일의 이력'
  },
  AUTH_CODE: {
    name: '가입 인증 기록',
    period: '30일이 지난',
    text: '30일이 지난 인증코드 기록. 가입을 마치지 않은 사람의 이메일도 들어 있습니다.'
  }
};

/** 지운 결과 한 줄의 이름표
 * @param {{status_cd: string, target_cnt: number, done_cnt: number, fail_cnt: number}} run
 * @returns {{text: string, cls: string}} */
export function runResult(run) {
  if (run.status_cd === 'RUNNING')
    return { text: `지우는 중 ${run.done_cnt + run.fail_cnt} / ${run.target_cnt}`, cls: 'blue' };
  if (run.status_cd === 'STOPPED') return { text: '중간에 멈춤', cls: 'wait' };
  if (!run.fail_cnt) return { text: '모두 성공', cls: 'ok' };
  return { text: run.done_cnt ? '일부 실패' : '실패', cls: 'no' };
}
