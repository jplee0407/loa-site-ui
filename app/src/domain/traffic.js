// 유입 통계 화면의 계산 (FR-89)
export const CHANNEL_NAMES = {
  NAVER: '네이버',
  DAUM: '다음',
  GOOGLE: '구글',
  CHATGPT: 'ChatGPT',
  CLAUDE: 'Claude',
  GEMINI: 'Gemini',
  DIRECT: '직접 접속',
  ETC: '기타'
};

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
