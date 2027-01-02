# 데이터 구조 (파일 DB = 운영 DB 설계)

- **서버가 실제로 쓰는 표와 칸 전부는 서버 저장소의 `docs/db.md`가 기준이다**(표 관계 그림 포함. DB와 다르면 서버 시험이 실패한다). 이 문서는 테스트 사이트의 자료 형식, 상태 값, 문서 버전, 양식 형식을 적는다
- **서버에만 있는 것**: 표 `tb_fx_feed`·`tb_send_limit`·`tb_visit_log`·`tb_visit_detail`, 칸 `tb_admin`·`tb_member`의 `temp_pwd_until`, `tb_application`의 `bill_krw`·`reissue_yn`, `tb_application_upload`·`tb_quote`의 `visit_counted_yn`, `tb_quote.valid_until`, `tb_auth_code.try_cnt`, `tb_file.enc_yn`, `tb_mail_log`의 `send_status_cd`·`sent_dt`·`fail_reason`. `db/schema.sql`에 넣으면 테스트 사이트의 자료도 바꿔야 해서 넣지 않았다

- 운영 DDL: [db/schema.sql](../../db/schema.sql) (PostgreSQL)
- 테스트 단계 파일 DB: 데이터 저장소 `jplee0407/loa-site-data`의 `<테이블>.json` (이 저장소의 `data/`는 초기값)
- 일치 검사: `cd app && npm run check:schema` — DDL 컬럼과 파일 행의 키가 다르면 실패. `db/schema.sql`의 표가 이 문서에 없어도 실패. GitHub Actions 빌드에서도 검사

## 파일 형식

```json
{ "table": "tb_product", "next_id": 9, "rows": [ { "product_id": 1, "name_ko": "니켈", ... } ] }
```

- `rows`의 키 = DDL 컬럼 이름 (snake_case). 값의 형식도 DDL과 같게 둔다
- `next_id` = 일련번호 테이블의 다음 키 (운영의 시퀀스 역할). 복합키·코드 테이블은 `null`
- 일시 `*_dt`: `YYYY-MM-DDTHH:mm:ss` (운영 timestamp), 날짜는 `YYYY-MM-DD`
- 여부 `*_yn`: `'Y'` / `'N'`, 코드 `*_cd`: `tb_code` 값, 금액 `*_amt`: 숫자 (`null` = 금액 없음)
- 목록·구조가 있는 값은 `*_json` 컬럼에 JSON 문자열로 저장 (운영에서는 text 또는 jsonb)
- 비밀번호 `pwd_hash`: `pbkdf2_sha256$반복$솔트$해시` (PBKDF2-HMAC-SHA256 60만 회). 테스트·운영 같은 형식이라 이관 때 그대로 씀 ([security.md](security.md))
- **서버의 암호화 칸은 휴대폰 번호·이메일 주소·가격뿐이다**(12-24, `security.md` 4장). 아래와 표의 설명은 테스트 사이트 기준이다.
- **암호화 칸**: 개인정보(회원 이름·이메일·휴대폰, 관리자 이메일·전화, 메일 기록, 인증코드 이메일)와 가격(상품 가격·이력, 견적·신청 금액, 발급 문서 저장본)은 `enc:v1:...`(AES-256-GCM) 암호문으로 저장. 목록은 `db/crypto-columns.json`. 이메일 검색은 `*_bidx`(HMAC-SHA256 지문). 서비스는 복호화된 값만 다룸(`store/db.js`)
- 회원 잠금: `tb_member.status_cd = LOCKED`, `fail_cnt`(연속 실패 횟수, 5면 잠금) (FR-74)
- 탈퇴: `status_cd = WITHDRAWN`, `member_nm = '탈퇴회원'`, `email`·`phone_no`·`position_nm` = 빈 값, `email_bidx` = NULL. 구매 기록(tb_application·tb_application_doc·tb_quote·날인본)은 그대로 (FR-13)

## 공개 범위

데이터 저장소는 공개입니다. **가격(`tb_product_price`, `tb_product_price_hist`)은 테스트용 값만** 넣습니다. 그 밖의 정보(회사 정보, 직인·로고, 담당자 등)는 올려도 됩니다. 테스트 회원·문의 데이터에는 실제 고객 정보를 넣지 않습니다.

## 테이블 목록

| 테이블 | 내용 | 관리자 설정 | 관련 요구사항 |
|---|---|---|---|
| tb_code | 공통 코드 (톤수 구간, 기업 구분, 통화, 상태 등) | | |
| tb_file | 파일 (로고·직인·워터마크·사업자등록증·날인본·공지 첨부) | | FR-27, FR-48 |
| tb_seller, tb_seller_hist | 판매자 정보, 변경 이력 | CFG-01 | FR-73 |
| tb_fx_rate | 환율(고시일·USD·EUR). 입력·자동 갱신마다 새 행 = 이력. 출처 src_cd: API(서버 자동, reg_admin_id 없음) / MANUAL(관리자 입력). 현재 값 = 고시일이 가장 늦은 행(같으면 마지막 입력). 견적 계산에는 살 때 칸(`usd_tts`·`eur_tts`)을 쓰고(12-28) 매매기준율(`usd_rate`·`eur_rate`)과 팔 때(`usd_ttb`·`eur_ttb`)는 참고용. 살 때가 빈 줄은 예전에 매매기준율로 직접 입력한 것이라 그 값으로 계산. 서버에서 관리자가 버튼으로 받은 행은 API이면서 reg_admin_id가 있다 | CFG-12 | FR-17, FR-75 |
| tb_fx_margin | 환율에 더하는 금액(원). 바꿀 때마다 새 행 = 이력, 현재 값 = 마지막 행. 적용 환율 = 살 때 환율의 1의 자리 올림 + 이 금액 (12-23) | CFG-12 | FR-75 |
| tb_fx_feed | 은행 환율 가져오기 중단·다시 시작 이력(서버 DB에만). 마지막 행이 현재 상태, 행이 없으면 켜짐 | CFG-12 | FR-75 |
| tb_fx_bank | API 연동 은행명. 자동 갱신이 tb_fx_rate.src_nm에 넣는 이름. 바꿀 때마다 새 행 = 이력, 현재 값 = 마지막 행 (12-23) | CFG-12 | FR-75 |
| tb_quote_setting | 견적 조건 (용역기간, 지불조건, 유효기간 'N개월'(기본 1개월, 견적서에는 날짜로 표시) 또는 마지막 날짜 `valid_until_dt`(비었거나 지났으면 개월을 씀, 12-28), 유효기간은 화산협(위의 두 칸)과 비화산협(`other_valid_period`·`other_valid_until_dt`)을 따로 정하고 섞인 견적서는 먼저 끝나는 쪽(12-30), 공통 비고(후발등록·변경등록, `common_same_yn`이 Y면 변경등록에 후발등록 내용을 복사)) | CFG-02 | FR-64 |
| tb_stamp_fee | 기업 구분별 정부수입인지 금액 (fee_amt 후발등록, chg_fee_amt 변경등록) | CFG-03 | FR-66 |
| tb_price_item | [별지 2] 구매항목 (코드성) | | FR-41 |
| tb_admin | 관리자 계정 (견적 담당자). upd_dt = 최근 갱신일(12-20) | CFG-06 | FR-51, FR-61 |
| tb_product | 상품 기본정보, 판매 상태, 담당자, 견적 비고, 비발암(`noncarc_yn`)과 발암(`carc_yn`)은 둘 다 Y일 수 있음, 환경공단 안내 `keco_note`(NULL이면 기본 문구, 빈 글자면 넣지 않음), α 안내 박스를 넣을지 `alpha_yn` | CFG-04, CFG-07 | FR-40~44 |
| tb_product_price, tb_product_price_hist | 항목별 통화·금액, 가격 변동 이력 | CFG-05 | FR-43, FR-62 |
| tb_product_import | 엑셀 일괄 등록 이력 (12-26). 실패 수 = 전체 - created_cnt - updated_cnt. updated_cnt는 이미 있던 상품이고, 그 가운데 내용이 같던 수가 same_cnt(변경 없음)다. 나눠 세기 전의 이력은 same_cnt가 NULL. 원본 파일은 tb_file(암호화). 테스트 사이트는 file_id가 비어 있음 | | FR-42 |
| tb_substance, tb_substance_change | 기존화학물질 목록(열쇠 ke_no, cas_no는 없을 수 있음)과 목록을 바꾼 이력. 엑셀을 올릴 때마다 목록 전체를 바꾼다. 비어 있으면 상품과 비교하지 않는다 | | FR-90 |
| tb_app_common_text, tb_app_alpha | 신청서 공통 문구, α 안내(양식 4종 공통 CN·CC·CB. NC·NCC·TO·TOC는 예전 문서용) | CFG-08 | FR-63, FR-67 |
| tb_product_app_text | 상품별 신청서 문구 (공통 따름/직접 입력/표시 안 함) | CFG-08 | FR-67~69 |
| tb_app_form, tb_app_form_version | 신청서 양식, 버전별 본문(+ 그 버전의 [별지 2] 공통 문구 `b2c`) | CFG-09 | FR-49, FR-65 |
| tb_app_form_src | 신청서 원본 파일 보관 이력(docx, 자동으로 읽지 않음) | CFG-09 | FR-49 |
| tb_notice | 공지. 공개 대상 ALL·MEMBER·ADMIN(관리자 사이트), 관리자 공지의 구분 `kind_cd`(GENERAL·PATCH) | CFG-10 | FR-08, FR-48, FR-52, FR-53 |
| tb_service_notice | 서비스 중지 안내 (2행: 1 구매자 사이트, 2 관리자 사이트. 사용, 구분, 중지 시작·끝, 예고 일수, 제목·문구·문의, 2026-12-21) | CFG-11 | FR-80 |
| tb_admin_guide_read | 관리자 매뉴얼에서 관리자마다 읽은 장과 판. 관리자를 지우면 함께 지움 | | FR-93 |
| tb_company | 회사 정보. 사업자등록번호마다 한 줄(biz_no), 사업자등록증 파일과 올린 회원(biz_file_login_id, 이 회원과 관리자만 열람. 12-25), 마지막으로 고친 사람(upd_type_cd·upd_login_id·upd_company_nm, 이름은 조회 때 붙임)·일시 (12-24) | | FR-10, FR-46, FR-88 |
| tb_member | 회원 (이름·이메일·휴대폰 암호화, email_bidx, fail_cnt·LOCKED 잠금). 회사는 biz_no로 tb_company를 봄 | | FR-09~13, FR-74 |
| tb_auth_code | 인증코드 (가입·관리자 로그인·찾기) | | FR-60, FR-61 |
| tb_member_favorite | 회원의 관심물질(CAS 번호, 5개까지). 탈퇴하면 지움 | | FR-92 |
| tb_cart_item | 견적 카트 | | FR-14~16, FR-59, FR-71 |
| tb_quote, tb_quote_item | 견적서 (발급 당시 값 snapshot_json) | | FR-16, FR-17, FR-38, FR-39 |
| tb_manual_customer, tb_manual_cart_item | 수기 발급의 고객사와 고객사별 견적 카트. 모든 관리자가 함께 쓴다. 회사정보(info_json)는 암호화. 카트에는 금액을 두지 않고 볼 때마다 계산하며, manual_quote_id가 그 줄로 마지막에 발급한 견적서 | | FR-91 |
| tb_manual_quote, tb_manual_quote_item, tb_manual_application | 견적 수기 발급: 견적서, 물질, 신청서(고칠 때마다 새 버전). 회원·견적 이력·구매요청·정산과 이어지지 않는다. 금액과 발급 당시 값(고객 회사의 담당자·연락처·이메일 포함)은 암호화 | | FR-91 |
| tb_application | 참조권 구매신청서 (물질 1건, 구매자 정보는 회원 정보와 별개). quote_no = 금액 기준 견적번호(유효기간 안의 최근 견적) | | FR-21~28, FR-70 |
| tb_application_doc | 신청서 발급본(문서번호 A-처음 발급일-그날 순번-v버전)과 당시 내용. 내용이 바뀐 뒤 받을 때만 새 행(v+1) | | FR-25 |
| tb_application_upload | 날인본 업로드·취소 | | FR-27, FR-28, FR-33 |
| tb_inquiry | 문의. from_band_no = 톤수 상향에서 문의한 경우의 기존 톤수, content = 문의 내용(암호화), mail_id = 그때 보낸 메일. 문의 구분 칸(kind_cd)은 12-24에 없앰 | | FR-19, FR-20, FR-45, FR-81 |
| tb_mail_log | 알림 메일 (테스트: 발송 대신 기록). req_type_cd·req_id = 요청자(MEMBER / ADMIN / SYSTEM, 12-20) — 이름은 저장하지 않고 조회 때 붙임 | | FR-50 |
| tb_audit_log | 감사로그. 회사 정보를 고친 기록에는 actor_company_nm·actor_nm(암호화)·detail(한 줄에 '항목: 전 → 후')도 남김 | | FR-55 |
| tb_product_owner_hist | 실무 담당자가 물질을 맡은 기간(이름·부서는 맡을 때의 값, `end_dt`가 비면 지금 담당자). 서버는 V25를 적용한 때부터, 테스트 사이트는 2026-12-29부터 | | FR-36 |
| tb_visit_detail | **서버에만 있음**(V25). 유입 세부 이력: 접속 일시, 이번에 들어온 경로, 들어오기 전 사이트의 주소(`?` 뒤 삭제). 3개월 뒤 삭제. `tb_visit_log`와 이을 수 있는 값을 두지 않는다 | | FR-89 |
| tb_visit_log | **서버에만 있음**(V17). 유입 통계: 하루 한 줄에 종류(방문·견적·접수), 날짜, 같은 사람이 바로 전에 한 날짜, 경로, 기타의 사이트 이름. IP·회원 번호·시각은 없음. 센 견적과 접수는 `tb_quote`·`tb_application_upload`의 `visit_counted_yn`(서버에만, V18)에 표시해 하루에 두 번 세지 않는다 | | FR-89 |

## 발급 문서의 발급 당시 값 (NFR-09)

견적서(`tb_quote.snapshot_json`)와 신청서(`tb_application_doc.snapshot_json`)는 발급할 때 아래 값을 함께 저장하고, 다시 열 때 이 값으로 그립니다. 관리자가 나중에 설정을 바꿔도 이미 발급한 문서는 바뀌지 않습니다.

- 견적서: 판매자 정보(로고·직인 파일 id 포함), 견적 조건, 정부수입인지 금액, 견적 담당자, 환율, 품목별 금액, 견적 비고
- 신청서: 양식 코드·버전·본문, 상품별 문구 적용 결과, 구매 동의 항목, 금액, 구매자 정보, 워터마크

### 문서 버전 (2026-12-23)
- 견적서·신청서 스냅숏에는 문서 버전 `v`를 함께 저장한다. 지금 코드는 `v: 2`부터 `v: 4`까지의 문서를 그린다. **4(12-27)**: 후발등록 신청서를 원본 Word와 맞춘 모양으로 그린다(`docShared.js`의 `followsOriginal`). 3 이하로 저장된 신청서는 발급한 때의 모양 그대로다. **3(12-26)**: 신청서 α 안내 상자의 금액을 등록 가격으로 그린다. 2로 저장된 신청서는 발급한 때의 고정 문구 그대로다(예전 테스트 문서와 그 코드는 12-23에 삭제).
- **운영을 시작한 뒤** 문서 모양이나 금액 규칙을 바꿀 때는 `v`를 올리고, 이미 발급한 문서는 그때 모양 그대로 보이게 한다(발급한 PDF 파일을 보관하는 방법도 있음 — 이관 때 결정).
- 신청 조건 칸: `reg_cd`(NEW 후발등록 / UP 톤수 상향 / ADD 용도 추가), `from_band_no`(상향의 기등록 구간), `use_cnt`(전체 용도 수), `cu_yn`, `cu_cnt`(소비자 용도 수, 12-29. 비어 있으면 나누기 전의 자료이며 추가금액을 전체 용도 수로 곱하던 예전 금액 그대로 계산), `opt_f26_yn`, `opt_stamp_yn`, `opt_risk_yn`(유해성 파트, 12-24), `use_kind_cd`(톤수 상향의 용도, 12-30: SAME 용도 변경없음은 재작성 금액, ADD 용도 신규추가는 용도 추가 금액), `opt_cu_yn`(추가금액을 노출평가와 따로 고름, 12-30. 신청서는 `opt_json`의 `cu`). `use_kind_cd`와 `opt_cu_yn`이 비어 있는 예전 자료는 견적서와 비교할 때 이 두 가지를 견주지 않는다. 비어 있는 예전 행은 후발등록·용도 1개·유해성 파트 포함으로 본다(데이터 전환 필요 없음).
- 신청서에서 조건을 바꿔 다시 받은 견적서는 스냅숏의 `prev_no`에 이전 견적번호가 있다(FR-24).
- `tb_price_item.edit_cd`: LEAD 본부장·팀장만 / ALL 실무 담당자도. `form_yn`: N이면 신청서 표에 나오지 않음.
- 데이터 전환은 `app/scripts/migrate-2026-12-23.mjs <데이터 폴더>`(여러 번 실행해도 결과가 같음), 이어서 `migrate-2026-12-23b.mjs`, `migrate-2026-12-24.mjs`(회원의 회사 정보를 tb_company로 옮김), `migrate-2026-12-27.mjs`(후발등록 신청서 2종의 새 버전), `migrate-2026-12-30.mjs`(12-30 요청의 새 칸과 신청서 문구의 오타).
- 운영 서버에서는 회사 저장 + 회원 저장 + 감사로그를 한 트랜잭션으로 묶는다(테스트 버전은 파일마다 따로 저장).
- `tb_product.keco_yn`, `tb_product_app_text`의 `ALPHA`·`HIDE_ITEMS`: 12-29부터 쓰지 않는다(읽지도 저장하지도 않음). 예전 자료를 지우지 않으려고 칸은 남겨 둔다. 양식 공통 문구의 `ALPHA`도 발급 문서에는 쓰지 않는다. 환경공단 안내와 α 상자는 가격과 화산협 여부로 정한다.
- 발급 문서 스냅숏의 `v`(문서 버전)는 17이다. 17(2027-01-03)부터 적용 환율 줄을 보통 굵기로 적고, 16(2027-01-03)부터 견적서의 적용 환율 줄을 ※ 대신 달러 그림으로 시작하고, 15(2027-01-03)부터 견적서 비고의 글 시작 자리를 맞추고(문구는 그대로), 14(2027-01-02)부터 견적서 하단 상자를 두 줄로 적고, 13(2027-01-02)부터 견적서의 회사명 옆에 홈페이지(`url`) 대신 대표전화를 적고 `url`을 담지 않으며(DB의 `homepage_url` 칸은 남아 있으나 쓰지 않음), 12(2027-01-02)부터 개별 견적서의 항목 앞에 번호(1.1 형식)를 적으며, 11(2027-01-02)부터 개별 견적서에 발암 여부·간소화 여부 칸을 두고 기업 종류를 먼저 적으며, 10(2027-01-02)부터 비고의 (α)를 모양이 비슷한 글자(ɑ)로 적어도 α 상자를 넣고, 9(2027-01-02)부터 받지 않는 위해성 자료의 비용을 '-'로 적는다. 8(12-31)부터 톤수 상향의 0원·마이너스 차액을 그대로 적고(7까지는 0원으로 보고 '-'), 공통 비고와 똑같은 물질별 비고 줄은 한 번만 적는다. 아래는 6까지의 설명이다(`DOC_VERSION`, `docShared.js`와 서버의 `QuoteSnapshot`·`ApplicationSnapshot`). 5부터 환경공단 안내·α 상자 자동, 나눈 용도 수. 6(12-30)부터 노출평가와 별지 26호는 산업적 용도 수로 계산, 추가금액은 따로 고름, α 상자는 비고의 (α) 번호 아래, 환경공단 안내는 물질별 문구(`splitsUses`). 그 전 문서는 발급한 때의 모양으로 그린다. 견적서 스냅숏을 화면에 보낼 때와 신청서 스냅숏에서 정부생산자료(`g0`~`g3`)는 금액 대신 있는지(1, 0)만 담는다.

## 신청서 양식 본문 형식 (tb_app_form_version.body_json, 2026-12-20)

```json
{ "head": [["t", "제목"], ["h", "< 약 관 >"], ["p", "본문 {{업체명}}"]],
  "b1": [["h", "[별지 1] …"], ["p", "…"]],
  "b3": [["c", "가운데 문단"]],
  "b2c": { "foot": "판매 범위 각주", "notes": ["1. 비고", "2. 비고"], "alpha": "nc | ncc | none" } }
```

- 문단 = `[종류, 문구]` 또는 `[종류, 문구, { "var": "키" }]`. 종류: `t` 제목, `h` 소제목, `c` 가운데, `p` 본문. 자리표시 `{{업체명}}` `{{주소}}` `{{물질}}` `{{계약일}}`.
- 세 번째 값 `{ "var": "키" }`는 **"물질별로 바꿀 수 있는 문단" 표시(구조만, 아직 화면 없음)**. 나중에 별지 2 외에도 물질별 차이가 생기면, 이 키로 `tb_product_app_text`(field_cd = 키)에 공통 따름/직접 입력/표시 안 함을 두는 방식으로 넓힌다. 지금 렌더러는 이 값을 무시한다.
- `b2c`: 그 버전을 저장할 때의 [별지 2] 공통 문구. 현재 값은 `tb_app_common_text`에도 함께 저장하며(신청서를 만들 때는 이 표를 읽음), 버전에 남겨 이력으로 본다. `b2c`가 없는 옛 버전(v1)은 `tb_app_common_text` 값을 쓴다.
- 구매 동의사항 표·구매자 정보 표·[별지 2] 비용 표·각주·비고·α 박스는 본문에 넣지 않는다(프로그램이 상품·회원 정보로 만든다).


## 색인(인덱스)과 집계 쿼리 (2026-12-22)

- `db/schema.sql` 끝: 이메일 지문 색인 3개 + 날짜·담당자 색인 6개(업로드일·견적 발행일·문의 일시·실무 담당자·감사로그 일시·메일 일시). 대시보드 건수와 목록 기간 조회가 자료가 많아져도 빠르도록.
- `db/queries/dashboard.sql`: 관리자 대시보드 건수(이번 달·지난달·최근 12주)를 운영 DB에서 세는 SQL. 규칙 원본은 `app/src/domain/dashboard.js`이며 결과가 같아야 한다(운영 DB 준비 후 비교).
