# LOA 참조권 구매사이트

화평법 공동제출 등록신청자료 참조권(LOA)을 온라인으로 견적·구매신청하는 사이트의 앱과 문서를 모아 두는 저장소입니다. 지금은 **테스트 버전**입니다(서버 없이 GitHub 저장소를 파일 DB로 사용).

- 테스트 앱: https://jplee0407.github.io/loa-site-ui/app/
- 데이터 저장소(테스트 DB): https://github.com/jplee0407/loa-site-data
- 보관용 목업(2026-12-19부터 고치지 않음): https://jplee0407.github.io/loa-site-ui/full/

## 문서

| 문서 | 내용 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 모든 AI 도구와 사람이 지킬 작업 규칙, 문서별로 언제 읽고 고치는지 ([CLAUDE.md](CLAUDE.md)는 이 파일을 불러옴) |
| [docs/status.md](docs/status.md) | 지금 상태, 다음 할 일, 버전 태그. **처음이면 여기부터** |
| [docs/todo.md](docs/todo.md) | 남은 할 일 전부: 1차 범위, 일정, 확인할 것, 개발 항목, 운영 전 체크리스트 |
| [docs/requirements.md](docs/requirements.md) | 요구사항: 기능(FR), 비기능(NFR), 관리자 설정 반영표(CFG), 확인 필요 사항 |
| [docs/screen-list.md](docs/screen-list.md) | 화면 목록, 화면 ID 규칙, 이동 흐름, 구매자 화면 공통 배치 |
| [docs/screens/](docs/screens/) | 자세한 설명이 필요한 관리자 화면 5개 |
| [docs/decisions.md](docs/decisions.md) | 결정·이유·결정한 사람 |
| [docs/changes.md](docs/changes.md) | 요구사항 변경 이력(맨 위가 최신) |
| [docs/dev-plan.md](docs/dev-plan.md) | 운영 이관 계획 |
| [docs/dev/](docs/dev/) | 코드 안내, 작업 메모, 테스트 케이스, API, 데이터 구조, 보안, 검색 노출 |
| [docs/meeting/](docs/meeting/), [docs/review/](docs/review/) | 현업에 물을 것([field-questions-open.md](docs/meeting/field-questions-open.md)), 회의 기록, 독립 코드 검토 결과 |
| [rules/](rules/) | 업무 규칙 시험 값(입력 → 결과 표) |

## 폴더 구조

```
app/      테스트 앱 (Vue 3 + Vite 8)과 자동 테스트
db/       운영 PostgreSQL 테이블 정의(schema.sql), 암호화 칸 목록
docs/     문서
rules/    업무 규칙 시험 값
site/     보관용 목업
tools/    예전에 목업·문서를 만들던 도구 (쓰지 않음)
```

## 작업 순서

변경 요청은 **MD 파일 → 테스트 앱** 순서로 반영합니다.

1. 요청 사항을 받으면 "이렇게 되면 완성"(합격 기준)을 먼저 확인합니다.
2. `docs/requirements.md` 등 관련 문서를 고치고, [요구사항 변경 이력](docs/changes.md)에 한 줄 적습니다.
3. 테스트 앱(`app/`)을 고치고 테스트한 뒤 배포합니다.
4. **요구사항의 기준은 MD 하나입니다.** 요구사항 분석서(Word)는 필요할 때 그 시점의 MD로 새로 만듭니다.

## 작성 규칙

- 화면 ID는 `SCR-구분-번호`입니다(P 공통·비회원, M 회원, A 관리자). 자세한 규칙은 [screen-list.md](docs/screen-list.md)에 있습니다.
- 공개 저장소이므로 메일 주소, 실제 가격, 실제 고객·거래처 정보, 계약서 원본은 올리지 않습니다. 예시 데이터만 씁니다.
- 글자는 한글로 쓰고 이미지로 넣지 않습니다. PC와 모바일 화면을 모두 확인합니다.
