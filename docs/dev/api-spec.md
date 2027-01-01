# API 명세 (기능별 동작)

**서버의 주소 전체와 권한은 서버 저장소의 `docs/api.md`가 기준이다**(코드와 다르면 서버 시험이 실패한다). 이 문서는 화면이 부르는 기능의 이름, 쓰는 표, 요구사항 번호, 자세한 동작을 적는다.

화면은 `app/src/api`의 `api.<기능>()`만 부른다. 서버에 연결하면 `app/src/api/routes.js`의 주소로 서버를 부르고, 테스트 사이트에서는 같은 이름의 함수(`app/src/api/service/*.js`, 파일 DB)가 처리한다. **갱신**: `routes.js`에 기능을 더하고 이 문서에 적지 않으면 단위 시험(`routes.test.js`)이 실패한다.

- 응답 형식(운영): `{ "data": ... }`, 오류 `{ "code": "BIZ|AUTH|FORBIDDEN|LOCKED", "message": "..." }` (HTTP 4xx). 예상하지 못한 오류는 500 `SERVER`와 공통 문구. 주소가 깨진 요청과 `/error`도 번호 없는 공통 문구로 답하고, 브라우저로 직접 열면 간단한 한국어 안내 화면이 나온다(NFR-13)
- 목록(운영): 회원, 상품, 견적 이력, 내 견적, 문의, 내 문의, 공지, 환율 이력 3개, 판매자 변경 이력은 한 페이지씩 보낸다. 요청 `?page=1&size=20&q=찾을말&from=날짜&to=날짜&by=기준날짜칸&sort=칸이름&dir=asc&mine=true`(모두 선택, size 최대 1000), 응답 `{ "rows": [...], "total": 전체 건수, "page": 1, "size": 20 }`. 카트·관리자 계정·코드는 한 번에 보낸다. 물질 검색(`GET /products`)도 한 페이지씩 보내며 `q`·`page`·`size`·`sort`(cas_no, name_ko, ke_no, max_band)·`dir`만 쓴다. 구매 이력(`GET /me/applications`), 구매요청(`GET /admin/requests`), 감사로그(`GET /admin/audit`)도 한 페이지씩 보내며, 앞의 둘은 `status`, 감사로그는 `action`·`actorType`을 더 쓴다. 칸별 조건은 `has[칸이름]=일부 글자`(띄어쓰기 무시), `is[칸이름]=정확한 값`으로 붙이고, 쓸 수 있는 칸은 `app/src/api/server/lists.js`와 서버의 `mapper/*.xml`에 있다. 엑셀은 같은 주소를 size 1000으로 끝까지 받는다
- 신청서와 PDF(운영 서버, 12-24)
  - `POST /applications/form`: 작성 화면을 채우는 값. `quote`(기준 견적: none, quote_no, until, expired, same, conds), `unlisted`, `document`(신청서를 그리는 값, 신청서에 적히는 가격만). 테스트 사이트의 `loadApplicationData`와 신청서용 `loadDocData`를 대신한다
  - `POST /applications`: {app_id, cart_item_id, product_id, reg, from, band, uses, cu(O/X), party, opt, buyer{co, no, addr, ceo, date}} → {app_id, from_app_id}. 오류 `QUOTE_NONE`(견적서 없음), `QUOTE_EXPIRED`(기간 지남), `QUOTE_DIFF`(조건이 다름)
  - `POST /applications/{id}/docs` → {doc_no}. `GET /applications/{id}/preview`, `GET /application-docs/{doc_no}/pages` → {pages: [쪽 그림 PNG base64]}
  - `GET /application-docs/{doc_no}/pdf`, `GET /quotes/{quote_no}/pdf`: PDF 파일. 만들 수 없으면 503 `PDF_FAIL`
  - 양식 관리: `GET /admin/forms`, `GET /admin/forms/{양식}/versions/{버전}`, `POST /admin/forms/{양식}/versions` {body, common}, `POST /admin/forms/{양식}/files` {kind: SRC(원본 docx)/WM(워터마크), file}
  - 메일 이력: `GET /admin/mails?group=BIZ|SYS&kind=종류`. 한 페이지씩 보낸다. 받는 주소는 암호문이라 찾기에서 빠진다
- 서비스 중지 시간(운영): 구매자·비회원 요청은 503 `SERVICE_STOP`. 관리자는 그대로 쓴다
- 인증(운영): 세션 쿠키. `/admin/**`은 관리자, 회원 기능은 회원 로그인 필요. 표의 권한 칸 참고
- 상태: ● 구현·테스트 완료 / ○ 예정

## 인증·공통

| 기능 | 메서드·경로 | 권한 | 요청 | 응답 | 테이블 | 요구사항 | 상태 |
|---|---|---|---|---|---|---|---|
| memberLogin | POST /auth/member/login | 누구나 | login_id, password | 세션 사용자 | tb_member, tb_audit_log | FR-12 | ● |
| adminLogin | POST /auth/admin/login | 누구나 | login_id, password | need_code, email (테스트: test_code) | tb_admin, tb_auth_code, tb_mail_log | FR-61 | ● |
| verifyAdminCode | POST /auth/admin/verify | 누구나 | login_id, code | 세션 사용자 | tb_auth_code, tb_admin | FR-61 | ● |
| logout | POST /auth/logout | 로그인 | | | | | ● |
| me | GET /auth/me | 누구나 | | 세션 사용자 또는 null | | | ● |
| idleState | GET /auth/idle | 누구나 | | {expired} — 30분 미사용이면 세션을 끝내고 true. 세션 시간을 늘리지 않음 | | NFR-12 | ● |
| touch | POST /auth/touch | 로그인 | | 화면 사용 알림(세션 시간 연장) | | NFR-12 | ● |
| searchAddress | GET /addresses | 누구나(횟수 제한) | q, page | {total, page, size, list:[{zip, road, ref, jibun}]}. 정부 서버 오류는 503 `ADDRESS_FAIL` | | FR-57 | ● |
| getCodes | GET /codes | 누구나 | code_grp | 코드 목록 | tb_code | | ● |
| sendSignupCode / verifyCode / signup | POST /auth/signup/code, POST /auth/signup | 누구나 | 이메일 / 가입 정보·코드·사업자등록증 | 회원 | tb_member, tb_company, tb_auth_code, tb_file | FR-09~11, FR-54, FR-60 | ● |
| findId / resetPassword | POST /auth/find-id, POST /auth/reset-password | 누구나(같은 이메일로 1분 1번·24시간 5번) | 이메일 | | tb_member, tb_mail_log | FR-12, FR-58 | ● |
| updateMyInfo | PUT /me | 회원 | 담당자 정보 + 회사 정보(사업자등록번호·업체명·대표자·기업 구분·주소·대표전화·홈페이지), biz_file(처음 나온 번호로 바꾸면 필수). 고친 항목만 보내며 회사 정보는 같은 회사 모두에게 적용. 이메일을 바꾸면 current(현재 비밀번호) 필수 | | tb_member, tb_company, tb_file, tb_audit_log | FR-13, FR-88 | ● |
| withdraw | DELETE /me | 회원 | current(현재 비밀번호) | | tb_member | FR-13 | ● |
## 관리자 설정 (CFG)

| 기능 | 메서드·경로 | 권한 | 테이블 | CFG | 상태 |
|---|---|---|---|---|---|
| getSeller | GET /settings/seller | 누구나 | tb_seller, tb_file | CFG-01 | ● |
| saveSeller | PUT /admin/settings/seller | 본부장/팀장 | tb_seller, tb_seller_hist, tb_audit_log | CFG-01 | ● |
| getSellerHist | GET /admin/settings/seller/history | 관리자 | tb_seller_hist | CFG-01 | ● |
| getDashboard | GET /admin/dashboard | 관리자 | tb_application·tb_application_upload·tb_quote·tb_manual_quote·tb_inquiry (quote = quote_system + quote_manual, 이번 달·지난달·12주 건수, 내 담당 구매요청) | FR-76 | ● |
| recordVisit | POST /visits `{ref_host, utm_source}` (사이트 이름만, 같은 IP에서 1분 60번까지) | 누구나 | tb_visit_log | FR-89 | ● (서버) |
| getTraffic | GET /admin/traffic?from=&to= (비우면 30일, 최대 1년) | 관리자 | tb_visit_log | FR-89 | ● (테스트 사이트는 견본) |
| listVisits | GET /admin/traffic/visits?from=&to=&page= (최근 3개월, 최신순) | 관리자 | tb_visit_detail | FR-89 | ● (테스트 사이트는 견본) |
| getFxCurrent | GET /admin/fx/current | 관리자 | tb_fx_rate (현재 환율·갱신 안 됨 여부) | CFG-12 | ● |
| getFxHist | GET /admin/fx | 관리자 | tb_fx_rate (입력·갱신 이력, 입력자) | CFG-12 | ● |
| saveFxRate | POST /admin/fx (usd·eur = 살 때 환율) | 관리자(누구나) | tb_fx_rate, tb_audit_log | CFG-12 | ● |
| fetchFxRate | POST /admin/fx/fetch → `{status: SAVED·SAME·NOT_YET, notice_dt}`, 못 받으면 503 `FX_FETCH_FAIL` | 관리자(누구나) | tb_fx_rate, tb_audit_log | CFG-12 | ● (서버) |
| switchFxFeed | POST /admin/fx/feed `{on}` → 현재 환율과 `feed: {on, reg_dt, reg_admin_nm}` | 관리자(누구나) | tb_fx_feed(서버 DB에만 있음), tb_audit_log | CFG-12 | ● (서버) |
| getFxMarginHist / saveFxMargin | GET·POST /admin/fx/margin | 관리자(누구나) | tb_fx_margin, tb_audit_log (더하는 금액 이력·변경) | CFG-12 | ● |
| getFxBankHist / saveFxBank | GET·POST /admin/fx/bank | 관리자(누구나) | tb_fx_bank, tb_audit_log (API 연동 은행명 이력·변경) | CFG-12 | ● |
| (서버 작업) 환율 자동 갱신 | 영업일 11:10·11:40·13:00·15:00 환율 API → tb_fx_rate (src_cd=API, src_nm=tb_fx_bank 현재 은행명) | 서버 | tb_fx_rate | CFG-12 | ● (서버) |
| uploadSellerImage | POST /admin/settings/seller/image | 본부장/팀장 | tb_file, tb_seller | CFG-01 | ● |
| getQuoteSetting, getStampFees | GET /settings/quote, GET /settings/stamp-fees | 누구나 | tb_quote_setting, tb_stamp_fee | CFG-02, 03 | ● |
| saveQuoteSetting | PUT /admin/settings/quote (`valid_period` 'N개월', `valid_until_dt` 마지막 날짜 또는 null) | 관리자 | tb_quote_setting, tb_stamp_fee | CFG-02, 03 | ● |
| listAdmins / saveAdmin / deleteAdmin / unlockAdmin | /admin/accounts | 본부장/팀장(조회는 관리자) | tb_admin | CFG-06 | ● |
| getFormsAdmin / saveFormVersion({form_cd, body, common}) / uploadFormFile | /admin/forms | 관리자 | tb_app_form, tb_app_form_version, tb_app_common_text, tb_app_form_src | CFG-09 | ● |
| listNotices / getNotice / saveNotice / deleteNotice | /notices, /admin/notices | 조회 누구나 / 관리자 | tb_notice, tb_file | CFG-10 | ● |
## 상품

| 기능 | 메서드·경로 | 권한 | 테이블 | 요구사항 | 상태 |
|---|---|---|---|---|---|
| searchProducts | GET /products?q=&page=&size= | 누구나 (판매중지 제외). 응답: `{ rows, total: 전체 줄 수, missing: 결과 없는 검색어 수, page, size }`. rows는 검색어 순서대로 물질 목록(각 줄에 찾은 검색어 `term`), 맞는 물질이 없는 검색어는 `{ term, not_found: true }` 줄, 확인 숫자가 틀린 CAS 번호는 `{ term, not_found: true, cas_invalid: true }` 줄. CAS 번호는 표준 모양으로 바꿔 비교. 규칙은 `app/src/domain/search.js`(단위 테스트 `search.test.js`) | tb_product | FR-01~03, FR-07 | ● |
| getProductDetail | GET /products/{product_id} | 누구나 (금액은 회원만) | tb_product, tb_product_price, tb_price_item | FR-04, FR-05, FR-14 | ● |
| previewAmount | POST /products/{product_id}/amount | 누구나 (정부수입인지는 회원 기업 구분). 보내는 값: reg, from, band, uses, cu, opt | + tb_stamp_fee, tb_member | FR-14, FR-62, FR-63, FR-66 | ● |
| listProductsAdmin / getProductAdmin | GET /admin/products | 관리자 | tb_product 외. 12-21: 줄마다 `quote_nm`(견적 담당자)·`prices`({항목코드: {amt, cur}}, 엑셀 항목별 가격) 추가 | FR-41, FR-69, FR-79 | ● |
| saveProduct (섹션별·전체) | PUT /admin/products/{id} | 관리자 | tb_product, tb_product_price(+hist), tb_product_app_text | FR-41~44, FR-62, FR-67 | ● |
| adminDocData | GET /admin/products/details, /admin/forms, /admin/forms/alphas 등을 모아 만듦(`api/server/documents.js`). 미리보기는 화면에서 그림 | 관리자 | | FR-68 | ● |
| previewImport / startImport / commitImport / listImports | POST /admin/products/import/preview, POST /admin/products/imports, POST /admin/products/import, GET /admin/products/imports | 본부장·팀장 | tb_product, tb_product_price(+hist), tb_product_import, tb_file — 12-21: 견적 담당자(quote_login)·견적서 비고(quote_note) 추가, 칸마다 검사해 kind '오류'+err. 12-26: commitImport는 한 번에 200건까지, 결과 {created, updated, same, failures:[{index, err}]}(updated = 이미 있던 상품, same = 그 가운데 내용이 같던 상품). previewImport {items, earlier_cas}는 나눠 보낼 수 있고 앞 묶음의 CAS를 earlier_cas로 줌. 줄에는 quote_note_chg·note_same_yn·keco_yn·carc_yn·simple_yn도 받음. previewImport는 줄마다 errors:[{check, cell, text}], warns:[{check, cell, reason, change}], changes:[{cell, before, after}]를 줌(규칙 `rules/product-import.json`). startImport {file, total}이 원본 엑셀(암호화)과 이력을 남기고 import_id를 주며, commitImport는 {import_id, items}로 보냄. 줄의 confirmed에 없는 주의가 있으면 그 줄은 실패. 담당자 메일은 보내지 않음 | FR-40, FR-42 | ● |
| getManualProduct / previewManualAmount | GET /admin/manual/products/{product_id}, POST /admin/manual/products/{product_id}/amount/{size} | 관리자 | tb_product, tb_product_price — 수기 발급의 조건 선택. 답은 물질 상세·금액 계산과 같고, 정부수입인지만 size(LARGE·MIDSIZE·MEDIUM·SMALL)로 계산 | FR-91 | ● |
| listManualCustomers / saveManualCustomer | GET·POST /admin/manual/customers | 관리자 | tb_manual_customer — 저장 {customer_id?, company} → 고객사 한 줄. 모든 관리자가 함께 씀. 기업 구분이 바뀌면 카트에 이어 둔 견적서를 떼어 냄 | FR-91 | ● |
| listManualCart / addManualCart / removeManualCart | GET·POST·DELETE /admin/manual/customers/{customer_id}/cart | 관리자 | tb_manual_cart_item — 줄마다 금액(amount)·expect, 유효기간이 남은 견적서 번호(quote_no), 신청서를 만들었는지(has_application), 발급할 수 없는 이유(error). 200개까지 | FR-91 | ● |
| issueManualQuote / listManualQuotes / getManualQuote | POST /admin/manual/quotes, GET /admin/manual/quotes?q=&from=&to=, GET /admin/manual/quotes/{quote_no} | 관리자 | tb_manual_quote(+item) — {customer_id, kind, cart_item_ids, items:[{product_id, 조건, expect, shown_krw}]}(최대 20개). 가격이 바뀌었으면 PRICE_CHANGED. 상세는 {quote, items, expired, snapshot, applications, conditions}. 서버의 견적서 PDF는 GET …/quotes/{quote_no}/pdf/{seq}(물질별이면 물질 순번) | FR-91 | ● |
| confirmManualApplication / listManualApplications | POST /admin/manual/quotes/{quote_no}/applications, GET /admin/manual/applications?q=&from=&to= | 관리자 | tb_manual_application — {buyer:{co, no, addr, ceo, date}, party}. 물질마다 한 부를 만들고, 내용이 바뀐 것만 새 버전. 유효기간이 지나면 QUOTE_EXPIRED. 목록은 물질마다 마지막 버전. 서버의 신청서 PDF는 GET …/applications/{app_id}/pdf | FR-91 | ● |
| searchSubstances / matchSubstance / listSubstanceChanges | GET /admin/substances?q=&size=, GET /admin/substances/match?cas_no=&ke_no=, GET /admin/substances/changes | 관리자 | tb_substance, tb_substance_change — 찾기와 이력은 {rows, total}. match는 {in_use, rows}이며 in_use가 false면 목록이 없어 비교하지 않음(규칙 `rules/substance.json`) | FR-90 | ● |
| previewSubstances / replaceSubstances | POST /admin/substances/preview, POST /admin/substances | 관리자 | {file_nm, rows:[{row_no, seq_no, ke_no, name_en, cas_no}]}. preview는 저장하지 않고 {total, no_cas, odd_cas, added, removed, changed, problem_cnt, problems, products}. replace는 목록 전체를 바꾸고 이력을 남김 | FR-90 | ● |
| getPriceHistory | GET /admin/products/{id}/price-history | 관리자 | tb_product_price_hist. 12-21 응답 `{ cols, items, log }`: cols = 시점(최초 등록·n차 변경, 마지막 current), items = 항목마다 시점별 `{amt, cur, changed, delta}`, log = 변경 기록(최신순) | FR-43 | ● |
## 견적·신청·구매 (회원)

| 기능 | 메서드·경로 | 테이블 | 요구사항 | 상태 |
|---|---|---|---|---|
| listCart / addCart / removeCart | /cart | tb_cart_item | FR-14~16, FR-59, FR-71 | ● |
| listFavorites / addFavorite / removeFavorite (cas_no) | /me/favorites | tb_member_favorite (5개까지, 바뀐 목록을 돌려줌) | FR-92 | ● |
| issueQuote | POST /quotes (items, kind) | tb_quote, tb_quote_item (발급 당시 값 저장) | FR-16, FR-17, FR-66 | ● |
| reissueQuote | POST /quotes/reissue (product_id, 신청 조건, prev_quote_no, cart_item_id) | tb_quote, tb_quote_item, tb_cart_item (신청서에서 바꾼 조건으로 새 견적, 카트 줄도 맞춤) | FR-24 | ● |
| listMyQuotes / getQuote | GET /me/quotes, GET /quotes/{no} | tb_quote | FR-29 | ● |
| saveApplication | POST /applications | tb_application | FR-21~24, FR-56, FR-70 | ● |
| issueApplicationDoc | POST /applications/{id}/docs | tb_application_doc (문서번호, 당시 내용) | FR-24, FR-25, FR-65 | ● |
| uploadSigned / cancelApplication | POST /applications/{id}/upload, POST /applications/{id}/cancel | tb_application_upload, tb_file, tb_mail_log | FR-27, FR-28 | ● |
| listMyApplications | GET /me/applications | tb_application | FR-29 | ● |
| inquire | POST /inquiries | tb_inquiry, tb_mail_log | FR-19, FR-20 | ● |
## 관리자 업무

| 기능 | 메서드·경로 | 테이블 | 요구사항 | 상태 |
|---|---|---|---|---|
| listRequests / getApplication / settlementRows | /admin/requests (settlementRows = GET /admin/requests/settlement?from&to&include_cancel, 정산 보고서 자료: 날인본으로 접수한 신청서의 값 그대로(서버는 신청서 금액과 기준 견적서의 항목·환율), 보고서 형식 엑셀은 화면에서 만듦) | tb_application, tb_application_doc(날인본 대기 = PDF 발행 후), tb_application_upload, tb_mail_log | FR-31~37 | ● |
| listQuotesAdmin | GET /admin/quotes | tb_quote — 회원이 받은 견적서만(12-31). 수기 견적서는 listManualQuotes | FR-38, FR-39 | ● |
| listInquiries | GET /admin/inquiries | tb_inquiry, tb_member | FR-45 | ● |
| listMyInquiries / getMyInquiryMail | GET /me/inquiries, GET /me/inquiries/{inquiry_id}/mail | tb_inquiry, tb_mail_log (회원 본인 문의만) | FR-81 | ● |
| listMembers / saveMember | /admin/members | tb_member, tb_company | FR-46, FR-47 | ● |
| issueMemberTempPassword | POST /admin/members/{member_id}/temp-password | tb_member, tb_mail_log | FR-46, FR-50 | ● |
| resendMail | POST /admin/mails/{mail_id}/resend | 실패한 업무 메일 다시 보내기 | FR-50 | ● |
| changeProductOwner | PUT /admin/products/{product_id}/owner | 물질의 실무 담당자 변경(본부장·팀장). 그 물질의 구매요청도 넘어가고 두 담당자에게 메일 | FR-36 | ● |
| listOwnerHistory | GET /admin/products/{product_id}/owner-history | tb_product_owner_hist: 담당자마다 맡은 기간과 견적·문의·구매 건수 | FR-36 | ● |
| listOwnerWorks | GET /admin/owner-history/{hist_id}/works?kind=QUOTE·INQUIRY·ORDER | 그 기간의 목록 | FR-36 | ● |
| getProductOwner | GET /admin/products/{product_id}/owner | 담당자 변경 확인 창(물질, 지금 담당자, 구매요청 수) | FR-36 | ● |
| listMails | GET /admin/mails?group=BIZ\|SYS&status=SENT\|FAIL | tb_mail_log. 12-21: group = BIZ(업무메일 이력, SCR-A-09) / SYS(시스템 메일, SCR-A-09-1), 없으면 전체 | FR-50 | ● |
| getRetention | GET /admin/retention → `{items: [{item_cd, on, target_cnt, last_check_dt, start_dt}], runs: 최근 30건}` | tb_retention, tb_retention_run(서버 DB에만 있음) | FR-94. 시스템관리자만 | ● (서버) |
| switchRetention | POST /admin/retention/{item}/switch `{on, start_dt}` → 같은 답. start_dt가 없으면 지금 바로 | tb_retention, tb_audit_log | FR-94. 시스템관리자만 | ● (서버) |
| listAudit | GET /admin/audit (엑셀은 화면에 걸러진 목록으로 만듦) | tb_audit_log | FR-55 | ● |
## 테스트 범위 밖 (API 연동)

- 도로명주소 API(FR-57): 테스트 단계는 예시 주소 목록에서 고름
- 한국수출입은행 현재환율 API(FR-75, 서버가 부름): `GET https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON?authkey=&searchdate=YYYYMMDD&data=AP01`. 살 때 `tts`(견적 계산에 씀), 매매기준율 `deal_bas_r`와 팔 때 `ttb`(참고용). 영업일 11시 전후 하루 한 번 바뀌고, 그 전과 쉬는 날은 빈 값. 하루 1,000회까지. 테스트 사이트는 관리자가 입력한 값만 쓴다
- 메일 발송: 테스트 단계는 `tb_mail_log`에 기록하고 업무메일 이력·시스템 메일(SCR-A-09, A-09-1)에서 확인

## 그 밖의 기능

| 기능 | 메서드·경로 | 설명 | 상태 |
|---|---|---|---|
| changeAdminPassword | PUT /admin/me/password | 관리자 내 정보: 비밀번호 변경(현재 비밀번호 확인) · SCR-A-16 | ● |
| changePassword | PUT /me/password | 회원 비밀번호 변경 · FR-54 | ● |
| checkBizNo | GET /auth/signup/check-biz | 사업자등록번호로 회사 정보·최종 갱신일·고친 사람(이름 일부 가림) 확인 · FR-10 | ● |
| checkLoginId | GET /auth/signup/check-id | 아이디 중복 확인 | ● |
| deleteProduct | DELETE /admin/products/{product_id} | 상품 삭제 · FR-44 | ● |
| findAdminId | POST /auth/admin/find-id | 관리자 아이디 찾기(메일) · FR-58 | ● |
| getApplicationDoc | GET /application-docs/{doc_no} | 발급한 신청서 저장본 보기 · FR-35 | ● |
| getFile | GET /files/{file_id} | 파일 내려받기 | ● |
| getMemberDetail | GET /admin/members/{member_id} | 회원 상세 · FR-45 | ● |
| getMyAdmin | GET /admin/me | 관리자 내 정보 조회 · SCR-A-16 | ● |
| getMyInfo | GET /me | 회원 내 정보. 사업자등록증 번호(biz_file_id)는 본인이 올린 것일 때만, 등록일(biz_file_reg_dt)은 늘 · FR-10, FR-13 | ● |
| getPriceItems | GET /price-items | 가격 항목 목록 · FR-62 | ● |
| listNoticesAdmin | GET /admin/notices | 공지 관리 목록 · FR-48 | ● |
| getServiceNotice | GET /service-notice | 서비스 중지 안내(누구나): 설정 + state(OFF/WAIT/NOTICE/ACTIVE/ENDED), 수정자 제외 · FR-80 | ● |
| getAdminServiceNotice | GET /auth/admin/service-notice | 관리자 사이트의 중지 안내(로그인 화면도 읽으므로 누구나) · FR-80 | ● |
| saveServiceNotice | PUT /admin/service-notice | 서비스 중지 안내 저장(본부장/팀장). site_cd = BUYER 또는 ADMIN, 감사로그 · FR-80 | ● |
| countUploadWait | GET /me/applications/upload-wait | 날인본을 올려야 할 건수 · FR-27 | ● |
| listPopups | GET /notices/popups | 지금 띄울 팝업 공지 · FR-08 | ● |
| listAdminPopups | GET /admin/notices/popups | 관리자 사이트에 띄울 팝업(관리자) · FR-08 | ● |
| listGuideReads / markGuideRead (chapter_cd, read_ver) | GET·PUT /admin/guide-reads | 관리자 매뉴얼에서 내가 읽은 장(관리자 본인 것만) · FR-93 | ● |
| getNoticeAdmin | GET /admin/notices/{notice_id} | 공지 수정 창(본문·첨부) · FR-48 | ● |
| listCompanies | GET /admin/members/companies | 회사별 보기 · FR-46 | ● |
| getDocPages | GET /application-docs/{doc_no}/pages | 발급한 신청서의 쪽 그림 · FR-25 | ● |
| loadApplicationData | POST /applications/form | 신청서 화면 자료(기준 견적 금액). 신청서에 적히지 않는 가격은 금액 없이 있는지만 보냄 · FR-24 | ● |
| loadCart | GET /cart | 카트 화면(줄마다 금액·`expect`·`error`) · FR-16 | ● |
| logMenu | POST /admin/audit/menu | 메뉴 접근 감사로그 · FR-55 | ● |
| resetAdminPassword | POST /auth/admin/reset-password | 관리자 임시 비밀번호 발급(메일) · FR-58 | ● |
| saveFile | POST /files | 파일 올리기(storeFile 검사) | ● |
| setProductStatus | PUT /admin/products/{product_id}/status | 판매중지·재개 · FR-44 | ● |
| updateMyAdmin | PUT /admin/me | 관리자 내 정보 저장(이메일 변경은 현재 비밀번호 필요) · SCR-A-16 | ● |
| saveAlphaTexts (texts: cn, cc, cb) | PUT /admin/forms/alphas | 양식 4종 공통 α 안내 문구 저장 · FR-63 | ● |
| listAlphas | GET /admin/forms/alphas | 양식 미리보기에 넣는 α 안내 문구 · FR-67 | ● |
| listProductDetails | GET /admin/products/details | 신청서 미리보기에 쓰는 전체 상품의 자세한 내용 · FR-68 | ● |

화면의 기능 이름 없이 주소로 바로 부르는 것(서버만): `GET /quotes/{quote_no}/pdf`, `GET /application-docs/{doc_no}/pdf`, `GET /applications/{app_id}/preview`, `GET /files/{file_id}/content`, `GET /admin/forms/{form}/versions/{version_no}`. `saveFile`(POST /files)은 테스트 사이트에만 있고, 서버는 날인본·공지·양식처럼 쓰는 곳의 주소로 파일을 함께 받는다.
