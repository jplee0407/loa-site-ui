// 유입 통계 화면의 계산 (FR-89)
export const CHANNEL_NAMES = {
  NAVER: '네이버',
  DAUM: '다음',
  GOOGLE: '구글',
  CHATGPT: 'ChatGPT',
  CLAUDE: 'Claude',
  GEMINI: 'Gemini',
  CARD: '명함 QR',
  DIRECT: '직접 접속',
  ETC: '기타'
};

/**
 * 어디에서 들어왔는지. 서버에는 바로 전 사이트의 이름과 ? 앞까지의 주소만 보낸다
 * @param {{referrer: string, url: string, isNew: boolean}} page isNew: 새로고침이나 뒤로 가기로 다시 열린 것이 아님
 */
export function arrivalOf({ referrer, url, isNew }) {
  const here = new URL(url),
    before = isNew && referrer ? new URL(referrer) : null,
    isOutside = !!before && before.hostname !== here.hostname;
  const utm = /\/card\/?$/.test(here.pathname) ? 'card-qr' : here.searchParams.get('utm_source') || '';
  return {
    ref_host: isOutside ? before.hostname : '',
    ref_url: isOutside ? referrer.split(/[?#]/)[0] : '',
    utm_source: isNew ? utm : ''
  };
}

/** 비율. 나눌 값이 없으면 '-' */
export const percent = (part, whole) => (whole ? ((part / whole) * 100).toFixed(1) + '%' : '-');

/** 방문자가 많은 순서. 기타는 사이트 이름을 아래에 펼치므로 늘 맨 끝에 둔다 */
export function sortChannels(channels) {
  const isEtc = row => Number(row.channel === 'ETC');
  return [...channels].sort((a, b) => isEtc(a) - isEtc(b) || b.visitors - a.visitors);
}

/** 그래프 세로 눈금: 0, 가운데, 맨 위. 가장 큰 값보다 크거나 같은 짝수 자리의 깔끔한 수 */
export function axisTicks(max) {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(max, 1))));
  const top = [1, 2, 4, 6, 8, 10].map(n => n * unit).find(n => n >= max && n % 2 === 0) || 10 * unit;
  return [0, top / 2, top];
}

/** 가로 날짜 눈금을 적을 자리: 처음과 끝을 넣어 최대 count개 */
export function dateTicks(length, count = 6) {
  if (length <= count) return [...Array(length).keys()];
  return [...Array(count).keys()].map(i => Math.round((i * (length - 1)) / (count - 1)));
}
