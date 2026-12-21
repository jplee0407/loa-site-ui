# CLAUDE.md — LOA 참조권 구매사이트 작업 안내

이 파일은 Claude Code가 작업을 시작할 때 읽는 안내서입니다. 이 저장소에서 일하기 전에 끝까지 읽으세요.

## 1. 사용자와 대화 방식

- 사용자: 이재필 상무(㈜티오이십일 IT부문). **전문 개발자가 아니다.**
- 항상 **한국어**로 답한다.
- 설명은 **최대한 자세히** 한다. 용어를 풀어 쓰고, 어디를 누르고 무엇을 입력하는지 순서대로 알려 주며, 정상일 때 화면에 무엇이 보이는지도 알려 준다.
- 사용자 PC는 Windows다. 명령 예시는 **PowerShell 기준**으로 쓴다.
- 오류가 나면 원인과 해결을 쉬운 말로 설명한다. 명령만 던지지 않는다.

## 2. 프로젝트 개요

- AX-10 과제 "LOA 참조권 판매 사이트(별도 도메인)". 화평법 공동제출 등록신청자료 참조권(LOA)을 온라인으로 견적·구매신청하는 사이트.
- 지금은 **테스트 버전** 단계다. 파일 DB(GitHub 저장소)로 실제로 동작하게 만들어 기능을 거의 완벽히 시험한 뒤, **운영 서버로 이관**한다.
- 이관할 운영 구성(이관이 쉽도록 지금부터 이에 맞춰 만든다):
  - Apache/Tomcat, **Spring Boot 2.7.9 (Java 8)** — Boot 3/Java 17은 검토 중. 유지보수 개발자가 Spring Boot 경험자라서 백엔드는 Spring Boot로 확정.
  - **(2026-12-20) 백엔드 재검토 중: Spring Boot 3.x 또는 Node.js**, 유지보수 담당자와 논의 후 결정. 유지보수는 AI(바이브 코딩), 배포는 Linux 컨테이너. 어느 쪽이든 이관 작업이 최소가 되도록 준비한다 — 할 일 목록은 `docs/dev-plan.md` 8장(사용자의 남은 기능 수정을 먼저 끝낸 뒤 진행).
  - **PostgreSQL** (DDL: `db/schema.sql`, 31개 테이블)
  - 프런트엔드: **Vue 3 (Composition API) + JavaScript, Vite 8**(12-21 Vite 4에서 올림, Node 22.12 이상). 표는 AG Grid(무료판)로 바꿀 수 있게 둔다. 공개 화면 SSG는 검토 중.

## 3. 저장소와 주소

| 무엇 | 위치 |
|---|---|
| 이 저장소(목업·문서·테스트 앱) | https://github.com/jplee0407/loa-site-ui |
| 데이터 저장소(테스트 DB) | https://github.com/jplee0407/loa-site-data (같은 상위 폴더에 clone) |
| 전체 화면 목업(보관용, 12-19부터 고치지 않음) | https://jplee0407.github.io/loa-site-ui/full/ |
| 테스트 앱 | https://jplee0407.github.io/loa-site-ui/app/ |
| 요구사항 분석서(Word) | 사용자 PC `C:\Users\jp040\회사문서\미래기술본부\1200. 기술문서\AX전환\과제별 관리\IT솔루션팀\02_LOA 참조권 판매 사이트(별도 도메인)\UI개발\` |

main 브랜치에 push하면 GitHub Actions(`.github/workflows/pages.yml`)가 schema 검사 → 단위 테스트 → 빌드 → GitHub Pages 배포를 한다(2~3분).

## 4. 변경 반영 순서 (꼭 지킬 것)

**(2026-12-22) 작업 방식**: ① 새 기능·변경은 만들기 전에 **합격 기준**(이렇게 되면 완성, 3~6줄)을 사용자에게 보여 주고 확인받는다(오타·문구 같은 작은 수정은 제외). ② 사용자가 결정한 것은 `docs/decisions.md`에 한 줄 적는다. ③ 1차 오픈 범위가 정해진 뒤에는 새 요청이 1차인지 2차인지 먼저 묻는다.

요구사항이 바뀌거나 새로 생기면:

1. **MD를 먼저 고친다**: `docs/requirements.md`, `docs/screen-list.md`, `docs/screens/SCR-xx.md`, `docs/dev/*.md` 중 해당하는 것.
2. `README.md`의 **"Word 미반영 변경 목록"** 표에 한 줄 추가한다(날짜 | 바뀐 MD | 내용).
3. 그다음 테스트 앱(`app/`)을 고친다. **목업(`site/`)은 2026-12-19부터 보관용이라 고치지 않는다.**
4. 요구사항 분석서(Claude Doc·Word)는 **지금 고치지 않는다.** 사용자가 요청할 때 목록을 모아 한 번에 고친다(이 작업은 claude.ai에서 함).
5. 화면 모양만 바꾸고 요구사항은 바뀌지 않으면 MD를 고칠 필요는 없다. 이때는 "문서 변경은 필요 없었다"고 사용자에게 말한다.

## 5. 보안·데이터 규칙

- 두 저장소 모두 **공개**다. **가격은 테스트(더미) 값만** 넣는다. 그 밖의 실제 회사 정보·직인·로고·양식 파일은 올려도 된다(사용자 확인 완료).
- **실제 고객 데이터를 테스트 데이터에 넣지 않는다.**
- 데이터 저장소 **토큰은 절대 코드·파일·커밋·대화에 넣지 않는다.** 테스터가 앱의 [데이터 연결] 화면에 직접 넣으며 브라우저 localStorage(`loa.ghtoken`)에만 저장된다.
- 테스트 계정 비밀번호 `test1234!`는 테스트 전용이다. 실제 비밀번호를 쓰지 말라고 안내한다.
- 환율 API 키 등 운영 비밀값은 운영 서버 설정에만 둔다. 저장소에 넣지 않는다.
- **암호화(12-19)**: 개인정보·가격은 칸 단위 암호화(`db/crypto-columns.json`), 비밀번호는 PBKDF2. 형식·Spring/Node 예시는 `docs/dev/security.md`. 테스트 키(`app/src/api/secure/testKeys.js`)는 **공개라 비밀이 아니며 운영에서 절대 쓰지 않는다** — 운영 키는 환경변수 `LOA_ENC_KEYS`·`LOA_ENC_CUR`·`LOA_BIDX_KEY`에만.
- 암호화 칸을 늘리거나 줄일 때는 `db/crypto-columns.json` + `db/schema.sql`을 함께 고치고 `node app/scripts/secure-data.mjs <데이터 폴더>`로 `data/`와 `../loa-site-data`를 전환한다. 데이터 저장소와 새 앱은 **함께** 올린다(옛 앱은 암호문을 못 읽음).
- **검색 노출(12-19)**: 주소는 `#` 없는 history 방식(`/notices/3`). 새 공개 화면은 라우터 `meta.public: true`·`desc`를 주고, 회원·관리자 화면에는 주지 않는다(noindex). 가격·회원 정보는 공개 화면·이용 안내·llms.txt에 넣지 않는다. 자세히: `docs/dev/seo.md`.
- **문구(12-19, NFR-13)**: 오류·안내 문구와 메일은 상용 서비스 문구("입력해 주세요/선택해 주세요", 원인 + 다음 행동). 예상 못 한 오류는 `errMsg(e)`/`run()`이 공통 문구로 바꾼다. 테스트 전용 안내(테스트 계정, 메일 대신 보여 주는 코드 등)는 반드시 `<TestNote>` 상자에 넣는다(운영에서 자동 숨김).
- 서비스 함수는 권한을 안에서 확인한다(로그인·본인·관리자). 파일 올리기는 `storeFile(file, 용도)`만 쓴다(종류·크기·내용 검사). `v-html`에 사용자 입력을 넣을 때는 `escHtml`을 거친다. 보안 난수만 쓴다(`Math.random` 금지).
- 사용자 PC의 다른 폴더에는 요청받았을 때만 쓴다. 원본 회의록은 고치지 않는다.
- push·데이터 삭제·이력 정리처럼 되돌리기 어려운 일은 **사용자에게 먼저 묻는다.**

## 6. 폴더 구조

```
docs/                    요구사항·화면 목록·화면 설명·개발 문서(dev/)·개발계획(dev-plan.md)
site/                    목업 (GitHub Pages /, /full/) — 2026-12-19부터 보관용, 고치지 않음
tools/build_full.py      목업 HTML 생성 (보관용, V='64')
tools/sync_req.py        요구사항 MD 동기화 도구
db/schema.sql            운영 PostgreSQL DDL
db/crypto-columns.json   암호화 칸 목록 (테스트 앱·운영 공용)
data/                    초기 데이터(JSON, 테이블당 1파일) + files/ (데이터 저장소와 같은 내용)
rules/                   업무 규칙 시험 값 표(JSON, 금액·번호·권한·CAS·환율·서비스 중지) — 운영 서버도 같은 표로 시험 (rules/README.md)
app/                     테스트 앱 (Vue 3 + Vite 8)
  src/api/service/*.js   업무 로직 = 운영 Spring 서비스의 기준 구현(같은 이름·같은 규칙으로 옮긴다)
  src/api/index.js       화면은 반드시 api.<기능>() 으로만 호출 (파일 DB 직접 접근 금지)
  src/api/routes.js      기능 ↔ 운영 REST 경로 대응표
  src/api/store/         저장소 구현: github(토큰) / readonly / local(브라우저) / rest(운영)
  src/api/secure/        보안: crypto.js(암호화·지문·PBKDF2·보안 난수), fieldCrypto.js(칸 단위), testKeys.js(테스트 전용·공개 키)
  src/seo.js             검색 노출: 화면별 제목·설명·noindex·구조화 데이터 (docs/dev/seo.md)
  src/content/guide.js   이용 안내 4쪽 문구(초안, 현업 검토)
  src/components/TestNote.vue  테스트 버전 전용 안내 상자 (운영에서 숨김)
  src/components/MockGrid.vue, AgList.vue  구매자 목록 / 관리자 목록(AG Grid 무료판, 12-21) — 쓰는 법 같음, 기간 조회는 composables/dateRange.js 공용
  src/composables/adminTabs.js 관리자 탭(최대 7개)·새로고침·저장 안 한 내용 보호(useDirty)·숨은 탭 단축키 차단(useWindowEvent) (docs/screens/SCR-A-00.md)
  scripts/seo-files.mjs, prerender.py  robots·sitemap·llms.txt·404.html 생성 / 공개 화면 사전 렌더링
  src/domain/device.js   휴대폰 판단(관리자 화면은 PC 전용) — 운영 서버도 같은 규칙
  src/domain/search.js   검색·CAS 번호 규칙(표준 모양·확인 숫자) — 검색과 관리자 상품 저장이 함께 씀
  src/domain/numbering.js, permission.js  견적번호·신청서 문서번호 / 권한 판정 규칙 (서비스가 부름, 시험 값 rules/)
  src/domain/types.js    자료 모양 정의(JSDoc) — 코드 형태 검사·OpenAPI의 바탕
  src/domain/rules.test.js  rules/*.json 실행기
  src/domain/docs-render.js  견적서·신청서 렌더러 (화면 미리보기·PDF 공용) — 원본, 직접 고친다 (아래 7-3)
  src/styles/style.css, full.css  화면 디자인 원본 (목업에서 옮겨 옴)
  public/img/            로고 이미지
  src/views/buyer, admin 화면
  tests/                 화면 자동 테스트(Python + Playwright), fakegh.py(GitHub 흉내), conf.py(대상 주소), run_all.py(전체 실행)
```

## 7. 작업 방법

### 7-1. 실행
```powershell
cd app
npm ci          # 처음 한 번
npm run dev     # http://localhost:5173/loa-site-ui/app/
```

### 7-2. 빌드·테스트 (고친 뒤 항상 — 화면 테스트는 **영향 범위 묶음만**, 전체 `run_all.py`는 사용자가 요청할 때만. 12-21 사용자 지시)
```powershell
cd app
npm run build          # 반드시 npm run 으로 실행 (npx vite build 는 목업 CSS 복사를 건너뜀)
npm test               # 단위 테스트 (업무 규칙 시험 값 표 rules/ 포함)
npm run check:types    # 코드 형태 검사 (src/domain, JSDoc + TypeScript)
npm run check:schema   # DDL ↔ 데이터 파일 구조 일치
npx vite preview --port 4173      # 다른 창에서 띄워 둔 채로
python tests/e2e_phase1.py        # 기본 흐름
python tests/e2e_buyer.py         # 구매자 화면 전체
python tests/e2e_admin.py         # 관리자 화면·권한 (GH_LAG=3 을 주면 GitHub 저장 지연 흉내로 실행)
python tests/e2e_quote.py         # 견적 금액 일치(가격 변경 확인, 신청서 = 유효기간 안 견적 금액)
python tests/e2e_security.py      # 보안(잠금·암호화 저장·메일 가림·30분 자동 로그아웃, 약 40초)
python tests/e2e_seo.py           # 검색 노출(제목·설명·구조화 데이터·noindex·가격 비노출)
python tests/e2e_tabs.py          # 관리자 대시보드·탭(최대 7개)·새로고침
python tests/e2e_lists.py         # 관리자 목록 위 검색 조건(TC-S)·목록 공통 기간 조회·업무메일/시스템 메일·관리자 계정 잠금·칸 순서·가격 이력 표·상품 엑셀
python tests/e2e_preprod.py       # 예전 '운영 전 확인' 12건(동시 저장·읽기 전용·물질 22개 견적서 쪽 나눔 등, 약 3분)
python tests/e2e_aggrid.py        # 관리자 목록 AG Grid(감사로그 1,500건: 페이지 크기·정렬·칸 필터·엑셀·기간, 14개 화면, 칸 안 버튼)
python tests/e2e_ops.py           # 서비스 중지 안내·담당자 변경 메일(원래·새)·상품 일괄 등록 양식(가이드 잠금·칸 검사)·메일 칸 순서
python scripts/prerender.py       # (선택) 공개 화면 사전 렌더링 확인 — 배포(Actions)에서는 자동
python tests/run_all.py           # 위 화면 테스트 전부를 차례로 실행하고 표로 결과 (대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173, --only buyer,admin / --skip-slow)
```
마지막 결과는 관리자 62/62(12-22), 구매자 80/80(12-22 영향 범위 실행), 견적 17/17, 1단계 15/15, 보안 16/16, 검색 노출 16/16, 탭·대시보드 26/26, 목록·구매요청·정산 보고서·상품 엑셀·관리자 내 정보·칸 순서·가격 이력·엑셀 범위 창·검색 조건 77/77, 운영 전 확인 29/29, 운영 기능(서비스 중지·담당자 메일·일괄 등록 양식) 23/23(12-22), 관리자 목록 AG Grid 15/15, 단위 159/159(12-22, 규칙 표 포함), 형태 검사 오류 0, schema 31개 일치, 사전 렌더링 18/18 통과(2026-12-21 밤 관리자 목록 AG Grid 전환 뒤, Windows PC, `run_all.py`). 결과는 `docs/dev/test-cases.md`에 적는다.

### 7-3. 견적서·신청서 문서를 고칠 때
1. `app/src/domain/docs-render.js`(로직)와 `app/src/styles/full.css`(모양)를 직접 고친다. (12-19까지는 목업 full.js에서 자동 생성했으나 이제 앱 파일이 원본. gen-docs.py는 삭제)
2. 견적서는 **구매자(견적 카트)와 관리자(견적발급 이력 재출력)** 양쪽에서, **화면 미리보기와 PDF** 둘 다 확인한다. 신청서도 미리보기와 PDF를 둘 다 확인한다.

### 7-4. 데이터 구조를 바꿀 때
`db/schema.sql`, `data/*.json`, 데이터 저장소(`../loa-site-data`)를 같이 고치고 `npm run check:schema`로 확인한다. `docs/dev/data-model.md`도 맞춘다.

### 7-5. 운영 이관을 위한 원칙
- 화면은 `api.*`만 부른다. 업무 규칙(권한·검증·번호 매기기·스냅샷)은 `src/api/service`에 둔다 → Spring 서비스로 그대로 옮긴다.
- 권한 검사는 화면 버튼 잠금 + 서비스 내부 검사(`requireAdmin(true)` = 본부장/팀장 전용) 둘 다.
- 발급 문서(견적서·신청서)는 발급 당시 값을 `snapshot_json`에 저장한다(NFR-09).
- 메일은 테스트에서 실제로 보내지 않고 `tb_mail_log`에 기록·인증코드를 화면에 표시한다. 운영에서는 실제 발송.
- 외부 API(주소 검색·환율·메일)는 테스트 범위에서 제외(테스트 환율 EUR 1450, USD 1350 고정).

## 8. 알려진 주의점

- **GitHub 저장 직후 읽기 지연**: 저장 직후 몇 초간 GitHub가 이전 내용을 돌려줄 수 있다. `githubStore.js`가 이 브라우저가 방금 저장한 내용을 우선 쓰도록 처리돼 있다. 저장 관련 코드를 고치면 `GH_LAG=3`으로 관리자 테스트를 돌려 확인한다.
- **배포 중 열린 화면**: 배포하면 이전에 열린 화면이 옛 파일을 찾다 실패할 수 있어 자동 새로고침이 들어 있다. 사용자에게는 배포 후 **Ctrl+F5**를 안내한다. 사용자가 테스트 중일 때는 배포 전에 알린다.
- **워터마크**: 관리자가 올린 로고는 문서에 넣을 때 흐린(12%) 30° 기울임 타일로 자동 변환된다(`wmTile`).
- **목록 기간 조회(12-20, FR-32)**: 날짜 칸이 있는 목록은 화면마다 날짜 칸을 따로 만들지 말고 `MockGrid`에 `date-key`를 준다(여럿이면 `[{ key, label }]`로 기준 선택). 엑셀 내려받기는 `ref`의 `visible`(화면에 걸러진 줄)을 쓴다. 빠른 버튼은 1개월·3개월·전체(12-21). 날짜가 빈 줄도 늘 보여야 하면 `date-keep-empty`(예: 구매요청의 날인본 대기).
- **보고서 형식 엑셀(12-21)**: 정산 보고서·상품 목록처럼 꾸민 엑셀은 `src/composables/report.js`(ExcelJS, 필요할 때만 불러옴)의 `downloadListReport`/`downloadSettlement`를 쓴다. 단순 목록 엑셀은 지금처럼 `xlsx.js`. 정산 금액·환율은 서비스 `settlementRows`가 날인본으로 올라온 신청서 저장본에서 계산한다(다시 계산 금지).
- **관리자 목록 = AG Grid(12-21)**: 관리자 화면의 목록 14개는 `AgList.vue`(AG Grid v37 무료판), 구매자 목록 5개는 `MockGrid.vue`(휴대폰·검색 노출 때문). 두 부품은 쓰는 법이 같다(cols·#c슬롯·#tools·#tools-end·ref의 visible·range) — 새 관리자 목록은 `AgList`를 쓴다. 칸 id는 `c0, c1 …`, 칸 필터는 머리글 아래 입력 줄. 코드를 글자로 바꿔 보여 주는 칸은 `v`로 글자를 주면 필터·정렬·찾기가 그 글자로 된다. 쓰는 기능만 등록하므로(`ModuleRegistry`) 숫자·날짜 칸 필터 등을 쓰려면 모듈을 더한다. 칸 안 슬롯은 span 하나로 감싸 그린다(AG Grid는 첫 요소만 붙임). 화면 테스트는 `conf.py`의 `ROW_JS`·`ROWS_JS`(줄 → 칸을 탭으로 이은 글자)·`HEADS_JS`를 쓴다. 기간 조회 규칙은 `composables/dateRange.js` 공용.
- **메일 이력·가격 이력(12-21)**: 수신메일은 `/admin/mails`(업무메일 이력, 구매·견적 메뉴)와 `/admin/sys-mails`(시스템 메일, 보안 메뉴)로 나뉘며 같은 `Mails.vue`가 주소로 구분하고 서비스 `listMails({ group })`가 거른다. 가격 변동 이력은 `PriceHistView.vue`(항목 × 시점 표, 서비스 `getPriceHistory` → `{ cols, items, log }`)를 상품 목록 팝업과 상품 수정 화면이 함께 쓴다. 목록 도구 줄의 '표 안에서 찾기' 오른쪽에 버튼을 둘 때는 `MockGrid`의 `#tools-end` 칸을 쓴다. 엑셀 내려받기 범위 창은 `.xl-box`(full.css) 모양을 쓰고, 화면 조회 기간은 `MockGrid`의 `range`(ref로 읽음)에서 가져온다.
- **관리자 내 정보(12-21, SCR-A-16)**: `/admin/me`, 오른쪽 위 이름 링크. 서비스 `getMyAdmin`·`updateMyAdmin`(이메일 변경은 현재 비밀번호 필요)·`changeAdminPassword`.
- **관리자 탭(12-20, FR-77)**: 관리자 화면은 탭으로 보관(KeepAlive)되어 숨어 있어도 살아 있다. 새 관리자 화면에서 `window`에 키보드·창 크기 이벤트를 붙일 때는 `useWindowEvent`(숨으면 자동으로 뗌)를, 저장 안 한 내용 확인은 `onBeforeRouteLeave` 대신 `useDirty`를 쓴다(`src/composables/adminTabs.js`). 데이터는 `onMounted`에서 읽으면 [새로고침]이 그대로 다시 실행한다.
- **서비스 중지 안내(12-21, FR-80)**: 설정은 `tb_service_notice`(1행), 상태 규칙은 `src/domain/serviceNotice.js`. 라우터가 화면 이동마다 확인(30초 캐시, `composables/serviceNotice.js`)해 중지 중이면 `/maintenance`(SCR-P-08)로 보낸다 — 관리자 주소·[데이터 연결]은 예외. 정적 안내 파일은 `public/service-down.html`(이름을 `maintenance.html`로 하면 `/maintenance` 주소와 겹침). 운영 503 처리는 `docs/dev/dev-requirements.md` 끝.
- **메일 바로 가기 주소**: 서비스 함수에서 `siteLink('/admin/requests/3')`(common.js)를 쓴다. 운영은 `VITE_SITE_URL`(https://loahub.net, 12-21 도메인 결정·구매) 기준. 메일 이력 창은 본문 주소를 `escHtml` 뒤 링크로 바꾼다.
- **상품 일괄 등록 양식(12-21)**: `report.js`의 `downloadImportTemplate`(ExcelJS, 시트 보호). 읽을 때는 A열이 'CAS No.'인 줄을 머리글로 찾고 칸 이름으로 읽으므로 칸을 늘려도 예전 양식이 읽힌다. 칸 검사는 서비스 `previewImport`.
- 데이터 저장소에 아직 없는 새 테이블은 토큰 모드에서도 앱에 포함된 초기값으로 읽히고, 처음 저장할 때 파일이 생긴다(`githubStore.load` 404 처리).
- **이관 준비(12-21, dev-plan 8-2)**: 업무 규칙(금액·번호·권한·CAS·환율·서비스 중지)을 바꾸면 `rules/*.json`도 함께 고친다(새 줄은 `out` 없이 쓰고 `RULES_WRITE=1`로 채운 뒤 사람이 확인). `src/domain`에 함수를 더하면 JSDoc으로 입력·결과 모양을 적고 `npm run check:types`를 통과시킨다. 화면 테스트를 새로 만들면 `from conf import target`으로 주소를 받고 `run_all.py`의 SUITES에 넣으며, 마지막 줄은 `결과: n / m 통과` + 실패 시 종료 코드 1. 환율 자동 갱신 규칙은 `domain/fx.js`(`shouldFetchFx`·`parseEximRates`·`decideFxSave`).
- **견적유효기간(12-21)**: 관리자 설정은 '발급일로부터 N개월'(1~12, 기본 1, 저장 'N개월'), 견적서에는 'YYYY-MM-DD까지' 날짜. 규칙은 `domain/quoteValid.js`(달 끝은 그달 마지막 날: 1/31 → 2/28), 렌더러·신청서 금액 기준 견적 판정이 같은 함수를 쓴다.
- **입력 칸 공용(12-22)**: 사업자등록번호 칸은 `<input v-bizno v-model=…>`(숫자만 쳐도·붙여넣어도 000-00-00000, 휴대폰 숫자 자판), 전화번호 칸은 `<input v-tel …>`(010-1234-5678·02-123-4567, 검증 없음, `domain/tel.js`), 휴대폰 칸은 `<input v-mobile …>`(010을 빼고 쳐도 010을 붙임) — 둘 다 `composables/inputMask.js`, 확인 숫자 규칙은 `domain/bizno.js`(시험 값 `rules/bizno.json`, 이미 가입한 회사 번호는 통과). 파일 고르기 칸은 `<input type="file" v-file>`(브라우저 언어와 상관없이 한국어 [파일 선택] + 파일 이름, `composables/fileInput.js`) — 새 칸도 이것을 쓴다.
- 목업(`site/`)은 2026-12-19부터 **보관용**이다(화면 맨 위에 안내 띠). 화면 모양·기능의 기준은 테스트 앱이며, 새 요구사항은 테스트 앱에 바로 반영한다.

## 9. 테스트 계정

| 구분 | 아이디 | 권한 |
|---|---|---|
| 회원 | hong01 | 구매자 |
| 관리자 | lead | 본부장/팀장(LEAD) — 판매자 정보·담당자 변경·관리자 계정 가능 |
| 관리자 | head, kim, lee | 실무 담당자(STAFF) |
| 관리자 | park | 잠긴 계정(잠금 해제 테스트용) |

비밀번호는 모두 `test1234!`. 관리자 로그인과 회원가입의 인증코드, 임시 비밀번호는 메일 대신 화면에 표시된다. 회원도 5번 틀리면 잠기며, [아이디·비밀번호 찾기]에서 임시 비밀번호를 받으면 풀린다(hong01 이메일 hong@example.com). 새 비밀번호는 영문·숫자·특수문자를 모두 넣어 8~20자.
