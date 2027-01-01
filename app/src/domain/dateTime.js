// 날짜와 시간 고르기(DateTimePick)의 계산. 값은 늘 '2027-01-02T14:00' 모양이다
const pad2 = n => String(n).padStart(2, '0');

/** 손으로 적은 글자를 값으로. 없는 날짜나 시간이면 null @param {string} text '2027-01-02 14:00' */
export function parseDateTime(text) {
  const found = /^(\d{4})-(\d{1,2})-(\d{1,2})[T ]+(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!found) return null;
  const [year, month, day, hour, minute] = found.slice(1).map(Number);
  const last = new Date(year, month, 0).getDate();
  const isReal = month >= 1 && month <= 12 && day >= 1 && day <= last && hour < 24 && minute < 60;
  return isReal ? `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}` : null;
}

/** 달력 6줄(일요일부터) @param {string} month '2027-01' @returns {{ymd: string, day: number, inMonth: boolean}[]} */
export function monthCells(month) {
  const [year, no] = month.split('-').map(Number);
  const first = new Date(year, no - 1, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => {
    const at = new Date(year, no - 1, 1 - first + i);
    return {
      ymd: `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())}`,
      day: at.getDate(),
      inMonth: at.getMonth() === no - 1
    };
  });
}

/** @param {string} month '2027-01' @param {number} step 앞뒤로 몇 달 */
export function moveMonth(month, step) {
  const [year, no] = month.split('-').map(Number);
  const at = new Date(year, no - 1 + step, 1);
  return `${at.getFullYear()}-${pad2(at.getMonth() + 1)}`;
}

/** 오전·오후와 1~12시를 24시로 @param {boolean} isPm @param {number} hour12 */
export const toHour24 = (isPm, hour12) => (hour12 % 12) + (isPm ? 12 : 0);

/** '2027년 1월 2일 (토) 오후 2시 05분' @param {string} value */
export function dateTimeText(value) {
  const [ymd, time] = value.split('T'),
    [year, month, day] = ymd.split('-').map(Number),
    [hour, minute] = time.split(':').map(Number);
  const weekday = '일월화수목금토'[new Date(year, month - 1, day).getDay()];
  return `${year}년 ${month}월 ${day}일 (${weekday}) ${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시 ${pad2(minute)}분`;
}
