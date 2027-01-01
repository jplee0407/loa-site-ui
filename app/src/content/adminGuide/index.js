// 관리자 매뉴얼 (FR-93). 개발서버에 반영하기 직전에 바뀐 것을 한꺼번에 고친다. 그때의 사양만 싣고 그 전 이력은 지운다 (2027-01-01 상무)
//   그 전에는 새 메뉴의 짧은 장만 넣는다. 메뉴에 장이 없으면 단위 시험이 실패한다. 바뀐 내용은 content/release.js 에 모여 있다
// 고치는 법: 그 장의 body·effects 를 고치고 ver 를 1 올리고 date 를 오늘로, change 에 바뀐 내용을 한 줄 적는다 → NEW 가 뜬다
//   새 장은 ver 1 에 change 를 적는다. 오타만 고쳤으면 ver·date·change 는 그대로 둔다. id 는 읽은 기록의 이름표라 바꾸지 않는다
// body 의 줄 표시: '# ' 소제목, '1. ' 순서, '- ' 목록, '| 칸 | 칸 |' 표(첫 줄이 칸 제목), '! ' 주의, 나머지는 문단. **굵게**
// effects 는 구매자 화면에 미치는 영향이다: [관리자가 바꾼 것, 구매자 화면, 바뀌는 때]. 없으면 noEffect 에 이유를 적는다
import { START } from './start';
import { TRADE } from './trade';
import { PRODUCT } from './product';
import { DOCUMENT } from './document';
import { OPERATION } from './operation';

/** @type {import('@/domain/adminGuide').Chapter[]} */
const WRITTEN = [...START, ...DOCUMENT, ...PRODUCT, ...TRADE, ...OPERATION];
const GROUPS = [...new Set(WRITTEN.map(c => c.group))];
/** 관리자 메뉴와 같은 순서의 장. 다른 파일에 있어도 묶음(group)이 같으면 이어서 놓는다
 * @type {import('@/domain/adminGuide').Chapter[]} */
export const CHAPTERS = GROUPS.flatMap(group => WRITTEN.filter(c => c.group === group));
/** 버전 기록 화면의 이름표 (글은 content/release.js) */
export const RELEASE_ID = 'release';
