// 환율 기준일 규칙 (FR-75) — 운영 서버도 같은 규칙. 날짜는 'YYYY-MM-DD', 시각은 now() 형식('YYYY-MM-DDTHH:mm:ss', 한국 시간)
// 영업일은 월~금 중 공휴일(holidays 목록)이 아닌 날. 환율은 영업일 11시 무렵 고시. 시험 값: rules/fx.json
export const FX_STALE_DAYS = 2; // 마지막 고시일이 영업일 기준 이만큼 지나면 '갱신 안 됨'
const day = s => new Date(s.slice(0, 10) + 'T00:00:00Z');
const ymd = d => d.toISOString().slice(0, 10);
/** @param {Date} d @param {string[]} hol */
const bizDay = (d, hol) => {
  const w = d.getUTCDay();
  return w !== 0 && w !== 6 && !hol.includes(ymd(d));
};
const prev = d => new Date(d.getTime() - 86400000);

/** 영업일인지 (월~금, 공휴일 제외)
 * @param {string} dt 'YYYY-MM-DD…'
 * @param {string[]} [holidays] 공휴일 'YYYY-MM-DD' 목록
 * @returns {boolean} */
export const isBusinessDay = (dt, holidays = []) => bizDay(day(dt), holidays);

/** 지금 시각 기준으로 나와 있어야 할 가장 최근 고시일
 * @param {string} nowIso @param {string[]} [holidays] @returns {string} */
export function expectedNoticeDay(nowIso, holidays = []) {
  let d = day(nowIso);
  const beforeNotice = Number(nowIso.slice(11, 13)) < 11;
  if (beforeNotice || !bizDay(d, holidays)) {
    d = prev(d);
    while (!bizDay(d, holidays)) d = prev(d);
  }
  return ymd(d);
}
/** 고시일이 기대 고시일보다 영업일로 며칠 늦었는지 (0 = 최신)
 * @param {string} noticeDt @param {string} nowIso @param {string[]} [holidays] @returns {number} */
export function fxLagDays(noticeDt, nowIso, holidays = []) {
  const exp = day(expectedNoticeDay(nowIso, holidays));
  let d = day(noticeDt),
    n = 0;
  while (d < exp) {
    d = new Date(d.getTime() + 86400000);
    if (bizDay(d, holidays)) n++;
  }
  return n;
}
/** @param {string} noticeDt @param {string} nowIso @param {string[]} [holidays] @returns {boolean} */
export const fxStale = (noticeDt, nowIso, holidays = []) => fxLagDays(noticeDt, nowIso, holidays) >= FX_STALE_DAYS;

/** 살 때 환율에 더하는 금액의 기본값(원)과 넣을 수 있는 범위 (FR-75, 2026-12-23) */
export const FX_MARGIN_DEFAULT = 50;
export const FX_MARGIN_RANGE = [0, 500];
/** 견적 계산에 쓰는 은행 환율 = 살 때(송금 보낼 때, 전신환매도율) (FR-75, 12-28). 그 전에 매매기준율만 입력해 둔 환율은 그 값
 * @param {Record<string, any>} row tb_fx_rate 한 줄 @param {'usd'|'eur'} currency @returns {number} */
export const quoteRate = (row, currency) => Number(row[currency + '_tts'] ?? row[currency + '_rate']);
/** 적용 환율: 살 때 환율의 소수점 아래를 1의 자리로 올린 뒤(1원 단위) 더하는 금액을 더함. 예) 1494.18 → 1495 → 1545, 1450 → 1450 → 1500
 * @param {number} rate 살 때 환율 @param {number} margin 더하는 금액(원) @returns {number} */
export function appliedRate(rate, margin) {
  return Math.ceil(Math.round(rate * 100) / 100) + margin; // 소수 오차를 없애려고 전(0.01원) 단위로 맞춘 뒤 올림
}

// ---- 환율 자동 갱신 작업 (운영 서버 전용, 2026-12-21 규칙 확정 — dev-plan 8-2 #7) ----
// 서버 예약 작업이 영업일 FX_FETCH_TIMES 에 깨어나 ① shouldFetchFx 로 부를지 정하고 ② 한국수출입은행 API(현재환율 AP01)를 부른 뒤
// ③ decideFxSave 로 저장할지 정한다. 실패·빈 응답이면 저장하지 않고 다음 시각에 다시 한다. 구매자 화면은 저장된 최신 환율만 쓴다.
// 인증키는 환경변수(LOA_FX_API_KEY)에만 둔다. API 주소·응답 형식은 운영 연결 때 수출입은행 안내서로 다시 확인한다.

/** 하루 중 갱신을 시도하는 시각 (한국 시간) */
export const FX_FETCH_TIMES = ['11:10', '11:40', '13:00', '15:00'];
/** 저장 가능한 환율 범위 (관리자 직접 입력과 같은 범위, 원) */
export const FX_RANGE = [100, 5000];

/** 지금 API를 불러야 하는지
 * @param {string} nowIso 지금 시각
 * @param {string | null} latestApiNoticeDt API로 저장된 마지막 고시일 (없으면 null)
 * @param {string[]} [holidays]
 * @returns {{fetch: boolean, reason: 'HOLIDAY'|'TOO_EARLY'|'DONE'|'DUE'}} */
export function shouldFetchFx(nowIso, latestApiNoticeDt, holidays = []) {
  const today = nowIso.slice(0, 10);
  if (!isBusinessDay(today, holidays)) return { fetch: false, reason: 'HOLIDAY' };
  if (nowIso.slice(11, 16) < FX_FETCH_TIMES[0]) return { fetch: false, reason: 'TOO_EARLY' };
  if (latestApiNoticeDt && latestApiNoticeDt >= today) return { fetch: false, reason: 'DONE' };
  return { fetch: true, reason: 'DUE' };
}

/** API 응답(JSON 배열) → 살 때 환율 { usd, eur } 또는 { error }
 * 응답 줄 예: { result: 1, cur_unit: 'USD', tts: '1,364.0', deal_bas_r: '1,350.5' }. result 1 = 정상, 2 = 요청 코드 오류, 3 = 인증키 오류, 4 = 하루 요청 수 초과
 * @param {unknown} body
 * @returns {{usd: number, eur: number} | {error: 'EMPTY'|'DATA'|'AUTH'|'LIMIT'|'FORMAT'|'RANGE'}} */
export function parseEximRates(body) {
  if (body === null || (Array.isArray(body) && !body.length)) return { error: 'EMPTY' }; // 고시 전·휴일
  if (!Array.isArray(body)) return { error: 'FORMAT' };
  const bad = body.find(r => r && Number(r.result) !== 1);
  if (bad) return { error: { 2: 'DATA', 3: 'AUTH', 4: 'LIMIT' }[Number(bad.result)] || 'FORMAT' };
  const rate = cur => {
    const r = body.find(x => x && String(x.cur_unit).trim() === cur);
    const v = r ? Number(String(r.tts).replace(/,/g, '')) : NaN;
    return Math.round(v * 100) / 100;
  };
  const usd = rate('USD'),
    eur = rate('EUR');
  if (!Number.isFinite(usd) || !Number.isFinite(eur)) return { error: 'EMPTY' };
  if ([usd, eur].some(v => v < FX_RANGE[0] || v > FX_RANGE[1])) return { error: 'RANGE' };
  return { usd, eur };
}

/** 받은 결과로 저장할 행을 만든다. 저장하지 않을 때는 save: false 와 이유(관리자 화면·로그용)
 * @param {string} nowIso
 * @param {{usd: number, eur: number} | {error: string}} parsed parseEximRates 결과
 * @returns {{save: true, row: {notice_dt: string, usd_tts: number, eur_tts: number, src_cd: 'API', memo: null, reg_dt: string, reg_admin_id: null}} | {save: false, reason: string}} */
export function decideFxSave(nowIso, parsed) {
  if ('error' in parsed) return { save: false, reason: parsed.error };
  return {
    save: true,
    row: {
      notice_dt: nowIso.slice(0, 10),
      usd_tts: parsed.usd,
      eur_tts: parsed.eur,
      src_cd: 'API',
      memo: null,
      reg_dt: nowIso.slice(0, 19),
      reg_admin_id: null
    }
  };
}
