# 업무 규칙 시험 값 표 (rules/)

테스트 앱의 업무 규칙(견적 금액·번호 매기기·권한·CAS 번호·환율·서비스 중지 상태 등)을 **"입력 → 결과" 표**로 적어 둔 곳입니다.
운영 서버를 Spring(Java)으로 만들든 Node.js로 만들든 **이 표를 똑같이 통과하면 테스트 앱과 같은 결과**를 낸다고 판정합니다. (dev-plan 8-2 #3, 2026-12-21)

## 파일 모양

```json
{
  "title": "규칙 이름",
  "ref": "요구사항 번호 · 테스트 앱 원본 파일",
  "note": "규칙 설명(사람용)",
  "fixtures": { "여러 줄이 함께 쓰는 값": "…" },
  "cases": [ { "fn": "함수 이름", "name": "무엇을 확인하는지", "in": { "입력": "…" }, "out": "기대 결과" } ]
}
```

- `out`이 `null`이면 "허용"(권한) 또는 "없음"을 뜻합니다.
- 테스트 앱에서 실행: `cd app; npm test` (실행기: `app/src/domain/rules.test.js` — 표 입력을 함수 인자로 바꾸는 연결부 `RUN`이 들어 있음).
- 운영 서버에서 실행: 같은 연결부를 Java(JUnit 매개변수 테스트)나 Node(Vitest)로 만들어 이 폴더를 그대로 읽습니다.

## 표를 고치거나 늘릴 때

1. 규칙을 바꾸면 **테스트 앱 규칙 함수와 이 표를 함께** 고칩니다.
2. 새 줄은 `out` 없이 적고 `RULES_WRITE=1 npx vitest run src/domain/rules.test.js`(PowerShell: `$env:RULES_WRITE='1'; npx vitest run src/domain/rules.test.js`)로 지금 결과를 채운 뒤, **값이 맞는지 사람이 꼭 확인**합니다.

| 파일 | 규칙 | 원본 |
|---|---|---|
| application-form.json | 견적서 조건별 견적 금액과 구매신청서(구매 동의사항, [별지 2], α 안내 등) | domain/order.js, domain/applicationBody.js |
| pricing.json | 견적 금액 계산(후발등록·변경등록)·판매 톤수 | domain/order.js, domain/pricing.js(판매 톤수) |
| quote-valid.json | 견적 유효기간 마지막 날 | domain/quoteValid.js |
| numbering.json | 견적번호·신청서 문서번호 | domain/numbering.js |
| permission.json | 로그인·관리자·본부장·자료 주인 권한, 가격 입력 권한 | domain/permission.js |
| bizno.json | 사업자등록번호 모양·확인 숫자, 전화번호 입력 모양 | domain/bizno.js, domain/tel.js |
| cas.json | CAS 번호 모양·확인 숫자·검색어 나누기 | domain/search.js |
| product-import.json | 상품 엑셀 일괄 등록의 오류와 주의 | domain/productImport.js |
| inquiry.json | 문의 입력 검사 | domain/inquiry.js |
| fx.json | 적용 환율·환율 기준일·갱신 안 됨·자동 갱신 시각·API 응답 읽기 | domain/fx.js |
| service-notice.json | 서비스 중지 안내 상태 | domain/serviceNotice.js |
