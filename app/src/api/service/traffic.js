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
  ['CARD', 12, 11, 2, 1],
  ['DIRECT', 293, 210, 50, 16],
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

// 세부 이력의 견본: [며칠 전, 시각, 경로, 들어오기 전 사이트]
const SAMPLE_VISITS = [
  [0, '09:08:47', 'ETC', 'https://www.example.com/board/12'],
  [0, '08:52:20', 'NAVER', 'https://search.naver.com/search.naver'],
  [0, '08:31:05', 'CARD', ''],
  [1, '17:47:12', 'GOOGLE', 'https://www.google.com/'],
  [1, '15:30:58', 'DIRECT', ''],
  [1, '10:15:33', 'DAUM', 'https://search.daum.net/search'],
  [3, '14:20:20', 'CHATGPT', 'https://chatgpt.com/'],
  [9, '11:02:41', 'CLAUDE', 'https://claude.ai/'],
  [20, '13:36:09', 'GEMINI', 'https://gemini.google.com/'],
  [45, '16:11:27', 'NAVER', 'https://blog.naver.com/']
];

export async function listVisits() {
  requireAdmin();
  return SAMPLE_VISITS.map(([daysAgo, time, channel, referer_url]) => {
    const day = new Date();
    day.setDate(day.getDate() - daysAgo);
    return { visit_dt: localYmd(day) + 'T' + time, channel, referer_url };
  });
}

export async function getTraffic({ from, to }) {
  requireAdmin();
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
