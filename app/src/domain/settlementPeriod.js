// 정산 보고서의 조회 기간 (FR-37): 시작일부터 종료일까지 최대 1년(예전 기간도 됨). 서버(SettlementPeriod.java)와 같은 규칙

export const SETTLEMENT_ORDER_ERROR = '시작일이 종료일보다 늦습니다. 기간을 확인해 주세요.';
export const SETTLEMENT_LIMIT_ERROR =
  '조회 기간은 최대 1년까지 설정할 수 있습니다. 더 긴 기간은 1년씩 나누어 조회해 주세요.';

/** 1년 전 같은 날. 2월 29일의 1년 전은 2월 28일 */
function oneYearBefore(ymd) {
  const lastYear = Number(ymd.slice(0, 4)) - 1;
  const monthDay = ymd.slice(5) === '02-29' ? '02-28' : ymd.slice(5);
  return String(lastYear).padStart(4, '0') + '-' + monthDay;
}

/**
 * 비워 둔 종료일은 오늘, 비워 둔 시작일은 종료일의 1년 전으로 채운다.
 * @returns {{ from: string, to: string, error: string }} error 가 비어 있으면 조회할 수 있는 기간
 */
export function settlementPeriod(from, to, today) {
  const end = to || today;
  const earliest = oneYearBefore(end);
  const start = from || earliest;
  let error = '';
  if (start > end) error = SETTLEMENT_ORDER_ERROR;
  else if (start < earliest) error = SETTLEMENT_LIMIT_ERROR;
  return { from: start, to: end, error };
}
