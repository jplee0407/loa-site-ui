// 유입 통계 (FR-89): 테스트 사이트에는 서버가 없어 견본 숫자만 돌려준다
import { requireAdmin } from './common';
import { localYmd } from '@/domain/format';

const SAMPLE = [
  ['NAVER', 412, 318, 58, 14],
  ['DAUM', 37, 30, 3, 1],
  ['GOOGLE', 268, 214, 47, 12],
  ['CHATGPT', 64, 55, 14, 4],
  ['CLAUDE', 18, 14, 5, 2],
  ['GEMINI', 21, 17, 3, 1],
  ['DIRECT', 305, 221, 52, 17],
  ['ETC', 75, 65, 8, 1]
];
const SAMPLE_SITES = [
  ['bing.com', 31, 26, 4, 1],
  ['perplexity.ai', 24, 22, 3, 0],
  ['example-chem.co.kr', 20, 17, 1, 0]
];
const WEEK = [18, 52, 57, 61, 55, 49, 21]; // 일요일부터

const toCount = ([name, visitors, first_visitors, quotes, orders]) => ({
  name,
  visitors,
  first_visitors,
  quotes,
  orders
});
const total = key => SAMPLE.map(toCount).reduce((sum, row) => sum + row[key], 0);

function sampleDays(from, to) {
  const days = [];
  for (const day = new Date(from + 'T00:00'); localYmd(day) <= to; day.setDate(day.getDate() + 1))
    days.push({ day: localYmd(day), visitors: WEEK[day.getDay()] + (day.getDate() % 9) });
  return days;
}

export async function getTraffic({ from, to }) {
  requireAdmin(true);
  return {
    is_sample: true,
    from,
    to,
    total: {
      visitors: total('visitors'),
      first_visitors: total('first_visitors'),
      quotes: total('quotes'),
      orders: total('orders')
    },
    channels: SAMPLE.map(toCount).map(({ name, ...count }) => ({ channel: name, ...count })),
    sites: SAMPLE_SITES.map(toCount).map(({ name, ...count }) => ({ site: name, ...count })),
    days: sampleDays(from, to)
  };
}
