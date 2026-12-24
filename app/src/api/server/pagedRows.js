// 서버 목록: 줄을 한꺼번에 받지 않고 목록 부품(AgList·MockGrid)이 한 페이지씩 받는다 (NFR-11)
// 화면은 배열을 받을 때와 똑같이 rows 로 넘기면 된다. 다시 읽으려면 api 를 다시 불러 새로 넘긴다
import { markRaw } from 'vue';

const EXPORT_SIZE = 1000; // 엑셀용으로 전체를 받을 때 한 번에 받는 줄 수 (서버의 최대값)

/**
 * @param {(query: object) => Promise<{rows: object[], total: number}>} fetchPage
 * @param {{sort: string[], find: string[]}} columns 서버가 정렬할 수 있는 칸, 칸별로 찾을 수 있는 칸
 */
export const pagedRows = (fetchPage, columns) => markRaw({ fetchPage, columns });

/** 서버에서 한 페이지씩 받는 목록인지 */
export const isPaged = rows => !!rows && typeof rows.fetchPage === 'function';

/** 조건에 맞는 줄 전체 (엑셀). 받는 사이 줄이 늘어 겹쳐 온 것은 뺀다 */
export async function allRows(rows, query, rowKey) {
  const found = new Map();
  for (let page = 1, last = 1; page <= last; page++) {
    const answer = await rows.fetchPage({ ...query, page, size: EXPORT_SIZE });
    answer.rows.forEach(row => found.set(row[rowKey], row));
    last = Math.ceil(answer.total / EXPORT_SIZE);
  }
  return [...found.values()];
}
