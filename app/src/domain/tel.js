// 전화번호 입력 모양 (2026-12-22) — 검증은 하지 않고, 숫자만 쳐도 하이픈을 넣어 보여 줌. 시험 값: rules/bizno.json(tel 줄)
// 02(서울): 02-123-4567 / 02-1234-5678 · 15xx·16xx·18xx 대표번호: 1588-1234 · 그 밖(010·031·070 등): 010-1234-5678 / 031-123-4567
// '+'가 있으면(해외 번호) 손대지 않음
// 휴대폰 칸(formatMobile): 0 이 아닌 숫자로 시작하면 앞에 010 을 붙임 — 1234 5678 만 쳐도 010-1234-5678
/** @param {string | null | undefined} s @returns {string} */
export function formatTel(s) {
  const v = String(s || '');
  if (v.includes('+')) return v;
  const d = v.replace(/\D/g, '');
  if (d.startsWith('02')) {
    const x = d.slice(0, 10),
      r = x.slice(2);
    return r.length === 0
      ? x
      : r.length <= 3
        ? '02-' + r
        : r.length <= 7
          ? '02-' + r.slice(0, 3) + '-' + r.slice(3)
          : '02-' + r.slice(0, 4) + '-' + r.slice(4);
  }
  if (/^1[5-9]/.test(d)) {
    const x = d.slice(0, 8);
    return x.length <= 4 ? x : x.slice(0, 4) + '-' + x.slice(4);
  }
  const x = d.slice(0, 11),
    r = x.slice(3);
  return x.length <= 3
    ? x
    : r.length <= 3
      ? x.slice(0, 3) + '-' + r
      : r.length <= 7
        ? x.slice(0, 3) + '-' + r.slice(0, 3) + '-' + r.slice(3)
        : x.slice(0, 3) + '-' + r.slice(0, 4) + '-' + r.slice(4);
}
/** 휴대폰 칸: 010 을 빼고 쳐도 됨(0 이 아닌 숫자로 시작하면 010 을 붙임), 010·011 등을 다 쳐도 그대로
 * @param {string | null | undefined} s @returns {string} */
export function formatMobile(s) {
  const v = String(s || '');
  if (v.includes('+')) return v;
  let d = v.replace(/\D/g, '');
  if (/^[1-9]/.test(d)) d = '010' + d;
  if (!d.startsWith('010')) return formatTel(d);
  const r = d.slice(3, 11);
  return r.length === 0 ? '010' : r.length <= 4 ? '010-' + r : '010-' + r.slice(0, 4) + '-' + r.slice(4); // 010 은 늘 4-4 (치는 중에도)
}
