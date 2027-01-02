# 개발 메모 — 폴더·작업 방법·알려진 주의점

AGENTS.md(규칙 요약)에서 옮겨 온 자세한 내용(2026-12-22). 이 일을 할 때 이 문서를 먼저 본다.
처음 보는 사람은 `docs/dev/code-guide.md`(코드 읽는 법)부터.

## 1. 폴더 구조

```
docs/                    요구사항·화면 목록·화면 설명·개발 문서(dev/)·개발계획(dev-plan.md)
site/                    목업 (GitHub Pages /, /full/) — 2026-12-19부터 보관용, 고치지 않음
tools/build_full.py      목업 HTML 생성 (보관용, V='64')
db/schema.sql            운영 PostgreSQL DDL
db/crypto-columns.json   암호화 칸 목록 (테스트 앱·운영 공용)
data/                    초기 데이터(JSON, 테이블당 1파일) + files/ (데이터 저장소와 같은 내용)
rules/                   업무 규칙 시험 값 표(JSON, 금액·번호·권한·CAS·환율·서비스 중지) — 운영 서버도 같은 표로 시험 (rules/README.md)
app/                     테스트 앱 (Vue 3 + Vite 8)
  src/api/service/*.js   업무 로직 = 운영 서버 서비스의 기준 구현(같은 이름·같은 규칙으로 옮긴다)
  src/api/testService.js 테스트 서비스를 모두 불러오는 유일한 입구. 운영 빌드에서는 빈 파일로 바뀐다(2-2-1)
  src/prod/noTestCode.js 운영 빌드에서 테스트 전용 파일 대신 들어가는 빈 껍데기
  src/api/index.js       화면은 반드시 api.<기능>() 으로만 호출 (파일 DB 직접 접근 금지)
  src/api/routes.js      기능 ↔ 운영 REST 경로 대응표
  src/api/server/        서버 연결 때만 쓰는 부분: adapters.js(서버와 화면의 모양 맞춤), lists.js(한 페이지씩 받는 목록과 정렬·찾기 칸), pagedRows.js
  src/api/store/         저장소 구현: github(토큰) / readonly / local(브라우저) / (운영은 src/api/rest.js)
  src/api/secure/        보안: crypto.js(암호화·지문·PBKDF2·보안 난수), fieldCrypto.js(칸 단위), testKeys.js(테스트 전용·공개 키)
  src/seo.js             검색 노출: 화면별 제목·설명·noindex·구조화 데이터 (docs/dev/seo.md)
  src/content/guide.js   이용 안내 4쪽 문구와 접수 후 예상 기간(초안, 현업 검토)
  src/components/TestNote.vue  테스트 버전 전용 안내 상자 (운영에서 숨김)
  src/components/MockGrid.vue, AgList.vue  구매자 목록 / 관리자 목록(AG Grid 무료판, 12-21) — 쓰는 법 같음, 기간 조회는 composables/dateRange.js 공용
  src/composables/adminTabs.js 관리자 탭(최대 7개)·새로고침·저장 안 한 내용 보호(useDirty)·숨은 탭 단축키 차단(useWindowEvent) (docs/screens/SCR-A-00.md)
  scripts/seo-files.mjs, prerender.py  robots·sitemap·llms.txt·404.html 생성 / 공개 화면 사전 렌더링
  src/domain/device.js   휴대폰 판단(관리자 화면은 PC 전용) — 운영 서버도 같은 규칙
  src/domain/search.js   검색·CAS 번호 규칙(표준 모양·확인 숫자) — 검색과 관리자 상품 저장이 함께 씀
  src/domain/numbering.js, permission.js  견적번호·신청서 문서번호 / 권한 판정 규칙 (서비스가 부름, 시험 값 rules/)
  src/domain/types.js    자료 모양 정의(JSDoc) — 코드 형태 검사·OpenAPI의 바탕
  src/domain/rules.test.js  rules/*.json 실행기
  src/domain/order.js    금액 규칙(후발등록·변경등록) — 화면·서비스·문서가 모두 이것만 쓴다
  src/domain/docs-render.js  견적서·신청서 그리기의 입구(createDocs, 화면 미리보기·PDF 공용, 아래 2-3)
  src/domain/docs-v2.js  견적서·신청서 본문의 입구 / quoteBody.js 견적서 본문 / applicationBody.js 신청서 본문 / docShared.js 둘이 함께 쓰는 계산 / quoteFrame.js 견적서 위·아래 / quotePaginate.js 견적서 쪽 나누기 / docText.js 글자 도구
  src/styles/style.css, full.css  화면 디자인 원본 (목업에서 옮겨 옴)
  public/img/            로고 이미지
  src/views/buyer, admin 화면
  tests/                 화면 자동 테스트(Python + Playwright), fakegh.py(GitHub 흉내), conf.py(대상 주소), run_all.py(전체 실행)
```

## 2. 작업 방법

### 2-1. 실행
```powershell
cd app
npm ci          # 처음 한 번
npm run dev     # http://localhost:5173/loa-site-ui/app/
```
노트북 서버에 연결해 띄우기: 서버(`C:\dev\loa-site-api`의 `start.ps1`)를 켜 둔 채로 `npm run dev:server`. 화면 아래 띠에 '노트북 서버'라고 나온다. 설정은 `app/.env.server`, `/api` 주소는 Vite가 8080으로 넘긴다.

### 2-1-1. 코드 모양 (2026-12-22)
- 코드는 **Prettier**로 정리한다(한 줄 120자, 설정 `app/.prettierrc.json`). 고친 뒤 `npm run format`, 배포 검사 `npm run check:format`이 어긋나면 배포가 멈춘다.
- 안 쓰는 코드·없는 이름은 **ESLint**(`npm run lint`, 설정 `app/eslint.config.mjs`)가 잡는다(12-23). 규칙을 끄는 주석(`eslint-disable`)은 쓰지 않는다.
- 한 줄에 여러 일을 몰아 쓰지 않는다. 이름은 뜻이 드러나게. 처음 보는 사람을 위한 안내는 `docs/dev/code-guide.md`.

### 2-2. 빌드·테스트 (고친 뒤 항상 — 화면 테스트는 **영향 범위 묶음만**. 전체 `run_all.py`는 AGENTS.md 5장 조건: 사용자가 요청할 때, 또는 공통 부품·저장소·라우터를 고쳤을 때 묻고 나서)
```powershell
cd app
npm run build          # 반드시 npm run 으로 실행 (npx vite build 는 목업 CSS 복사를 건너뜀)
npm test               # 단위 테스트 (업무 규칙 시험 값 표 rules/ 포함)
npm run check:types    # 코드 형태 검사 (src/domain, JSDoc + TypeScript)
npm run check:schema   # DDL ↔ 데이터 파일 구조 일치
npm run lint           # 코드 검사(ESLint): 오류 = 배포 멈춤, 경고 = 긴·복잡한 함수(배포는 됨)
npm run format         # 코드 모양 자동 정리(고친 뒤 실행 — 파일을 바꿈)
npm run check:format   # 모양이 맞는지 검사만(배포 검사가 이것을 씀 — 어긋나면 npm run format)
npx vite preview --port 4173      # 다른 창에서 띄워 둔 채로
python tests/e2e_phase1.py        # 기본 흐름
python tests/e2e_buyer.py         # 구매자 화면 전체
python tests/e2e_admin.py         # 관리자 화면·권한 (GH_LAG=3 을 주면 GitHub 저장 지연 흉내로 실행)
python tests/e2e_inquiry.py       # 문의·1,000톤 이상·적용 환율
python tests/e2e_order.py         # 후발등록·변경등록 금액·견적서·신청서·가격 권한
python tests/e2e_quote.py         # 견적 금액 일치(가격 변경 확인, 신청서 = 유효기간 안 견적 금액)
python tests/e2e_security.py      # 보안(잠금·암호화 저장·메일 가림·30분 자동 로그아웃, 약 40초)
python tests/e2e_seo.py           # 검색 노출(제목·설명·구조화 데이터·noindex·가격 비노출)
python tests/e2e_tabs.py          # 관리자 대시보드·탭(최대 7개)·새로고침
python tests/e2e_lists.py         # 관리자 목록 위 검색 조건(TC-S)·목록 공통 기간 조회·업무메일/시스템 메일·관리자 계정 잠금·칸 순서·가격 이력 표·상품 엑셀
python tests/e2e_preprod.py       # 예전 '운영 전 확인' 12건(동시 저장·읽기 전용·물질 22개 견적서 쪽 나눔 등, 약 3분)
python tests/e2e_aggrid.py        # 관리자 목록 AG Grid(감사로그 1,500건: 페이지 크기·정렬·칸 필터·엑셀·기간, 14개 화면, 칸 안 버튼)
python tests/e2e_ops.py           # 서비스 중지 안내·담당자 변경 메일(원래·새)·상품 일괄 등록 양식(가이드 접기·칸 검사)·메일 칸 순서
python scripts/prerender.py       # (선택) 공개 화면 사전 렌더링 확인 — 배포(Actions)에서는 자동
python tests/run_all.py           # 위 화면 테스트 전부를 차례로 실행하고 표로 결과 (대상 주소: 명령 뒤 주소 > APP_URL > localhost:4173, --only buyer,admin / --skip-slow)
```
결과는 `docs/dev/test-cases.md` 맨 아래에 적는다.

### 2-2-1. 운영용 빌드 (12-26)
```powershell
cd app
npm run build:prod      # 결과: app/dist-prod/ (Git에 올리지 않음). 테스트 사이트용 dist/ 와 따로
```
- 테스트 서비스, 공개된 테스트 키, [데이터 연결] 화면, 안내 상자를 뺀다. 파일을 바꿔 끼우는 목록은 `scripts/no-test-code.mjs`, 대신 들어가는 빈 파일은 `src/prod/noTestCode.js`.
- `<TestNote>`는 숨기는 것이 아니라 빌드할 때 글자까지 지운다. 그래서 **테스트 계정 같은 안내는 반드시 `<TestNote>` 안에** 쓴다.
- **개발서버용**은 `node scripts/build-prod.mjs --dev`(결과 `app/dist-dev/`). 운영용과 같은 방법과 검사로 만들고 "개발" 표시와 검색 차단만 다르다(NFR-11).
- 마지막에 `scripts/check-prod.mjs`가 만든 파일을 훑는다. 금지한 글자가 하나라도 있으면 `dist-prod/`를 지우고 실패한다. 화면이 `api/service`, `api/store`, `api/secure`를 직접 불러와도 실패한다. 함께 쓸 함수는 `src/domain/`에 둔다.
- 운영용 파일을 노트북 서버에 연결해 시험하는 방법은 `docs/dev/test-cases.md`의 '서버에 연결한 화면 시험'.
- **고정 기다림 대신 `settle`**(12-25): 화면 내용이 0.3초 동안 바뀌지 않으면 바로 다음으로, 늦어도 정한 시간까지만 기다린다(`tests/conf.py`). `e2e_lists.py`에 적용(4분 19초 → 2분 44초). **저장·삭제 뒤에는 쓰지 않는다**(화면이 멈춰도 뒤에서 자료를 쓰는 중이라 가끔 실패함. `saved`로 정해진 시간을 기다림). 로그인처럼 화면이 멈춘 채 계산하는 곳은 `wait_for_selector`로 결과를 직접 기다린다. 다른 묶음을 바꿀 때는 바꾸기 전 출력을 저장해 두고 비교한다.
- **할 일이 끝날 때까지 기다리는 `idle`**(12-26): `conf.py`의 `IDLE_JS`를 창에 넣고 `await idle(pg)`로 쓴다. 화면 변화·스크롤·저장·암호화 계산·통신·0.8초 이하 예약 작업이 모두 끝나고 0.15초 동안 조용하면 넘어간다(최대 15초). 뒤에서 도는 일까지 보므로 **저장 뒤에도 쓸 수 있다**. admin·buyer·order에 적용. `IDLE_JS`를 넣지 않은 창에서는 정한 시간만큼 기다린다. 시각을 고정한 창(`clock`)에는 넣지 않는다.
- **주제만 골라 돌리기**(12-25): `python tests/run_all.py --only ops --part stop` (운영 묶음의 주제: `stop` 서비스 중지, `owner` 담당자, `import` 일괄 등록, `excel`, `traffic` 유입 통계). 주제마다 새 브라우저에서 로그인부터 시작한다(`conf.py`의 `run_parts`). 다른 묶음도 고칠 때 이 모양으로 나눈다. 시험을 고치면 고쳐졌는지 보고 → 그 주제만 돌리고 → 마지막에 묶음을 한 번 돌린다.
- 새 확인 항목은 되도록 단위 시험이나 서버 시험에 넣는다(화면 시험은 느리다).
- **날짜에 따라 결과가 바뀌는 테스트 금지**: 공지 팝업·견적 만료처럼 오늘 날짜에 기대는 확인은 `page.clock.set_fixed_time(...)`으로 날짜를 고정하거나 시험 중에 날짜를 만들어 쓴다(12-22 TC-P-10이 날짜가 지나 실패한 일).

- **전체 테스트는 메모리를 보고(12-24)**: 남은 메모리가 3GB보다 적으면 2묶음도 멈춘다(실제로 중단됨). 한 묶음씩 차례로 돌린다. `admin-gh3`은 따로 빠뜨리기 쉬우니 전체 테스트 때 꼭 넣는다.
- **배포가 `No artifacts named "github-pages"`로 실패하면**(12-24) 코드 문제가 아니라 GitHub의 일시 오류다. 검사·빌드가 통과했는지 보고 Actions 화면에서 [Re-run jobs]를 누르거나 다음 커밋을 올린다. 배포 뒤에는 화면이 실제로 바뀌었는지 확인한다.
- **화면 테스트는 한 번에 한 묶음**(12-26에 바꿈): 서버와 화면을 켜 둔 채 두 묶음을 동시에 돌리자 메모리 부족으로 모두 멈췄다. 예전 기록(12-24): 3묶음을 함께 돌리면 PC가 바빠 관리자 묶음이 시간 초과로 멈춘 일이 있다. 멈춘 묶음은 혼자 다시 돌려 진짜 오류인지 가린다. 로그인처럼 다음 단계의 바탕이 되는 일은 정해진 시간만 기다리지 말고 끝난 것을 확인하고 넘어간다.
- **가끔 실패하는 화면 시험**: 새 창(`new_context`)을 만들 때 `localStorage`의 `loa.datamode`를 `local`로 넣었는지 먼저 본다. 빠지면 GitHub에서 자료를 읽어 인터넷이 느릴 때 실패한다(12-26 admin 휴대폰 시험).
- **저장된 파일 링크는 `components/FileLink.vue`**(12-26): `<a :href="fileUrl(...)">`를 직접 쓰면 실패했을 때 새 창에 오류 글자가 뜬다. 코드에서 받을 때는 `composables/file.js`의 `downloadFile`·`openFile`을 `run()` 안에서 부른다.
- **개발 화면은 하나만 켤 수 있다**: 5173이 켜져 있으면 Vite가 5180을 막는다. 시험은 켜진 주소를 명령 뒤에 붙여 돌린다.
- **오류를 고칠 때**: 테스트를 먼저 만들어 고치기 전 판에서 실패하는지 보고, 고친 뒤 통과하는지 본다(12-24 TC-ORD-83).

**점검 도구**(`app/tests/tools`, `run_all.py`에는 들어 있지 않음. 필요할 때만 실행, 사진은 PC 임시 폴더 `loa-check`에 남음)
```powershell
python tests/tools/check_phone.py            # 휴대폰 대표 화면 5개(샘플). 전체 30개 × 2폭은 --full: 글자 겹침·옆 넘침·카드 밖 입력칸 찾기 (약 1분)
python tests/tools/check_phone.py webkit     # 같은 점검을 아이폰 사파리와 같은 엔진으로
python tests/tools/check_pdf.py              # 견적서·신청서 PDF 2개(샘플). 10개 전부는 --full: 쪽수, 쪽 사이에서 잘린 글자 (webkit · firefox 도 가능)
python tests/tools/check_pc.py before        # PC 화면 사진(고치기 전 판을 띄워 두고)
python tests/tools/check_pc.py after before  # 고친 뒤 다시 찍어 전과 비교 — 휴대폰용 수정이 PC에 영향 없는지
```

### 2-3. 견적서·신청서 문서를 고칠 때
1. 견적서 본문은 `app/src/domain/quoteBody.js`, 신청서 본문은 `applicationBody.js`, 견적서 위·아래는 `quoteFrame.js`, 쪽 나누기는 `quotePaginate.js`, 모양은 `app/src/styles/full.css`를 고친다. 지금은 발급 문서도 지금 코드로 다시 그리므로 고치면 이미 발급한 테스트 문서도 바뀐다. 운영을 시작한 뒤에는 문서 버전 `v`를 올린다(`docs/dev/data-model.md`).
   - 모양을 바꾸지 않는 정리라면 고치기 전후의 HTML과 PDF를 비교해 똑같은지 확인한다.
2. 견적서는 **구매자(견적 카트)와 관리자(견적서 발급이력 재출력)** 양쪽에서, **화면 미리보기와 PDF** 둘 다 확인한다. 신청서도 미리보기와 PDF를 둘 다 확인한다.

### 2-4. 데이터 구조를 바꿀 때
`db/schema.sql`, `data/*.json`, 데이터 저장소(`../loa-site-data`)를 같이 고치고 `npm run check:schema`로 확인한다. `docs/dev/data-model.md`도 맞춘다.

### 2-5. 운영 이관을 위한 원칙
- 화면은 `api.*`만 부른다. 업무 규칙(권한·검증·번호 매기기·스냅샷)은 `src/api/service`에 둔다 → 운영 서버(Spring Boot + MyBatis) 서비스로 그대로 옮긴다.
- 권한 검사는 화면 버튼 잠금 + 서비스 내부 검사(`requireAdmin(true)` = 본부장/팀장 전용) 둘 다.
- 발급 문서(견적서·신청서)는 발급 당시 값을 `snapshot_json`에 저장한다(NFR-09).
- 메일: 테스트 사이트는 보내지 않고 `tb_mail_log`에 기록하고 인증코드를 화면에 표시한다. 서버는 실제로 보낸다(`loa.mail.mode`: 기록만·시험·운영). **문구는 두 곳에 있다**: 테스트 사이트 `api/service/mailText.js`, 서버 `mail/AccountMails`·`ApplicationMail`·`InquiryService`·`ProductOwnerMail`. 고칠 때 함께 고친다.
- **공휴일 목록**: 서버 `src/main/resources/holidays.txt`. 해마다 6~7월에 다음 해 달력자료가 나오면 더한다(2027년까지 넣음). 그해 목록이 없으면 서버가 켜질 때 기록에 경고가 남는다.
- `index.html`의 아이콘 주소는 `/favicon.svg`처럼 적는다. `%BASE_URL%`을 붙이면 노트북 개발 화면에서 앞 주소가 두 번 붙어 안 나온다(12-25).
- 외부 API(주소 검색·환율·메일)는 테스트 사이트의 테스트 범위에서 제외한다. 주소는 예시 목록, 환율은 관리자가 환율 설정에서 입력한 값(`tb_fx_rate`)을 쓴다.

## 3. 알려진 주의점
- **창 글자 크기(2027-01-03)**: 작은 창의 제목 16px과 버튼 13.5px은 `Modal.vue`가 알아서 맞춘다. 묻거나 알리기만 하는 창에는 `compact`를 주고(본문 13px), 꼭 볼 한 줄은 `cm-key`(15px), 작은 설명은 `cm-sub`(12px)를 쓴다. 창 안에 글자 크기를 직접 적지 않는다. 입력칸이 있는 창에는 `compact`를 쓰지 않는다(아이폰이 16px보다 작은 입력칸에서 화면을 확대함).
- 목록 부품에 넘기는 `rows`는 테스트 방식에서는 배열, 서버 연결에서는 `pagedRows` 손잡이다. 화면에서 `list.value.filter`처럼 배열로 다루지 않는다. 위쪽 조건은 `:filter`(배열)와 `:query`(서버)에 **둘 다** 적고, 전체 줄이 필요하면 목록의 `allRows()`를 쓴다. `key`와 서버 칸 이름이 다르면 칸 정의에 `srv`를 적는다.

- **오늘 날짜(12-24)**: `new Date().toISOString()`은 세계 표준시라 한국 시간 오전 9시 전에는 전날이 된다. 오늘 날짜·일시는 `domain/format.js`의 `localYmd`·`localDt`를 쓴다.
- **휴대폰 점검은 샘플만(12-24 상무 결정)**: 평소에는 `--full` 없이 돌리고 고친 화면이 샘플에 없으면 그 화면만 따로 본다. 상무가 "full test"라고 할 때 `--full`과 `run_all.py` 전체를 돌린다.
- **브라우저마다 다른 점(12-24)**: 크롬만 보면 아이폰 문제를 놓친다. 휴대폰·PDF를 고치면 `webkit`으로도 점검한다(처음 한 번 `python -m playwright install webkit firefox`). 파이어폭스 점검은 다른 검사와 동시에 돌리면 브라우저가 죽을 수 있어 혼자 돌린다. 이 도구로도 아이폰의 글자 자동 확대·화면 밀림은 그대로 재현되지 않으므로 실제 기기 확인이 필요하다.
  - 문서를 줄여 보일 때 CSS `zoom`을 쓰지 않고 `transform: scale`을 쓴다(아이폰에서 글자와 칸이 따로 줄어 겹침).
  - PDF 쪽 나누기는 `domain/pdfLayout.js`가 한다. 위치는 화면이 아니라 문서 맨 위를 기준으로 잰다(화면이 밀려 있으면 빈 쪽이 생김). 신청서는 쪽마다 정확한 높이의 상자에 담는다(오차가 쌓이면 제목이 두 쪽에 걸쳐 잘림).
  - 견적서는 `domain/quotePaginate.js`가 먼저 쪽에 맞춘다. 글이 쪽을 거의 채우면 맨 아래 여백만 넘어가 빈 쪽이 붙으므로 `trimBottomPadding`이 여백을 줄인다(12-30). 비고 문구를 늘렸으면 `tests/tools/check_pdf.py`로 쪽수를 본다
  - 신청서 글꼴에는 `&nbsp;` 글자가 없어 파이어폭스에서 네모로 찍힌다. 빈칸은 `white-space: pre`로 넣는다.
  - 휴대폰 입력칸 글자는 16px 이상(작으면 아이폰이 화면을 확대해 옆으로 밀림).
- **아이폰 입력칸(12-24)**: 아이폰 사파리는 입력칸 기본 폭이 PC 크롬보다 넓어, PC에서 휴대폰 크기로 볼 때는 멀쩡해도 실제로는 넘칠 수 있다. 입력칸이 든 가로 배치에는 `min-width: 0`을 준다. `check_phone.py`는 입력칸 폭을 일부러 넓혀 확인한다.
- **휴대폰 모양(12-24)**: `table.grid` 칸은 줄바꿈이 꺼져 있어(`nowrap`) 휴대폰에서 화면이 옆으로 넘칠 수 있다. 화면이 넘치면 창(미리보기)도 밀려 버튼이 눌리지 않는다. 휴대폰용 모양은 `@media (max-width: 600px)` 안에만 쓰고, 신청서는 `:not(.pdfmode)`를 붙여 PDF가 바뀌지 않게 한다.
- **GitHub 저장 직후 읽기 지연**: 저장 직후 몇 초간 GitHub가 이전 내용을 돌려줄 수 있다. `githubStore.js`가 이 브라우저가 방금 저장한 내용을 우선 쓰도록 처리돼 있다. 저장 관련 코드를 고치면 `GH_LAG=3`으로 관리자 테스트를 돌려 확인한다.
- **배포 중 열린 화면**: 배포하면 이전에 열린 화면이 옛 파일을 찾다 실패할 수 있어 자동 새로고침이 들어 있다. 사용자에게는 배포 후 **Ctrl+F5**를 안내한다. 사용자가 테스트 중일 때는 배포 전에 알린다.
- **워터마크**: `domain/docs.js`의 `wmPage`가 로고를 쪽 가운데에 한 번 넣는다. 진한 로고(화산협)는 `wash()`로 원본 Word의 '희미하게'와 같은 색(208,221,243)으로 바꾸고, 옅은 로고(티오이십일)는 94%로 원본(208,228,241)에 맞춘다.
- **화면 테스트에 시간 제한을 짧게 걸지 않는다**: 제한에 걸려 끝나면 `Page crashed`로 보여 앱 오류나 메모리 부족으로 오해하기 쉽다(12-26에 또 겪음. `timeout`으로 끊으면 종료 코드가 124). quote 묶음은 62초. lists 묶음은 약 5분(12-24).
- **신청서 저장 테스트**: 견적서와 조건이 다르면 [저장] 대신 [견적서 다시 받기]가 나오므로 화면 테스트에서는 `#save`를 직접 누르지 말고 `conf.py`의 `save_app(pg)`를 쓴다.
- **목록 기간 조회(12-20, FR-32)**: (아래 `MockGrid` 설명은 관리자 목록 `AgList`에도 똑같이 적용 — 두 부품은 속성·슬롯이 같다) 날짜 칸이 있는 목록은 화면마다 날짜 칸을 따로 만들지 말고 `MockGrid`(관리자는 `AgList`)에 `date-key`를 준다(여럿이면 `[{ key, label }]`로 기준 선택). 엑셀 내려받기는 `ref`의 `visible`(화면에 걸러진 줄)을 쓴다. 빠른 버튼은 오늘·7일·전체(12-26, `composables/dateRange.js`의 `QUICK` 한 곳). 유입 통계 화면의 버튼은 따로다. 한 쪽의 처음 줄 수는 `page-size`(기본 20). 날짜가 빈 줄도 늘 보여야 하면 `date-keep-empty`(예: 구매요청의 날인본 대기).
- **보고서 형식 엑셀(12-21)**: 정산 보고서·상품 목록처럼 꾸민 엑셀은 `src/composables/reportSheet.js`(제목·요약·머리글·칸 서식 도구, ExcelJS는 필요할 때만 불러옴)로 만든다. 보고서마다 파일이 하나다: `settlementReport.js`(정산), `productReport.js`(상품 목록), `importTemplate.js`(일괄 등록 양식). 단순 목록 엑셀은 지금처럼 `xlsx.js`. 정산 금액·환율은 서비스 `settlementRows`가 날인본으로 올라온 신청서 저장본에서 계산한다(다시 계산 금지).
- **관리자 목록 = AG Grid(12-21)**: 관리자 화면의 목록 14개는 `AgList.vue`(AG Grid v37 무료판), 구매자 목록 5개는 `MockGrid.vue`(휴대폰·검색 노출 때문). 두 부품은 쓰는 법이 같다(cols·#c슬롯·#tools·#tools-end·ref의 visible·range) — 새 관리자 목록은 `AgList`를 쓴다. 칸 id는 `c0, c1 …`, 칸 필터는 머리글의 필터 아이콘(깔때기, 12-23 상무 확인 — 머리글 아래 입력 줄 방식은 쓰지 않음). 칸 너비는 내용에 맞추되, 합이 표보다 넓으면 긴 글자 칸부터 140px까지 줄이고 … + 마우스를 올리면 전체(긴 견적 때문에 금액·견적번호가 밀린 문제, 12-23). 코드를 글자로 바꿔 보여 주는 칸은 `v`로 글자를 주면 필터·정렬·찾기가 그 글자로 된다. 쓰는 기능만 등록하므로(`ModuleRegistry`) 숫자·날짜 칸 필터 등을 쓰려면 모듈을 더한다. 칸 안 슬롯은 span 하나로 감싸 그린다(AG Grid는 첫 요소만 붙임). 화면 테스트는 `conf.py`의 `ROW_JS`·`ROWS_JS`(줄 → 칸을 탭으로 이은 글자)·`HEADS_JS`를 쓴다. 기간 조회 규칙은 `composables/dateRange.js` 공용.
- **메일 이력·가격 이력(12-21)**: 수신메일은 `/admin/mails`(업무메일 이력, 구매·견적 메뉴)와 `/admin/sys-mails`(시스템 메일, 보안 메뉴)로 나뉘며 같은 `Mails.vue`가 주소로 구분하고 서비스 `listMails({ group })`가 거른다. 가격 변동 이력은 `PriceHistView.vue`(항목 × 시점 표, 서비스 `getPriceHistory` → `{ cols, items, log }`)를 상품 목록 팝업과 상품 수정 화면이 함께 쓴다. 목록 도구 줄의 '표 안에서 찾기' 오른쪽에 버튼을 둘 때는 `MockGrid`의 `#tools-end` 칸을 쓴다. 엑셀 내려받기 범위 창은 `.xl-box`(full.css) 모양을 쓰고, 화면 조회 기간은 `MockGrid`의 `range`(ref로 읽음)에서 가져온다.
- **관리자 내 정보(12-21, SCR-A-16)**: `/admin/me`, 오른쪽 위 이름 링크. 서비스 `getMyAdmin`·`updateMyAdmin`(이메일 변경은 현재 비밀번호 필요)·`changeAdminPassword`.
- **관리자 탭(12-20, FR-77)**: 관리자 화면은 탭으로 보관(KeepAlive)되어 숨어 있어도 살아 있다. 새 관리자 화면에서 `window`에 키보드·창 크기 이벤트를 붙일 때는 `useWindowEvent`(숨으면 자동으로 뗌)를, 저장 안 한 내용 확인은 `onBeforeRouteLeave` 대신 `useDirty`를 쓴다(`src/composables/adminTabs.js`). 데이터는 `onMounted`에서 읽으면 [새로고침]이 그대로 다시 실행한다.
- **서비스 중지 안내(12-21, FR-80)**: 설정은 `tb_service_notice`(2행: 구매자 사이트, 관리자 사이트), 상태 규칙은 `src/domain/serviceNotice.js`. 라우터가 화면 이동마다 확인(30초 캐시, `composables/serviceNotice.js`)해 중지 중이면 `/maintenance`(SCR-P-08)로 보낸다 — 관리자 주소·[데이터 연결]은 예외. 정적 안내 파일은 `public/service-down.html`(이름을 `maintenance.html`로 하면 `/maintenance` 주소와 겹침). 운영 503 처리는 `docs/dev-plan.md` 10-3.
- **관리자 사이트 중지(12-31, FR-80)**: 라우터의 `adminStopped`가 실무 담당자를 `/admin/maintenance`로 보낸다. `/admin/login?lead=1`은 본부장·팀장용이라 늘 열린다. 서버는 `ServiceStopFilter`(요청)와 `AdminLoginService`(로그인)가 막는다. 읽는 주소가 `/api/auth/admin/`에 있는 것은 로그인 전에도 읽어야 하고 회사 IP 제한을 함께 받기 때문이다.
- **관리자 매뉴얼(12-31, FR-93)**: 글은 `src/content/adminGuide/`, 고치는 법은 그 `index.js` 맨 위. 고친 장은 `ver`를 올리고 `change`를 적어야 NEW가 뜬다. 메뉴가 빠지거나 '구매자 화면에 미치는 영향'이 없으면 단위 시험이 실패한다. 버전과 바뀐 내용은 `src/content/release.js`.
- **메일 바로 가기 주소**: 서비스 함수에서 `siteLink('/admin/requests/3')`(common.js)를 쓴다. 운영은 `VITE_SITE_URL`(https://loahub.net, 12-21 도메인 결정·구매) 기준. 메일 이력 창은 본문 주소를 `escHtml` 뒤 링크로 바꾼다.
- **상품 일괄 등록 양식(12-21)**: `importTemplate.js`의 `downloadImportTemplate`(ExcelJS). 작성 가이드는 줄 묶기로 접어 두고, 보호된 시트에서는 [+]가 눌리지 않아 입력 시트를 보호하지 않는다(2027-01-01). 대신 머리글 이름이 바뀐 파일은 `importForm.js`의 `missingHeaders`가 막는다. 시트의 `outlineProperties`는 넣지 않는다(엑셀이 파일을 열지 못함). 읽을 때는 'CAS No.' 칸이 있는 줄을 머리글로 찾고 칸 이름으로 읽으므로 칸을 늘려도 예전 양식이 읽힌다. 칸 검사는 서비스 `previewImport`. 등록(12-26)은 `productImport.js`가 100건씩 나눠 `commitImport`로 보낸다(담당자 메일 없음). 서버는 묶음 하나가 트랜잭션 하나이고 상품마다 저장 지점(NESTED)을 두어 실패한 상품만 되돌린다. 오류와 주의 규칙은 화면 `domain/productImport.js`와 서버 `ProductImportRules`에 있고 시험 값은 `rules/product-import.json` 하나로 맞춘다(고치면 서버 `src/test/resources/rules/`에도 복사). 고르기 목록은 칸마다 넣지 말고 열 범위에 한 번만 건다(5,000줄이라 파일이 커짐). 검증도 200건씩 나눠 보내 진행률을 보여 주며(`checkInBatches`), 묶음이 달라도 CAS 중복을 찾도록 앞 묶음의 번호를 `earlier_cas`로 함께 보낸다. 앞쪽 상품 칸을 늘릴 때는 `importForm.js`의 COLUMNS와 `importTemplate.js`의 ORDER에 더하고 예시 값과 칸 너비를 같은 차례로 더한다.
- **일괄 등록의 색칠된 엑셀(12-26)**: `composables/importReview.js`가 올린 엑셀을 ExcelJS로 다시 열어 걸린 칸만 칠하고 맨 앞에 '검증 결과' 시트를 붙인다. 함정: ① 시트에 `outlineProperties`가 있으면 ExcelJS가 속성을 표준과 다른 순서로 적어 **엑셀이 파일을 열지 못한다**(openpyxl은 열어서 자동 시험만으로는 못 찾음). 저장 전에 지운다. ② 여러 칸이 모양 하나를 함께 쓰므로 `cell.fill`만 바꾸지 말고 `cell.style`을 복사해서 바꾼다. ③ 엑셀 파일을 만드는 코드를 고치면 실제 엑셀로 한 번 열어 본다. "맞음"은 CAS와 주의 글이 모두 같을 때만 인정하므로 주의 문구를 고치면 예전 파일의 "맞음"은 풀린다.
- 데이터 저장소에 아직 없는 새 테이블은 토큰 모드에서도 앱에 포함된 초기값으로 읽히고, 처음 저장할 때 파일이 생긴다(`githubStore.load` 404 처리).
- **이관 준비(12-21, dev-plan 8-2)**: 업무 규칙(금액·번호·권한·CAS·환율·서비스 중지)을 바꾸면 `rules/*.json`도 함께 고친다(새 줄은 `out` 없이 쓰고 `RULES_WRITE=1`로 채운 뒤 사람이 확인). `src/domain`에 함수를 더하면 JSDoc으로 입력·결과 모양을 적고 `npm run check:types`를 통과시킨다. 화면 테스트를 새로 만들면 `from conf import target`으로 주소를 받고 `run_all.py`의 SUITES에 넣으며, 마지막 줄은 `결과: n / m 통과` + 실패 시 종료 코드 1. 환율 자동 갱신 규칙은 `domain/fx.js`(`shouldFetchFx`·`parseEximRates`·`decideFxSave`).
- **견적유효기간(12-21, 12-28)**: 관리자 설정은 '발급일로부터 N개월'(1~12, 기본 1, 저장 'N개월') 또는 마지막 날짜(`valid_until_dt`). 개월 값은 늘 남겨 두고, 날짜가 지났는지는 읽을 때 `validPeriodInForce`가 판단한다(예약 작업 없음). 견적서에는 'YYYY-MM-DD까지' 날짜. 규칙은 `domain/quoteValid.js`(달 끝은 그달 마지막 날: 1/31 → 2/28), 렌더러·신청서 금액 기준 견적 판정이 같은 함수를 쓴다.
- **입력 칸 공용(12-22)**: 사업자등록번호 칸은 `<input v-bizno v-model=…>`(숫자만 쳐도·붙여넣어도 000-00-00000, 휴대폰 숫자 자판), 전화번호 칸은 `<input v-tel …>`(010-1234-5678·02-123-4567, 검증 없음, `domain/tel.js`), 휴대폰 칸은 `<input v-mobile …>`(010을 빼고 쳐도 010을 붙임) — 둘 다 `composables/inputMask.js`, 확인 숫자 규칙은 `domain/bizno.js`(시험 값 `rules/bizno.json`, 이미 가입한 회사 번호는 통과). 파일 고르기 칸은 `<input type="file" v-file>`(브라우저 언어와 상관없이 한국어 [파일 선택] + 파일 이름, `composables/fileInput.js`) — 새 칸도 이것을 쓴다.
- 목업(`site/`)은 2026-12-19부터 **보관용**이다(화면 맨 위에 안내 띠). 화면 모양·기능의 기준은 테스트 앱이며, 새 요구사항은 테스트 앱에 바로 반영한다.
- **신청서 PDF 마지막 장(12-23)**: 워터마크는 쪽마다 되풀이하는 배경이라 문서 높이가 쪽 중간에서 끝나면 잘린다. `savePdf`가 v2 신청서 높이를 249mm 단위로 채운다.
- **상품 엑셀 등록(12-23)**: 가격 칸은 머리글에 있는 항목만 읽는다. 없는 칸을 빈 값으로 읽으면 기존 가격이 지워진다.

- **신청서 글꼴 이름(12-24)**: 크롬은 HY신명조를 `HYSinMyeongJo Medium`(띄어쓰기)으로만 찾는다. 이 이름을 빼면 조용히 바탕체로 바뀐다. 실제로 쓰인 글꼴은 개발자 도구 Computed 탭 맨 아래(Rendered Fonts)에서 본다. 글꼴이 없는 휴대폰은 기기의 명조체로 나온다.
- **신청서 미리보기 글꼴(12-23)**: Windows '바탕'은 작은 크기에서 점 글꼴로 그려져 PDF와 달라 보인다. `.a4doc.v2:not(.pdfmode)`를 0.04도 기울이면 윤곽선 글꼴로 그려진다(0.03도 미만은 효과 없음). 지우면 다시 달라진다.
- **가격 항목을 더할 때(12-23)**: `tb_price_item`에 넣고 `domain/priceGroups.js` 묶음에도 넣는다. 빠지면 단위 테스트가 알려 준다.
- **신청서 화면의 표는 `domain/applicationTable.js`(12-24)**: 동의 줄과 [별지 2] 표시를 실제 신청서를 그리는 `applicationBody.js`의 `costRows`에서 읽는다. 양식을 고치면 화면도 함께 바뀌므로 화면에 따로 적지 않는다. 표 모양은 `full.css`의 `.sheet`.
- **견적서 항목 이름은 `domain/order.js`의 `LINE_NM` 한 곳(12-24)**: 견적서·금액 표·가격 설정·가격 이력이 같이 쓴다. 이름을 바꾸려면 여기만 고친다.
- **목록 칸이 많아 표를 넘칠 때(12-29)**: `AgList`에 `:shrink-min="110"`(글자 칸을 줄이는 최소 너비)을 주고, 줄이면 안 되는 칸에는 `keep: true`를 준다. 너비 1,400에서 모든 칸이 보여야 한다(TC-AG-15).
- **서버에서 두 자료를 합쳐 찾을 때(12-29)**: 합친 표를 여러 칸으로 견주면 물질을 줄마다 다시 모아 느려진다(3,000건에 13초). 자료별로 나누어 번호 하나로 견준다(`IssuedQuoteMapper.xml`). 목록 SQL을 고치면 `gradlew speedTest`를 돌린다(`test`에는 들어 있지 않음).
- **찾은 순서(12-30, FR-02)**: 똑같은 것 → 시작 → 들어 있는 것. 화면은 `domain/search.js`의 `byFound`, 서버는 `mapper/Paging.xml`의 `rankKeyword`·`rankColumns`를 쓴다. 목록을 새로 만들면 찾기 조건을 `…Keyword`·`…Column` 조각으로 두고 ORDER BY 맨 앞에 순위를 넣는다.
- **금액 규칙을 고치면(12-30)** 화면 `domain/order.js`와 서버 `price/*`를 함께 고치고 `node scripts/make-golden.mjs ../../loa-site-api`로 비교 자료를 다시 만든 뒤 서버 `OrderGoldenTest`를 돌린다.
- **작업 사본(git worktree)에서 화면을 켤 때(12-30)**: `node_modules`를 본 폴더와 함께 쓰면 Vite가 본 폴더의 임시 파일(`.vite`)을 새로 쓴다. 켜 둔 화면이 있으면 `cacheDir`를 다른 곳으로 정한다.
- **긴 화면의 바로가기는 `components/SectionNav.vue`(12-24)**: `items=[{id, t}]`만 넘긴다. 구분에는 `class="panel cat"`과 id를 준다. 상품 수정은 제목 줄(`.pe-head`, 탭 아래에 붙음) 안에 두며, 구분의 `scroll-margin-top`을 그 줄 높이에 맞춘다(2027-01-01).
- **화면을 여는 동안의 마우스 모양(2027-01-01, FR-77)**: `composables/busyCursor.js`. 라우터 이동과 관리자 [새로고침]에서 시작하고 `api` 요청이 모두 끝나면 되돌린다. `api`를 거치지 않는 파일 받기는 세지 않는다.
- **가격 상자(2027-01-01)**: 상품 수정 ②의 상자는 `PriceGroupBox.vue`(항목 묶음)와 `ReferencePrice.vue`(협의체 참조권)이고 모양은 `styles/price-box.css`를 함께 쓴다. 금액 자릿수는 `domain/priceGroups.js`의 `AMOUNT_DIGITS`와 서버 `PriceInput.MAX_DIGITS`를 함께 고친다.
- `npx prettier --write src`는 약관 HTML(`src/views/static`)까지 바꾼다. 꼭 `npm run format`을 쓴다.
