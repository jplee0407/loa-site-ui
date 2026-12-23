# 코드 읽는 법 (유지보수 개발자용, 2026-12-22)

처음 이 저장소를 맡은 사람(사람·AI 모두)이 **어디부터 보면 되는지** 한 쪽으로 정리했다. 규칙은 `AGENTS.md`, 결정의 이유는 `docs/decisions.md`.

## 1. 한 장 그림

```
화면(views, components) ──api.기능()──▶ api/index.js ──▶ api/service/*.js (업무 로직: 권한·검증·번호·금액)
                                                         │
                                                         ├─ domain/*.js   (순수 규칙 함수: 금액·번호·CAS·사업자번호…, 시험 값 rules/*.json)
                                                         └─ store/*       (저장: 테스트 = GitHub 파일·브라우저 / 운영은 store 대신 api/rest.js → 서버)
```

- 화면은 **반드시 `api.기능()`만** 부른다. 데이터 파일을 직접 만지지 않는다.
- 운영 이관 때 `api/service` + `domain` 이 서버(Spring Boot 또는 Node.js)로 옮겨 가고, 화면은 `api/rest.js`로 바꿔 끼운다. 기능 ↔ 서버 주소 대응은 `api/routes.js`.

## 2. 읽는 순서 (처음 하루)

1. `docs/requirements.md` — 무엇을 만드는지(FR-번호). 코드 주석의 `(FR-29)`가 이 번호다.
2. `app/src/router/index.js` — 화면 주소 목록. 주소 → 화면 파일을 찾는 지도.
3. `app/src/api/index.js` → `api/service/*.js` — 기능 목록과 업무 규칙.
4. `app/src/domain/*.js` + `rules/*.json` — 계산 규칙과 그 시험 값(입력 → 정답).
5. `db/schema.sql` — 테이블 33개(설명은 `docs/dev/data-model.md`).

## 3. 폴더별 역할

| 폴더 | 역할 | 고칠 때 |
|---|---|---|
| `views/buyer`, `views/admin` | 구매자·관리자 화면 | 화면 테스트(`tests/e2e_*.py`) 해당 묶음 |
| `components` | 여러 화면이 함께 쓰는 부품(표 `MockGrid`·`AgList`, 창 `Modal` 등) | 쓰는 화면 모두 영향 |
| `composables` | 화면 공용 기능(탭, 엑셀, 입력 칸 하이픈 `v-bizno`·`v-tel`, 파일 칸 `v-file`) | |
| `api/service` | 업무 로직(서버로 옮길 부분) | 단위 테스트 + 화면 테스트 |
| `domain` | 순수 규칙 함수(입력 → 결과, 저장 안 함) | `rules/*.json`에 시험 값을 함께 고침, `npm run check:types` |
| `api/secure` | 암호화·비밀번호 | `docs/dev/security.md` |
| `styles` | 화면 모양(CSS) | |

## 4. 코드 모양과 읽기 쉬운 코드

- **Prettier**(코드 모양 자동 정리)로 통일한다: 한 줄 최대 120자, 작은따옴표. 설정 `app/.prettierrc.json`.
- 고친 뒤 `npm run format` 을 실행하면 자동으로 맞춰진다. 배포 검사(`npm run check:format`)가 어긋난 파일이 있으면 **배포를 멈춘다**.
- 예외로 길게 남는 줄: 견적서 문구·이용 안내 같은 긴 글자 묶음, 긴 설명 주석.
- 이름은 뜻이 드러나게 쓴다(`r`, `x` 같은 한 글자 이름은 아주 짧은 함수 안에서만).
- 한 함수는 한 가지 일만 한다. **80줄, 갈림길(if·?:·&& 등) 20개**를 넘으면 나눈다. 기준은 새로 짜거나 고치는 코드에 적용하고, 이미 긴 함수는 1차 오픈 범위가 정해진 뒤 나눈다.
- **ESLint**(`npm run lint`)가 확인한다. 안 쓰는 변수·불러오기 같은 오류가 있으면 **배포를 멈추고**, 길거나 복잡한 함수는 경고만 한다. 경고는 13건(2026-12-23)에서 늘리지 않는다.
- 업무 규칙에는 요구사항 번호와 날짜를 주석으로 단다: `// 견적 유효기간 (FR-29, 12-22)`.

## 5. 고친 뒤 확인 (자세히: docs/dev/notes.md 2-2)

```powershell
cd app
npm run format          # 모양 정리
npm run lint            # 코드 검사(안 쓰는 코드, 긴·복잡한 함수)
npm test                # 단위 테스트 + 규칙 시험 값 표
npm run check:types     # 규칙 함수 형태 검사
npm run build
python tests/run_all.py --only buyer,admin   # 영향 받은 화면 테스트 묶음
```

## 6. 금액·문서 코드 (2026-12-23)
- `domain/order.js`: 신청 1건의 금액 규칙. 화면·서비스·문서가 모두 이것만 쓴다. 시험 값은 `rules/pricing.json`.
- `domain/docs-render.js`: 견적서·신청서 그리기의 입구(`createDocs`). 본문은 `docs-v2.js`, 견적서 위·아래는 `quoteFrame.js`, 쪽 나누기는 `quotePaginate.js`, 글자 도구는 `docText.js`.
- `domain/pricing.js`: 판매 톤수·원화 환산·가격 모으기(금액 계산은 `order.js`).
