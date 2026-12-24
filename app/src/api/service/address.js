// 주소 검색 (FR-57). 테스트 사이트는 예시 주소만 보여 준다. 실제 검색은 서버가 행정안전부 API로 한다
// road = 도로명주소, ref = 참고항목(동·건물명). 저장할 때 참고항목은 상세주소 뒤에 붙인다
const EXAMPLES = [
  {
    zip: '06631',
    road: '서울특별시 서초구 서초대로 350',
    ref: '(서초동, 동아빌라트)',
    jibun: '서울특별시 서초구 서초동 1579-1'
  },
  { zip: '06632', road: '서울특별시 서초구 서초대로 342', ref: '(서초동)', jibun: '서울특별시 서초구 서초동 1577-3' },
  {
    zip: '13487',
    road: '경기도 성남시 분당구 판교역로 166',
    ref: '(백현동)',
    jibun: '경기도 성남시 분당구 백현동 532'
  },
  { zip: '44776', road: '울산광역시 남구 산업로 ○○', ref: '(예시)', jibun: '울산광역시 남구 ○○동 ○○' },
  { zip: '59629', road: '전라남도 여수시 여수산단로 ○○', ref: '(예시)', jibun: '전라남도 여수시 ○○동 ○○' }
];
const joined = text => text.replace(/\s/g, '');

/** 맞는 예시가 없으면 전체를 보여 준다 */
export async function searchAddress({ q = '' }) {
  const matched = EXAMPLES.filter(a => joined(a.road + a.ref + a.jibun).includes(joined(q)));
  const list = matched.length ? matched : EXAMPLES;
  return { total: list.length, page: 1, size: EXAMPLES.length, list };
}
