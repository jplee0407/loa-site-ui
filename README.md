# LOA 참조권 구매사이트 화면 목업

LOA 참조권 구매사이트의 화면(UI) 목업과 화면 설명을 모아 두는 저장소입니다. 2026년 12월 17일 규제본부 회의에서 정한 요구사항을 바탕으로 만듭니다.

- 목업 보기: https://jplee0407.github.io/loa-site-ui/ (메인 디자인 비교)
- 전체 화면 목업: https://jplee0407.github.io/loa-site-ui/full/ (B안 · C1 블루로 39개 화면, 최종 판단용)
- **목업은 2026-12-19부터 보관용입니다(더 이상 고치지 않음). 최신 화면·기능은 테스트 앱 https://jplee0407.github.io/loa-site-ui/app/ 에서 확인합니다.**
- 목업은 화면 흐름을 확인하기 위한 것입니다. 데이터는 모두 예시이며, 실제 검색·저장·메일 발송은 하지 않습니다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | Claude Code 작업 안내: 대화 방식, 변경 반영 순서, 보안 규칙, 빌드·테스트 방법, 운영 이관 원칙 |
| [docs/requirements.md](docs/requirements.md) | 요구사항: 기능(FR-01~73), 비기능(NFR-01~11), 관리자 설정 반영표(CFG), 제외 범위, 확인 필요 사항 |
| [app/](app/) | 테스트 버전 프로그램 (Vue 3 + Vite 4, 파일 DB). 배포 주소 https://jplee0407.github.io/loa-site-ui/app/ |
| [docs/dev/](docs/dev/) | 기능 개발 요건, 테스트 케이스, API 명세, 데이터 구조 |
| [db/schema.sql](db/schema.sql) | 운영 PostgreSQL DDL (파일 DB와 같은 구조) |
| [docs/dev-plan.md](docs/dev-plan.md) | 파일 DB 테스트 단계 → 운영 개발 계획: 결정 사항, 기술 구성, 재사용 원칙, 단계별 진행 상황 |
| [docs/admin-settings-test.md](docs/admin-settings-test.md) | 관리자 설정(CFG-01~10)이 구매자 화면·문서에 반영되는지 확인하는 테스트 체크리스트와 목업 저장 위치 |
| [docs/screen-list.md](docs/screen-list.md) | 화면 41개 목록, 화면 ID 규칙, 화면 이동 흐름, 화면별 관련 요구사항 |
| [docs/screens/](docs/screens/) | 화면 설명. 화면 하나에 파일 하나 (`SCR-xx.md`) |

## 폴더 구조

```
README.md
docs/
  requirements.md        요구사항
  screen-list.md         화면 목록
  screens/SCR-xx.md      화면 설명 (화면별 1개)
site/                    GitHub Pages로 공개하는 목업
  index.html             화면 목록 (각 목업으로 이동)
  full/                  전체 화면 목업 (tools/build_full.py로 생성, 12-19부터 보관용)
  screens/SCR-xx.html    화면 목업 (화면별 1개)
  assets/                공통 스타일, 스크립트, 예시 데이터
```

## 작업 순서

1. 요구사항 분석서(원본)를 기준으로 `docs/requirements.md`를 맞춥니다.
2. 화면을 만들기 전에 `docs/screens/SCR-xx.md`를 쓰고 확인을 받습니다.
3. 확인된 화면 설명대로 `site/screens/SCR-xx.html` 목업을 만듭니다.
4. 목업을 보고 바뀐 점은 화면 설명과 요구사항에 다시 반영합니다.

### 요구사항이 바뀌거나 새로 생길 때

변경 요청은 **MD 파일 → 테스트 앱** 순서로 반영합니다. (2026-12-19부터, 목업은 보관용이라 고치지 않음)

1. 담당자(이재필)가 회의록이나 요청 사항을 전달합니다.
2. `docs/requirements.md`, `docs/screen-list.md`, 관련 `docs/screens/SCR-xx.md`, 개발 문서(`docs/dev/`)를 먼저 고치고, 아래 **Word 미반영 변경 목록**에 한 줄씩 적습니다.
3. 테스트 앱(`app/`)을 고칩니다.
4. 요구사항 분석서(Claude Doc·Word)는 요청이 있을 때 **변경 목록을 모아 한 번에** 반영하고, 버전과 개정 이력을 올립니다. 반영한 항목은 목록에서 지웁니다.

#### Word 미반영 변경 목록

| 날짜 | 바뀐 MD | 내용 |
|---|---|---|
| 2026-12-21 | docs/requirements.md FR-30·FR-32·FR-33·FR-34·FR-37·FR-58·FR-78·FR-79·8장·9장 #4, docs/screen-list.md, docs/screens/SCR-A-15.md·SCR-A-16.md(신규), docs/dev/api-spec.md, docs/dev/test-cases.md | 대시보드 제공으로 확정(제외 범위에서 삭제) · 구매요청 상태 접수완료/날인본 대기/취소 확정 · 구매요청 기간 조회는 업로드일만(신청서 발행일 칸·기준 삭제, DB 유지, 대기 건은 늘 보임) · 모든 목록 빠른 기간 버튼 1개월·3개월·전체 · 정산 엑셀 = 날인본으로 올라온 신청서 금액·환율 그대로 + 보고서 형식, 버튼은 화면 맨 위 · 관리자 비밀번호 찾기 = 임시 비밀번호 · 관리자 내 정보(SCR-A-16) 신규 · 상품 목록 엑셀 다운로드(보고서 형식) 신규 · API 대응표·테스트 케이스 현행화 |
| 2026-12-20 | docs/requirements.md FR-17·FR-25 | 견적서·신청서 PDF 파일 이름을 물질명 대신 회사명으로: 견적서_회사명_CAS_견적번호.pdf, 참조권 구매신청서_회사명_CAS_문서번호.pdf |
| 2026-12-20 | docs/requirements.md FR-21, docs/screen-list.md SCR-M-05 | 카트 버튼 이름은 [참조권 구매신청서 작성] 그대로 두고 작성 중인 신청서가 있으면 그것을 엶([신청서 이어서 작성] 이름 없앰), 마이페이지는 PDF를 안 받은 건도 [날인본 업로드] 표시(올리면 PDF 먼저 받으라는 안내), 통합 견적서 총계 '+ α' 칸 안 줄바꿈, 신청서 [별지 2] 표와 각주 간격 |
| 2026-12-20 | docs/requirements.md FR-16·21·28, docs/screen-list.md SCR-M-05·M-07-1 | 견적 카트 [물질별 견적서]를 줄마다(신청서 작성 왼쪽) 두고 그 줄 물질만 발급(아래 버튼·고르기 창 삭제), 카트 줄로 작성 중인 신청서가 있으면 [신청서 이어서 작성], 취소한 신청을 다시 작성하면 새 구매건(예전 건은 취소로 남음), 취소 건은 업로드·PDF 발급 불가 |
| 2026-12-20 | docs/requirements.md FR-28·32·33·76, docs/screen-list.md SCR-A-01·02·04·M-07-1, docs/screens/SCR-A-15.md | 날인본 대기 = 신청서 PDF를 내려받고 아직 안 올린 건(구매요청 목록·대시보드에 포함), 취소 = 올린 뒤 취소한 건만, 구매자는 날인본 올리기 전에도 취소 가능(담당자 알림 없음·목록에서 빠짐), 구매요청 목록에 신청서 발행일, 상품 목록 틀 고정(머리글 + 물질명·CAS No.), 관리자 로그인 인증코드 화면 아래 규칙 문구 삭제 |
| 2026-12-20 | docs/requirements.md FR-32·33·50·51, docs/screen-list.md SCR-A-01·02·09·10, docs/dev/data-model.md, db/schema.sql(tb_admin.upd_dt, tb_mail_log.req_type_cd·req_id) | 날짜 칸이 있는 모든 목록에 공통 기간 조회(빠른 선택 포함), 구매요청 상태 3가지(접수완료/날인본 대기/취소), 수신메일 요청자 칸·업무/시스템 메일 묶음·긴 제목 한 줄·메일 제목 물질명 30자, 관리자 계정 수정 창에서 잠금/해제·목록에 최초 등록일·최근 갱신일, 관리자 로그인 인증코드 안내 간결화 |
| 2026-12-20 | docs/requirements.md FR-76·FR-77(신규), docs/screen-list.md, docs/screens/SCR-A-15.md·SCR-A-00.md(신규), docs/dev/api-spec.md, docs/dev-plan.md 8-2 | 관리자 대시보드(로그인 후 첫 화면: 위 구매·견적·문의 이력 이번 달 건수·지난달 대비·12주 추이 그래프, 아래 내 담당 구매요청), 관리자 탭(최대 7개, 넘으면 가장 먼저 연 탭 자동 닫기, 돌아오면 보던 상태 유지)·화면 [새로고침] |
| 2026-12-20 | docs/requirements.md FR-17 | 물질명 한 줄 표시: 화면·견적서·신청서에서 물질명이 길면 두 줄로 나누지 않고 `…`로 줄임(CAS No.로 구분), 화면은 마우스를 올리면 전체 이름. 파일 이름의 물질명은 30자까지. 통합 견적서 참조권 구매비용 칸의 외화는 `€ 금액 × 환율원 포함` 한 줄씩. 물질별 견적서 단가 칸도 위에 원화, 아래에 `$ 700 × 1,350원 포함` |
| 2026-12-20 | docs/requirements.md FR-17·FR-75(신규), docs/screen-list.md·docs/screens/SCR-A-14.md(신규), docs/dev/data-model.md·api-spec.md, docs/dev-plan.md 8-2 | 환율 관리: 저장된 최신 환율 사용(API 실패해도 진행), 처음엔 관리자 입력·이후 서버 자동 갱신, 관리자 누구나 입력·이력(누가·언제), 관리자 화면 맨 위 환율 표시(갱신 안 됨·미입력 경고), 새 표 tb_fx_rate |
| 2026-12-20 | docs/requirements.md FR-14, docs/screen-list.md SCR-M-04 | 견적 카트에 같은 물질이 이미 있으면 확인 창(담긴 줄 표시, 취소 / 견적 카트 보기 / 그래도 담기) |
| 2026-12-20 | docs/requirements.md FR-17·FR-25, docs/dev/data-model.md | 번호·파일명 규칙 통일: 견적번호 Q-발급일-그날 순번(3자리), 신청서 A-처음 발급일-그날 순번(3자리)-v버전, v는 내용이 바뀐 뒤 받을 때만 올림, 파일 이름 '문서_물질명_CAS_번호.pdf'(통합 견적서는 첫 물질, 구매자·관리자 같음) / 브라우저 탭 아이콘(파비콘) LOAHUB 로고 |
| 2026-12-20 | docs/requirements.md FR-29, docs/screen-list.md SCR-M-07 | 회원 견적 이력: [다시 보기] 버튼 삭제(견적번호를 누르면 견적서), 칸 순서 발행일·견적번호·구분·등록톤수·CAS·물질명·가격, 통합 견적은 첫 물질 + CAS에 '…' |
| 2026-12-20 | docs/screens/SCR-A-08.md v1.1 | 양식관리 보완: 왼쪽 편집에 자동 생성 부분 안내 칸(구매 동의사항·구매자 정보 / [별지 2], 만드는 곳 표시), 이 양식이 적용되는 상품 수·목록은 표시하지 않음, 미리보기 예시 물질에 공통/개별 표시, 원본 올려도 버전은 그대로라는 안내, 적용 대상의 "(통화와 상관없음)" 삭제 |
| 2026-12-20 | docs/requirements.md FR-49, docs/screens/SCR-A-08.md(새로), docs/screen-list.md, docs/dev/data-model.md·api-spec.md, db/schema.sql | 참조권 신청서 양식관리: 원본 docx는 보관만(자동으로 읽지 않음 안내·이력·내려받기), 문단 편집 개선(끼워 넣기·이동·여러 줄 붙여넣기 나눔·되돌리기), 실시간 A4 미리보기, [별지 2] 공통 문구(각주·비고·α) 편집, 입력 항목은 안내 표, 물질별 문단 확장 구조. 새 표 tb_app_form_src |
| 2026-12-20 | docs/requirements.md FR-49, docs/screen-list.md SCR-A-08 | 참조권 신청서 양식 원본 올리기는 docx만 받음(한글 hwp·hwpx 불가). 공지 첨부파일은 그대로 hwp 허용 |
| 2026-12-20 | docs/requirements.md NFR-03·9장 12번, docs/screen-list.md SCR-A-01-2, docs/dev/security.md 12장 | 관리자 화면은 PC(노트북) 전용: 휴대폰으로 열면 "PC에서 이용해 주세요" 안내만 표시(기기 등록 없음, 운영 서버도 같은 규칙으로 차단). PC에서 창을 줄여도 업무 가능(폭 1100px 미만은 왼쪽 메뉴를 아이콘 막대로 접고 눌러서 펼침) |
| 2026-12-20 | docs/screens/SCR-P-01.md 3.1 머리글 | 구매자 머리글: 왼쪽에 이용 안내·공지사항, 오른쪽에 견적 카트·마이페이지·"이름 님"·로그아웃(회사명·아이디는 머리글에 쓰지 않음), 폭 900px 이하(휴대폰)는 ☰ 메뉴로 접음 |
| 2026-12-20 | docs/requirements.md FR-01·FR-40, docs/screen-list.md SCR-A-04-2, screens/SCR-P-01.md, dev-requirements, api-spec | CAS 번호 규칙: 숫자·하이픈 검색어는 CAS 번호로 보고 하이픈 없이 입력해도 표준 모양으로 바꿔 찾음, 확인 숫자(CAS 공식 계산법)가 틀리면 "CAS 번호를 확인해 주세요". 관리자 상품 등록·엑셀 일괄 등록도 표준 모양으로 저장하고 확인 숫자가 틀리면 저장 안 함(엑셀은 오류 행이 있으면 등록 불가) |
| 2026-12-20 | docs/requirements.md FR-01, docs/screen-list.md·screens/SCR-P-01.md, dev-requirements D-P-01 | 검색어는 CAS 번호·물질명을 섞어 최대 5개(입력 중 개수 표시, 넘으면 바로 안내). 검색 안내 문구 "세미콜론(;)으로 구분하여 최대 5개까지 검색할 수 있습니다(예: 7440-02-0;108-88-3).", 6번째 검색어는 입력 차단(개수 표시 없음), 검색 결과 표는 CAS 번호 첫 칸·검색어 순서·결과 없는 검색어는 "검색 결과 없음" 줄(문의 버튼 없음), 첫 화면 검색창 아래 비회원 로그인·회원가입 링크만. 검색 결과를 첫 화면에 바로 보이는 안은 검토 후 보류(별도 화면 유지) |
| 2026-12-20 | docs/requirements.md 2장 2번·9장 5번, docs/screen-list.md·screens/SCR-P-01.md | 첫 화면은 A안(검색창만)으로 결정: 이용 절차 3단계 카드와 이용 안내 링크 줄 삭제, 안내는 머리글 [이용 안내]·바닥글 링크로 |
| 2026-12-20 | docs/requirements.md 9장 9번, docs/dev-plan.md 5장·8장(신규) | 백엔드 재검토: Spring Boot 3.x 또는 Node.js 중 유지보수 담당자와 논의 후 결정(Spring Boot 2.7.9는 지원 종료). 유지보수는 AI 활용, 운영은 Linux 컨테이너 배포(입구 서버 공통, 앱 컨테이너 1개, Tomcat 별도 설치 없음). 이관 준비 작업(API 약속서·TypeScript 검사·업무 규칙 시험 값·자동 테스트 정리·Vite 최신화) 계획 |
| 2026-12-19 | docs/requirements.md 9장 6번·12번(신규), docs/dev/security.md 12장 | 관리자 화면 개인정보는 가리지 않음, 관리자 접속 제한은 현업 의견 후 결정, 개인정보 조회 감사로그 없음 |
| 2026-12-19 | docs/requirements.md NFR-01·NFR-13(신규)·9장 10번·13·14번(신규), docs/screen-list.md SCR-P-07(신규), docs/dev/seo.md(신규) | 검색 노출(SEO·GEO): # 없는 주소, 공개 화면 사전 렌더링, 화면별 제목·설명·구조화 데이터, robots·sitemap·llms.txt, 이용 안내 4쪽, 테스트 사이트 검색 차단, 회원·관리자 화면 noindex. 물질별 공개 페이지는 사용자 검토 후 결정. 오류·안내 문구와 메일을 상용 서비스 문구로 정리, 테스트 전용 안내는 '테스트 버전' 상자로 분리(운영에서 숨김) |
| 2026-12-19 | docs/requirements.md FR-13·9장 6번, data-model, security.md 12장 | 탈퇴하면 연락처(이름·이메일·휴대폰·직책)는 바로 지우고 구매 기록(신청서·발급 문서·견적서·날인본)은 남김, 탈퇴 회원은 관리자도 수정 불가 |
| 2026-12-19 | docs/requirements.md FR-54·FR-74(신규)·NFR-07·NFR-12(신규), screen-list SCR-M-01·M-03·A-06, docs/dev/security.md(신규)·data-model·api-spec·dev-requirements | 보안: 비밀번호 PBKDF2 단방향, 개인정보(이름·이메일·휴대폰 등)·가격(상품 가격·견적/신청 금액·발급 문서) AES-256-GCM 칸 암호화와 이메일 검색용 지문, 비밀번호 규칙 영문·숫자·특수문자 8~20자, 회원 5회 실패 잠금(임시 비밀번호로 해제), 30분 자동 로그아웃, 파일 올리기 검사·보기 권한, 운영 HTTPS. 저장 형식은 Spring·Node.js 공용 |
| 2026-12-19 | docs/requirements.md FR-17, screen-list SCR-M-05 | 견적서 [비고]는 관리자가 입력한 줄을 그대로 모두 표시(같은 줄 중복도 표시, 공통 비고와 같은 줄 생략 규칙 폐지), 견적 카트 전체 선택 체크박스 |
| 2026-12-19 | docs/requirements.md FR-17·FR-24, docs/dev/data-model.md | 견적서 환율 안내 고정 문구(세금계산서 발행일 환율로 재계산), 견적 발급 시 화면 금액과 비교해 가격 변경 확인(환율 제외), 신청서는 유효기간 안의 최근 견적 금액 유지·지나면 재견적 안내, tb_application.quote_no 추가 |
| 2026-12-19 | docs/requirements.md FR-17 | 견적서 [비고]가 쪽을 넘으면 "[비고] (계속)"으로 이어 쓰기, 바닥글은 마지막 쪽 맨 아래, 공통 비고와 같은 문장은 한 번만 |
| 2026-12-19 | docs/requirements.md FR-10·46·57·NFR-09, screen-list SCR-M-02·A-04-1·A-06 | 가입 시 기존 회사 정보 직접 수정(같은 사업자번호 회원 일괄 반영), 가입 화면 순서(사업자등록증 2번째, 필수 먼저·선택 뒤), 주소2 = 상세주소 + 참고항목, 문서는 발급·미리보기 시점에 최신 값 읽기, 상품 가격 숫자·쉼표, 상품 견적서 비고 위에 공통 비고 표시, 회원목록 사업자등록증 내려받기 |
| 2026-12-19 | docs/requirements.md FR-10·46, screen-list SCR-M-02·A-06 | 회원가입 [가입 확인](사업자등록번호로 이미 가입한 회사인지 확인, 가입된 회사면 기존 정보 확인만 하고 진행), 관리자 회원목록 회원별/회사별 보기·사업자등록증 보기, 회사 변경은 관리자가 직접 수정(사업자등록증 교체) |
| 2026-12-19 | docs/requirements.md FR-09·17·73·CFG-07·9장 11번, screen-list SCR-M-02·M-05-1·M-08 | 견적서 통일 양식 반영: 회원 직책·홈페이지·대표전화 선택 입력(비우면 '-'), 판매자 주소 주소1·2 분리, 슬로건·하단 문구·사이트 이름·문의 메일 설명 고정, 환율 고시일(테스트=발급일, 운영=API), [견적 설명]을 [비고] 안으로([비고] 순서: 공통 비고 → 상품 견적서 비고 → 환율). 현업 수정 의견은 나중에 반영 |
| 2026-12-19 | docs/requirements.md FR-17, screen-list SCR-M-05-1 | 견적번호를 견적서 첫 쪽 오른쪽 맨 위에 표시 (물질별은 수신자 아래에서 옮김, 통합은 양식의 '견적번호' 칸도 유지) |
| 2026-12-18 | docs/dev/dev-requirements.md D-A-08 | 올린 워터마크 로고를 흐린(12%) 30° 기울임 타일로 자동 변환, 미리보기·PDF 같은 워터마크 (구현 세부. 분석서 반영 여부는 일괄 수정 때 판단) |

진행 순서: 메인 2안 → 구매자 화면(SCR-P, SCR-M) → 관리자 화면(SCR-A)

## 작성 규칙

- 화면 ID는 `SCR-구분-번호`입니다(P 공통·비회원, M 회원, A 관리자). 자세한 규칙은 [screen-list.md](docs/screen-list.md)에 있습니다.
- 공개 저장소이므로 메일 주소, 실제 가격, 실제 고객·거래처 정보, 계약서 원본은 올리지 않습니다. 예시 데이터만 씁니다.
- 글자는 한글로 쓰고 이미지로 넣지 않습니다. PC와 모바일 화면을 모두 확인합니다.
