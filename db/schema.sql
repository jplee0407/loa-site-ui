-- LOA 참조권 구매사이트 운영 DB 설계 (PostgreSQL)
-- 테스트 단계 파일 DB(data/<테이블>.json)와 테이블·컬럼 이름, 키, 코드값을 같게 유지한다 (NFR-11).
-- 파일 DB 검사: app/scripts/check-schema.mjs 가 이 파일의 컬럼 목록과 data/*.json 행을 비교한다.
-- 규칙: 컬럼 이름 snake_case, 일시 *_dt (timestamp), 여부 *_yn ('Y'/'N'), 코드 *_cd (tb_code 참조), 금액 *_amt (numeric, 단 암호화 칸은 varchar 암호문 — db/crypto-columns.json)

-- ============ 공통 ============
CREATE TABLE tb_code (
  code_grp      varchar(30)  NOT NULL,          -- 코드 그룹 (BAND, COMPANY_SIZE, CURRENCY ...)
  code          varchar(30)  NOT NULL,
  code_nm       varchar(100) NOT NULL,
  sort_ord      integer      NOT NULL DEFAULT 0,
  use_yn        char(1)      NOT NULL DEFAULT 'Y',
  PRIMARY KEY (code_grp, code)
);

CREATE TABLE tb_file (
  file_id       bigint       PRIMARY KEY,
  file_nm       varchar(255) NOT NULL,           -- 원래 파일 이름
  mime_type     varchar(100),
  file_size     bigint,
  storage_path  varchar(500) NOT NULL,           -- 테스트: data 저장소 안 경로 / 운영: 서버 저장 경로
  reg_dt        timestamp    NOT NULL
);

-- ============ 관리자 설정 (CFG) ============
-- CFG-01 판매자 정보 (1행)
CREATE TABLE tb_seller (
  seller_id     integer      PRIMARY KEY,        -- 항상 1
  corp_nm       varchar(100) NOT NULL,
  biz_no        varchar(20)  NOT NULL,
  ceo_nm        varchar(50)  NOT NULL,
  zip_cd        varchar(10),
  addr1         varchar(300) NOT NULL,           -- 도로명주소 (견적서 공급자 주소 1줄째)
  addr2         varchar(300),                    -- 상세주소 (2줄째)
  tel_no        varchar(30)  NOT NULL,
  fax_no        varchar(30),
  email         varchar(100),
  homepage_url  varchar(200),
  logo_file_id  bigint REFERENCES tb_file(file_id),
  seal_file_id  bigint REFERENCES tb_file(file_id),
  upd_dt        timestamp,
  upd_admin_id  bigint
);
CREATE TABLE tb_seller_hist (
  hist_id       bigint       PRIMARY KEY,
  seller_id     integer      NOT NULL,
  chg_items     varchar(300) NOT NULL,           -- 바뀐 항목 이름 (예: 대표 전화, 팩스)
  before_json   text,
  after_json    text,
  reg_dt        timestamp    NOT NULL,
  reg_admin_id  bigint
);

-- CFG-12 환율 (입력·자동 갱신마다 새 행 = 이력, 현재 값 = 고시일이 가장 늦은 행, FR-75)
CREATE TABLE tb_fx_rate (
  fx_id         bigint        PRIMARY KEY,
  notice_dt     date          NOT NULL,          -- 고시일
  usd_rate      numeric(10,2),                   -- 1달러의 매매기준율(참고용). 직접 입력한 환율은 비어 있음(12-29 전에는 여기에 입력)
  eur_rate      numeric(10,2),                   -- 1유로의 매매기준율(참고용)
  src_cd        varchar(10)   NOT NULL,          -- API(서버 자동 갱신) / MANUAL(관리자 입력)
  memo          varchar(200),
  reg_dt        timestamp     NOT NULL,
  reg_admin_id  bigint,                          -- 입력한 관리자 (API면 NULL)
  src_nm        varchar(50)   NOT NULL, -- 은행명(API면 tb_fx_bank 현재 값, 직접 입력이면 적은 값): 견적서 비고에 그대로 나옴 (FR-75, 2026-12-23)
  usd_tts       numeric(10,2),                   -- 1달러를 살 때(송금 보낼 때, 전신환매도율). 견적 계산에 쓰는 값. 비어 있으면(예전 직접 입력) 매매기준율로 계산
  usd_ttb       numeric(10,2),                   -- 1달러를 팔 때(참고용)
  eur_tts       numeric(10,2),                   -- 1유로를 살 때. 견적 계산에 쓰는 값
  eur_ttb       numeric(10,2)                    -- 1유로를 팔 때(참고용)
);
CREATE INDEX ix_fx_rate_notice ON tb_fx_rate (notice_dt DESC, fx_id DESC);
-- 환율에 더하는 금액 (FR-75, 2026-12-23): 바꿀 때마다 새 행 = 이력, 현재 값 = 마지막 행. 적용 환율 = 살 때 환율의 1의 자리 올림 + margin_amt
CREATE TABLE tb_fx_margin (
  margin_id     bigint        PRIMARY KEY,
  margin_amt    integer       NOT NULL,          -- 더하는 금액(원, 0~500). USD·EUR 같이 적용
  memo          varchar(200),
  reg_dt        timestamp     NOT NULL,
  reg_admin_id  bigint
);
-- API 연동 은행명 (FR-75, 2026-12-23): 자동 갱신이 tb_fx_rate.src_nm 에 넣는 이름. 바꿀 때마다 새 행 = 이력, 현재 값 = 마지막 행
CREATE TABLE tb_fx_bank (
  bank_id       bigint        PRIMARY KEY,
  bank_nm       varchar(50)   NOT NULL,
  memo          varchar(200),
  reg_dt        timestamp     NOT NULL,
  reg_admin_id  bigint
);

-- CFG-02 견적 조건 (1행)
CREATE TABLE tb_quote_setting (
  setting_id    integer      PRIMARY KEY,        -- 항상 1
  service_term  varchar(200) NOT NULL,           -- 용역기간
  payment_terms varchar(200) NOT NULL,           -- 대금지불조건
  valid_period  varchar(50)  NOT NULL,           -- 견적유효기간 'N개월'(1~12, 기본 '1개월'). 견적서에는 발급일 + N개월 날짜(YYYY-MM-DD까지)로 표시
  common_note   text,                            -- 공통 비고, 후발등록용 (줄바꿈 구분)
  upd_dt        timestamp,
  upd_admin_id  bigint,
  common_note_chg text,                          -- 공통 비고, 변경등록용 (FR-85, 2026-12-23)
  common_same_yn char(1)     NOT NULL DEFAULT 'N', -- Y = 후발등록 공통 비고를 변경등록에서도 사용(내용을 복사해 둠, 2026-12-23)
  valid_until_dt date,                           -- 마지막 날짜로 정한 견적유효기간(FR-64, 12-28). 비어 있거나 지났으면 valid_period를 씀
  other_valid_period varchar(50) NOT NULL DEFAULT '1개월', -- 비화산협 물질의 견적유효기간. valid_period와 valid_until_dt는 화산협 물질의 것 (FR-64, 12-30)
  other_valid_until_dt date                      -- 비화산협 물질의 마지막 날짜
);

-- CFG-11 서비스 중지 안내 (1행, FR-80, 2026-12-21): 중지 기간에는 구매자·공개 화면 대신 안내 화면, 관리자 화면은 그대로
CREATE TABLE tb_service_notice (
  setting_id    integer      PRIMARY KEY,        -- 1 구매자 사이트 / 2 관리자 사이트
  use_yn        char(1)      NOT NULL,           -- Y = 중지 안내 사용(기간에 맞춰 자동 적용) / N = 사용 안 함
  kind_cd       varchar(20)  NOT NULL,           -- REGULAR(정기 점검) / URGENT(긴급 점검) / MOVE(서비스 이전) / ETC
  title         varchar(200) NOT NULL,
  body          text         NOT NULL,           -- 안내 문구(줄바꿈 구분)
  contact       varchar(300),                    -- 문의 안내 문구(비우면 판매자 정보의 전화·이메일)
  start_dt      timestamp,                       -- 중지 시작 (이 시각부터 안내 화면)
  end_dt        timestamp,                       -- 중지 끝(예정). 비우면 '끝나는 대로'
  pre_days      integer      NOT NULL,           -- 예고 띠: 시작 며칠 전부터 사이트 위쪽에 알림(0 = 안 띄움)
  upd_dt        timestamp,
  upd_admin_id  bigint
);

-- CFG-03 기업 구분별 전자수입인지 금액
CREATE TABLE tb_stamp_fee (
  company_size_cd varchar(30) PRIMARY KEY,       -- SMALL / MEDIUM / LARGE
  fee_amt       numeric(12)  NOT NULL,           -- 후발등록
  upd_dt        timestamp,
  chg_fee_amt   numeric(12)  NOT NULL            -- 변경등록 (FR-66, 2026-12-23)
);

-- [별지 2] 참조권 구매항목 (코드성)
CREATE TABLE tb_price_item (
  item_cd       varchar(20)  PRIMARY KEY,        -- OP, T0~T3, RISK, ADM, DOC, EXP + (2026-12-23) G0~G3 정부생산자료, ETC 별도 시험, EXPC 노출평가(발암), ADD·ADDC 용도 추가, REEXP·REEXPC 재작성, CU 소비자 용도 추가금액, REDOC 변경등록 서류, F26 별지 26호
  item_grp      integer      NOT NULL,           -- 1 협의체 참조권 구매 / 2 물질 등록 컨설팅
  item_nm       varchar(100) NOT NULL,
  tonnage_txt   varchar(50),
  band_no       integer,                         -- 시험자료 톤수 구간 (0~3), 그 외 NULL
  need_cd       varchar(20)  NOT NULL,           -- REQUIRED / BAND / AUTO_10T / OPTIONAL / OPTIONAL_ALPHA
  sort_ord      integer      NOT NULL,
  form_yn       char(1)      NOT NULL DEFAULT 'Y', -- 구매신청서 표에 나오는 항목 Y / 금액 계산에만 쓰는 항목 N (FR-87, 2026-12-23)
  edit_cd       varchar(10)  NOT NULL DEFAULT 'LEAD' -- 가격 입력 권한: LEAD 본부장·팀장만 / ALL 실무 담당자도 (FR-86)
);

-- CFG-06 관리자 계정 (견적 담당자로 지정)
CREATE TABLE tb_admin (
  admin_id      bigint       PRIMARY KEY,
  login_id      varchar(50)  NOT NULL UNIQUE,
  pwd_hash      varchar(200) NOT NULL,           -- 단방향: pbkdf2_sha256$반복$솔트$해시 (docs/dev/security.md)
  admin_nm      varchar(50)  NOT NULL,
  position_nm   varchar(50),
  dept_nm       varchar(50),
  role_cd       varchar(20)  NOT NULL,           -- LEAD(본부장/팀장) / STAFF(실무 담당자)
  tel_no        varchar(400),                    -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  email         varchar(400) NOT NULL,           -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  email_bidx    varchar(64)  NOT NULL,           -- 이메일 검색용 지문 HMAC-SHA256(소문자 이메일)
  status_cd     varchar(20)  NOT NULL,           -- ACTIVE / LOCKED
  fail_cnt      integer      NOT NULL DEFAULT 0,
  last_login_dt timestamp,
  reg_dt        timestamp    NOT NULL,
  upd_dt        timestamp                        -- 최근 갱신일: 계정 수정·잠금·잠금 해제·비밀번호 재설정 (FR-51, 2026-12-20)
);

-- CFG-04, CFG-07 상품
CREATE TABLE tb_product (
  product_id    bigint       PRIMARY KEY,
  name_ko       varchar(200) NOT NULL,
  name_en       varchar(300),
  cas_no        varchar(30)  NOT NULL UNIQUE,
  ke_no         varchar(30),
  max_band      integer      NOT NULL,           -- 최대 등록 톤수 구간 0~3
  sale_yn       char(1)      NOT NULL,           -- 판매물질 Y / 비판매물질 N
  kcia_yn       char(1)      NOT NULL,           -- 화산협 Y / 비화산협 N (양식·워터마크 결정)
  status_cd     varchar(20)  NOT NULL,           -- ON_SALE / STOPPED
  owner_admin_id bigint REFERENCES tb_admin(admin_id),  -- 실무 담당자
  quote_admin_id bigint REFERENCES tb_admin(admin_id),  -- 견적 담당자 (CFG-06)
  quote_note    text,                            -- 견적서 [견적 설명] (CFG-07)
  del_yn        char(1)      NOT NULL DEFAULT 'N',
  reg_dt        timestamp    NOT NULL,
  upd_dt        timestamp,
  upd_admin_id  bigint,                          -- 최종 수정자
  carc_yn       char(1)      NOT NULL DEFAULT 'N', -- 발암물질 Y: 노출평가·재작성·용도 추가에 발암 금액을 쓴다 (FR-84)
  simple_yn     char(1)      NOT NULL DEFAULT 'N', -- 간소화 등록 물질 Y: 10톤 이상이어도 위해성 자료 없음 (FR-84)
  quote_note_chg text,                           -- 견적서 비고(변경등록용) (FR-85). quote_note 는 후발등록용
  note_same_yn  char(1)      NOT NULL DEFAULT 'N', -- Y = 후발등록 비고를 변경등록에서도 사용 (엑셀 일괄 등록에서만 고른다)
  quote_note_mode_cd varchar(10) NOT NULL DEFAULT 'INHERIT', -- 견적서 비고(후발등록): INHERIT 공통 비고 + 이 물질의 문구 / CUSTOM 직접 입력한 문구만 / HIDE 넣지 않음 (FR-85)
  quote_note_chg_mode_cd varchar(10) NOT NULL DEFAULT 'INHERIT', -- 견적서 비고(변경등록)
  keco_yn       char(1)      NOT NULL DEFAULT 'N', -- 쓰지 않음(2026-12-29, 정부생산자료 가격으로 정함). 예전 자료 때문에 칸만 남김
  noncarc_yn    char(1)      NOT NULL DEFAULT 'Y', -- 비발암물질 Y. 발암과 함께 Y일 수 있고, 둘 다면 금액은 발암으로 정한다 (FR-84, 12-30)
  keco_note     text,                            -- 한국환경공단 안내 문구. NULL이면 기본 문구, 빈 글자면 넣지 않음 (FR-85, 12-30)
  alpha_yn      char(1)      NOT NULL DEFAULT 'Y'  -- 신청서에 α 안내 박스를 넣을지 (FR-63, 12-30)
);

-- CFG-05 상품 가격 ([별지 2] 항목별)
CREATE TABLE tb_product_price (
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  item_cd       varchar(20)  NOT NULL REFERENCES tb_price_item(item_cd),
  currency_cd   varchar(3)   NOT NULL,           -- KRW / EUR / USD
  price_amt     varchar(200),                    -- 가격(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json). NULL = 금액 없음('-')
  PRIMARY KEY (product_id, item_cd)
);
CREATE TABLE tb_product_price_hist (
  hist_id       bigint       PRIMARY KEY,
  product_id    bigint       NOT NULL,
  item_cd       varchar(20)  NOT NULL,
  currency_cd   varchar(3),
  before_amt    varchar(200),                    -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  after_amt     varchar(200),                    -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  reg_dt        timestamp    NOT NULL,
  reg_admin_id  bigint
);

-- 상품 엑셀 일괄 등록 이력 (FR-42)
CREATE TABLE tb_product_import (
  import_id     bigint       PRIMARY KEY,
  admin_id      bigint       NOT NULL,           -- 등록한 관리자. 계정을 지워도 이력은 남으므로 참조로 묶지 않는다
  admin_nm      varchar(50)  NOT NULL,           -- 등록할 때의 이름
  file_id       bigint       REFERENCES tb_file(file_id), -- 등록에 쓴 원본 엑셀(암호화해 저장). 테스트 사이트는 NULL
  file_nm       varchar(255) NOT NULL,
  total_cnt     integer      NOT NULL,
  created_cnt   integer      NOT NULL DEFAULT 0, -- 신규
  updated_cnt   integer      NOT NULL DEFAULT 0, -- 이미 있던 상품(변경 + 변경 없음). 실패 = 전체 - 신규 - 이 수
  same_cnt      integer,                         -- updated_cnt 가운데 내용이 같던 상품(변경 없음). 나누어 세기 전의 이력은 NULL
  reg_dt        timestamp    NOT NULL
);

-- 기존화학물질 목록과 바꾼 이력 (FR-90). 목록은 엑셀을 올려 통째로 바꾼다
CREATE TABLE tb_substance (
  ke_no         varchar(30)   PRIMARY KEY,
  seq_no        integer       NOT NULL,          -- 원본 목록의 연번
  name_en       varchar(1000) NOT NULL,          -- 이름이 여러 개면 ;로 이어져 있음
  cas_no        varchar(30)                      -- 없는 물질은 NULL. 하나의 CAS에 KE가 둘일 수 있음
);
CREATE INDEX ix_substance_cas ON tb_substance (cas_no);
CREATE TABLE tb_substance_change (
  change_id     bigint       PRIMARY KEY,
  file_nm       varchar(255) NOT NULL,
  total_cnt     integer      NOT NULL,
  no_cas_cnt    integer      NOT NULL,           -- CAS가 없는 물질
  added_cnt     integer      NOT NULL,
  removed_cnt   integer      NOT NULL,
  changed_cnt   integer      NOT NULL,           -- 이름이나 CAS가 바뀐 물질
  admin_id      bigint       NOT NULL,           -- 계정을 지워도 이력은 남으므로 참조로 묶지 않는다
  admin_nm      varchar(50)  NOT NULL,
  reg_dt        timestamp    NOT NULL
);

-- 견적 수기 발급 (FR-91): 사이트를 쓰지 않는 고객의 견적서와 신청서. 회원, 견적 이력, 구매요청, 정산과 연결하지 않는다
CREATE TABLE tb_manual_quote (
  manual_quote_id bigint      PRIMARY KEY,
  quote_no      varchar(30)  NOT NULL UNIQUE,    -- M-YYYYMMDD-NNN
  kind_cd       varchar(20)  NOT NULL,           -- SINGLE(물질별) / COMBINED(통합)
  company_nm    varchar(200) NOT NULL,
  company_size_cd varchar(20) NOT NULL,          -- LARGE 대기업 / MIDSIZE 중견기업 / MEDIUM 중기업 / SMALL 소기업
  total_krw     varchar(200) NOT NULL,           -- 금액(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  snapshot_json text         NOT NULL,           -- 발급 당시 값(회사 정보와 담당자 연락처 포함) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  issue_dt      timestamp    NOT NULL,
  valid_until   date         NOT NULL,           -- 유효한 마지막 날
  admin_id      bigint       NOT NULL,           -- 계정을 지워도 이력은 남으므로 참조로 묶지 않는다
  admin_nm      varchar(50)  NOT NULL
);
CREATE INDEX ix_manual_quote_issue_dt ON tb_manual_quote (issue_dt);
CREATE TABLE tb_manual_quote_item (
  manual_quote_id bigint      NOT NULL REFERENCES tb_manual_quote(manual_quote_id),
  seq           integer      NOT NULL,
  product_id    bigint       NOT NULL,
  name_ko       varchar(300) NOT NULL,           -- 발급할 때의 이름
  cas_no        varchar(30)  NOT NULL,
  reg_cd        varchar(10)  NOT NULL,           -- NEW 후발등록 / UP 톤수 상향 / ADD 용도 추가
  from_band_no  integer,
  band_no       integer      NOT NULL,
  amount_krw    varchar(200) NOT NULL,           -- 금액(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  use_kind_cd   varchar(10),                     -- 톤수 상향의 용도: SAME 용도 변경없음 / ADD 용도 신규추가. 그 밖과 12-30 전의 자료는 비어 있음 (FR-83)
  PRIMARY KEY (manual_quote_id, seq)
);
CREATE TABLE tb_manual_application (             -- 물질마다 한 부. 내용을 고쳐 다시 확인하면 새 버전을 더한다
  manual_app_id bigint       PRIMARY KEY,
  manual_quote_id bigint      NOT NULL,
  seq           integer      NOT NULL,
  version_no    integer      NOT NULL,
  doc_no        varchar(40)  NOT NULL UNIQUE,    -- 견적번호-물질 순번-v버전
  company_nm    varchar(200) NOT NULL,           -- 신청서에 적은 업체명
  contract_dt   date         NOT NULL,
  snapshot_json text         NOT NULL,           -- 발급 당시 값 -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  reg_dt        timestamp    NOT NULL,
  admin_id      bigint       NOT NULL,
  admin_nm      varchar(50)  NOT NULL,
  UNIQUE (manual_quote_id, seq, version_no),
  FOREIGN KEY (manual_quote_id, seq) REFERENCES tb_manual_quote_item(manual_quote_id, seq)
);
CREATE TABLE tb_manual_customer (                -- 수기 발급의 고객사. 모든 관리자가 함께 쓴다. 회원의 회사와 이어지지 않는다
  customer_id   bigint       PRIMARY KEY,
  company_nm    varchar(200) NOT NULL,
  company_size_cd varchar(20) NOT NULL,          -- LARGE 대기업 / MIDSIZE 중견기업 / MEDIUM 중기업 / SMALL 소기업
  info_json     text         NOT NULL,           -- 대표이사, 사업자등록번호, 주소, 담당자, 연락처, 이메일 -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  reg_dt        timestamp    NOT NULL,
  upd_dt        timestamp    NOT NULL,
  admin_id      bigint       NOT NULL,           -- 마지막으로 저장한 관리자
  admin_nm      varchar(50)  NOT NULL
);
CREATE TABLE tb_manual_cart_item (               -- 고객사마다 하나씩 있는 견적 카트. 금액은 두지 않고 볼 때마다 계산한다
  cart_item_id  bigint       PRIMARY KEY,
  customer_id   bigint       NOT NULL REFERENCES tb_manual_customer(customer_id),
  product_id    bigint       NOT NULL,           -- tb_product
  reg_cd        varchar(10)  NOT NULL,           -- NEW 후발등록 / UP 톤수 상향 / ADD 용도 추가
  use_kind_cd   varchar(10),                     -- 톤수 상향의 용도: SAME 용도 변경없음 / ADD 용도 신규추가
  from_band_no  integer,
  band_no       integer      NOT NULL,
  use_cnt       integer      NOT NULL,
  cu_yn         char(1)      NOT NULL,
  cu_cnt        integer,
  opt_doc_yn    char(1)      NOT NULL,
  opt_exp_yn    char(1)      NOT NULL,
  opt_cu_yn     char(1),
  opt_f26_yn    char(1)      NOT NULL,
  opt_stamp_yn  char(1)      NOT NULL,
  opt_risk_yn   char(1)      NOT NULL,
  manual_quote_id bigint     REFERENCES tb_manual_quote(manual_quote_id), -- 이 줄로 마지막에 발급한 견적서
  reg_dt        timestamp    NOT NULL,           -- 담은 일시
  admin_id      bigint       NOT NULL,           -- 담은 관리자
  admin_nm      varchar(50)  NOT NULL
);

-- CFG-08 신청서 문구: 양식 공통 + 상품별
CREATE TABLE tb_app_common_text (
  form_cd       varchar(10)  NOT NULL,           -- KCIA / TO21 / KCIA_CHG / TO21_CHG(변경등록)
  field_cd      varchar(20)  NOT NULL,           -- FOOT / NOTES / ALPHA
  content_json  text         NOT NULL,           -- FOOT: 문자열, NOTES: 문자열 배열, ALPHA: NC/NCC/TO/TOC/NONE
  PRIMARY KEY (form_cd, field_cd)
);
CREATE TABLE tb_app_alpha (
  alpha_cd      varchar(10)  PRIMARY KEY,        -- CN(비발암) / CC(발암) / CB(둘 다): 양식 4종 공통. NC·NCC·TO·TOC는 예전 문서용
  alpha_nm      varchar(50)  NOT NULL,
  lines_json    text         NOT NULL
);
CREATE TABLE tb_product_app_text (
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  field_cd      varchar(20)  NOT NULL,           -- FOOT / NOTES (ALPHA / HIDE_ITEMS는 2026-12-29부터 쓰지 않음)
  mode_cd       varchar(20)  NOT NULL,           -- INHERIT(공통 따름) / CUSTOM(직접 입력) / HIDE(표시 안 함)
  content_json  text,
  PRIMARY KEY (product_id, field_cd)
);

-- CFG-09 참조권 구매신청서 양식
CREATE TABLE tb_app_form (
  form_cd       varchar(10)  PRIMARY KEY,        -- KCIA(화산협) / TO21(티오이십일) / KCIA_CHG·TO21_CHG(변경등록, FR-87)
  form_nm       varchar(50)  NOT NULL,
  party_nm      varchar(20)  NOT NULL,           -- 규약당사자 / 협약당사자
  cur_version_no integer     NOT NULL,
  src_file_nm   varchar(255),
  watermark_file_id bigint REFERENCES tb_file(file_id),
  upd_dt        timestamp
);
CREATE TABLE tb_app_form_version (
  form_cd       varchar(10)  NOT NULL,
  version_no    integer      NOT NULL,
  body_json     text         NOT NULL,           -- 본문 블록 {head:[[type,text(,{var})]...], b1:[...], b3:[...], b2c:{foot,notes,alpha}} (docs/dev/data-model.md)
  reg_dt        timestamp    NOT NULL,
  reg_admin_id  bigint,
  PRIMARY KEY (form_cd, version_no)
);
-- 신청서 원본 파일 보관 이력 (docx, 자동으로 읽지 않음 · FR-49 2026-12-20). 새로 올려도 이전 원본은 남는다
CREATE TABLE tb_app_form_src (
  src_id        bigint       PRIMARY KEY,
  form_cd       varchar(10)  NOT NULL REFERENCES tb_app_form(form_cd),
  file_id       bigint       REFERENCES tb_file(file_id),  -- 초기 자료처럼 파일이 없으면 NULL
  file_nm       varchar(255) NOT NULL,
  reg_dt        timestamp    NOT NULL,
  reg_admin_id  bigint
);

-- CFG-10 공지
CREATE TABLE tb_notice (
  notice_id     bigint       PRIMARY KEY,
  title         varchar(300) NOT NULL,
  content       text         NOT NULL,
  target_cd     varchar(10)  NOT NULL,           -- ALL / MEMBER / ADMIN(관리자 사이트에만, 구매자에게 주지 않음)
  kind_cd       varchar(10)  NOT NULL DEFAULT 'GENERAL', -- 관리자 공지의 구분: GENERAL 일반 / PATCH 패치 안내
  popup_yn      char(1)      NOT NULL,
  popup_start_dt date,
  popup_end_dt  date,                            -- 기본 등록일 + 3일
  file_ids      varchar(200),                    -- 첨부 tb_file id 목록 (쉼표)
  del_yn        char(1)      NOT NULL DEFAULT 'N',
  reg_dt        timestamp    NOT NULL,
  reg_admin_id  bigint
);

-- 관리자 매뉴얼에서 관리자마다 읽은 장 (FR-93). 매뉴얼의 글은 화면 프로그램에 있다
CREATE TABLE tb_admin_guide_read (
  admin_id      bigint       NOT NULL REFERENCES tb_admin(admin_id) ON DELETE CASCADE,
  chapter_cd    varchar(40)  NOT NULL,           -- 장의 이름표
  read_ver      integer      NOT NULL,           -- 읽은 판. 화면의 장이 더 새 판이면 NEW
  read_dt       timestamp    NOT NULL,
  PRIMARY KEY (admin_id, chapter_cd)
);

-- ============ 회원·거래 ============
-- 회사 정보: 사업자등록번호마다 한 줄. 회원·관리자 누가 고쳐도 이 줄이 바뀜 (FR-10, FR-46, FR-88, 2026-12-24)
CREATE TABLE tb_company (
  biz_no        varchar(20)  PRIMARY KEY,
  company_nm    varchar(200) NOT NULL,
  ceo_nm        varchar(50)  NOT NULL,
  company_size_cd varchar(20) NOT NULL,          -- SMALL / MEDIUM / LARGE (CFG-03 금액 결정)
  zip_cd        varchar(10),
  addr1         varchar(300),
  addr2         varchar(300),
  company_tel_no varchar(30),                    -- 회사 대표전화 (선택)
  homepage_url  varchar(200),                    -- 회사 홈페이지 (선택)
  biz_file_id   bigint REFERENCES tb_file(file_id), -- 최근 사업자등록증
  biz_file_login_id varchar(50),                 -- 그 파일을 올린 회원의 아이디. 관리자가 올렸거나 기록이 없으면 NULL (FR-10)
  reg_dt        timestamp    NOT NULL,
  upd_dt        timestamp    NOT NULL,           -- 최종 갱신일
  upd_type_cd   varchar(10)  NOT NULL,           -- 마지막으로 고친 사람: MEMBER / ADMIN
  upd_login_id  varchar(50)  NOT NULL,           -- 그 사람의 아이디(이름은 조회 때 붙임)
  upd_company_nm varchar(200)                    -- 고칠 때의 소속회사
);

CREATE TABLE tb_member (
  member_id     bigint       PRIMARY KEY,
  login_id      varchar(50)  NOT NULL UNIQUE,
  pwd_hash      varchar(200) NOT NULL,           -- 단방향: pbkdf2_sha256$반복$솔트$해시
  member_nm     varchar(400) NOT NULL,           -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  email         varchar(400) NOT NULL,           -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  email_bidx    varchar(64),                     -- 이메일 검색용 지문 (아이디·비밀번호 찾기). 탈퇴하면 NULL
  phone_no      varchar(400),                    -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  position_nm   varchar(50),                     -- 담당자 직책 (선택, 견적서 공급받는자)
  biz_no        varchar(20)  NOT NULL REFERENCES tb_company(biz_no), -- 소속 회사. 같은 번호로 여러 명 가입 가능 (FR-10)
  status_cd     varchar(20)  NOT NULL,           -- ACTIVE / LOCKED(비밀번호 5번 틀림) / WITHDRAWN(이름=탈퇴회원, 이메일·휴대폰·직책 지움, 구매 기록은 남김)
  fail_cnt      integer      NOT NULL DEFAULT 0, -- 연속 로그인 실패 횟수 (5번이면 잠금)
  reg_dt        timestamp    NOT NULL,
  last_login_dt timestamp,
  withdraw_dt   timestamp
);

CREATE TABLE tb_auth_code (
  code_id       bigint       PRIMARY KEY,
  purpose_cd    varchar(20)  NOT NULL,           -- SIGNUP / ADMIN_LOGIN / FIND_ID / RESET_PWD
  target_email  varchar(400) NOT NULL,           -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  target_email_bidx varchar(64) NOT NULL,        -- 이메일 검색용 지문
  auth_code     varchar(10)  NOT NULL,
  expire_dt     timestamp    NOT NULL,           -- 발송 + 5분
  used_yn       char(1)      NOT NULL DEFAULT 'N',
  reg_dt        timestamp    NOT NULL
);

-- 관심물질 (FR-92): 회원마다 CAS 번호 7개까지
CREATE TABLE tb_member_favorite (
  favorite_id   bigint       PRIMARY KEY,        -- 등록한 차례
  member_id     bigint       NOT NULL REFERENCES tb_member(member_id),
  cas_no        varchar(30)  NOT NULL,
  reg_dt        timestamp    NOT NULL,
  UNIQUE (member_id, cas_no)
);

CREATE TABLE tb_cart_item (
  cart_item_id  bigint       PRIMARY KEY,
  member_id     bigint       NOT NULL REFERENCES tb_member(member_id),
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  band_no       integer      NOT NULL,
  opt_doc_yn    char(1)      NOT NULL DEFAULT 'N',
  opt_exp_yn    char(1)      NOT NULL DEFAULT 'N',
  done_yn       char(1)      NOT NULL DEFAULT 'N', -- 날인본 접수 완료 표시 (FR-59)
  reg_dt        timestamp    NOT NULL,          -- 담은 일시 (FR-71)
  reg_cd        varchar(10)  NOT NULL DEFAULT 'NEW', -- 등록 구분: NEW 후발등록 / UP 변경등록(톤수 상향) / ADD 변경등록(용도 추가) (FR-83, 2026-12-23)
  from_band_no  integer,                         -- 톤수 상향: 기등록 톤수 구간
  use_cnt       integer      NOT NULL DEFAULT 1, -- 용도 수 1~99
  cu_yn         char(1)      NOT NULL DEFAULT 'N', -- 소비자 용도 있음 Y
  cu_cnt        integer,                         -- 소비자 용도 수. 두 칸으로 나누기 전(12-29)의 자료는 비어 있음 (FR-83)
  opt_f26_yn    char(1)      NOT NULL DEFAULT 'N', -- 별지 26호 서식 작성
  opt_stamp_yn  char(1)      NOT NULL DEFAULT 'Y', -- 정부수입인지 구매대행
  opt_risk_yn   char(1)      NOT NULL DEFAULT 'Y', -- 유해성 파트 동의 (신청서에서 빼면 N, FR-24)
  use_kind_cd   varchar(10),                     -- 톤수 상향의 용도: SAME 용도 변경없음 / ADD 용도 신규추가. 그 밖과 12-30 전의 자료는 비어 있음 (FR-83)
  opt_cu_yn     char(1)                          -- 전문가/소비자 용도 추가금액. 12-30 전의 자료는 비어 있음 (FR-84)
);

-- 견적서: 발급 당시 값(판매자·조건·담당자·환율·금액)을 snapshot_json 에 함께 저장 (NFR-09)
CREATE TABLE tb_quote (
  quote_id      bigint       PRIMARY KEY,
  quote_no      varchar(30)  NOT NULL UNIQUE,    -- Q-YYYYMMDD-NNN
  member_id     bigint       NOT NULL REFERENCES tb_member(member_id),
  kind_cd       varchar(20)  NOT NULL,           -- SINGLE(물질별) / COMBINED(통합)
  total_krw     varchar(200) NOT NULL,           -- 금액(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  alpha_yn      char(1)      NOT NULL,
  snapshot_json text         NOT NULL,           -- 발급 당시 값 -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  issue_dt      timestamp    NOT NULL
);
CREATE TABLE tb_quote_item (
  quote_id      bigint       NOT NULL REFERENCES tb_quote(quote_id),
  seq           integer      NOT NULL,
  product_id    bigint       NOT NULL,
  band_no       integer      NOT NULL,
  opt_doc_yn    char(1)      NOT NULL,
  opt_exp_yn    char(1)      NOT NULL,
  amount_krw    varchar(200) NOT NULL,           -- 금액(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  lines_json    text         NOT NULL,           -- 항목별 금액(원래 통화·원화) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  reg_cd        varchar(10)  NOT NULL DEFAULT 'NEW', -- 등록 구분: NEW 후발등록 / UP 변경등록(톤수 상향) / ADD 변경등록(용도 추가) (FR-83, 2026-12-23)
  from_band_no  integer,                         -- 톤수 상향: 기등록 톤수 구간
  use_cnt       integer      NOT NULL DEFAULT 1, -- 용도 수 1~99
  cu_yn         char(1)      NOT NULL DEFAULT 'N', -- 소비자 용도 있음 Y
  cu_cnt        integer,                         -- 소비자 용도 수. 두 칸으로 나누기 전(12-29)의 자료는 비어 있음 (FR-83)
  opt_f26_yn    char(1)      NOT NULL DEFAULT 'N', -- 별지 26호 서식 작성
  opt_stamp_yn  char(1)      NOT NULL DEFAULT 'Y', -- 정부수입인지 구매대행
  opt_risk_yn   char(1)      NOT NULL DEFAULT 'Y', -- 유해성 파트 동의 (신청서에서 빼면 N, FR-24)
  use_kind_cd   varchar(10),                     -- 톤수 상향의 용도: SAME 용도 변경없음 / ADD 용도 신규추가. 그 밖과 12-30 전의 자료는 비어 있음 (FR-83)
  opt_cu_yn     char(1),                         -- 전문가/소비자 용도 추가금액. 12-30 전의 자료는 비어 있음 (FR-84)
  PRIMARY KEY (quote_id, seq)
);

-- 참조권 구매신청서 (물질 1개 = 1건)
CREATE TABLE tb_application (
  app_id        bigint       PRIMARY KEY,
  member_id     bigint       NOT NULL REFERENCES tb_member(member_id),
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  cart_item_id  bigint,
  quote_no      varchar(30),                     -- 금액 기준 견적번호: 유효기간 안의 최근 견적 (FR-24)
  form_cd       varchar(10)  NOT NULL,
  form_version_no integer    NOT NULL,
  band_no       integer      NOT NULL,
  opt_json      text         NOT NULL,           -- 구매 동의 항목 {doc, exp, cu, f26, risk, stamp}. stamp(정부수입인지)는 v0.80부터, cu(추가금액)는 12-30부터
  cu_cd         char(1)      NOT NULL,           -- 소비자용도 O / X (FR-70)
  cu_cnt        integer,                         -- 소비자 용도 수. 두 칸으로 나누기 전(12-29)의 자료는 비어 있음 (FR-83)
  buyer_json    text         NOT NULL,           -- 신청 시점 구매자 정보 (FR-47)
  amount_krw    varchar(200),                    -- 금액(숫자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  status_cd     varchar(20)  NOT NULL,           -- UPLOAD_WAIT / RECEIVED / CANCELED
  owner_admin_id bigint,                         -- 실무 담당자 (FR-36)
  reg_dt        timestamp    NOT NULL,
  upd_dt        timestamp,
  cancel_dt     timestamp,
  reg_cd        varchar(10)  NOT NULL DEFAULT 'NEW', -- 등록 구분 NEW / UP / ADD (FR-83, 2026-12-23)
  from_band_no  integer,                         -- 톤수 상향: 기등록 톤수 구간
  use_cnt       integer      NOT NULL DEFAULT 1, -- 용도 수
  buyer_type_cd varchar(10)  NOT NULL DEFAULT 'NONPARTY', -- 구매자 구분(변경등록): NONPARTY 당사자가 아닌 공동제출의무자 / PARTY 규약·협약당사자 (FR-87)
  use_kind_cd   varchar(10)                      -- 톤수 상향의 용도: SAME 용도 변경없음 / ADD 용도 신규추가. 그 밖과 12-30 전의 자료는 비어 있음 (FR-83)
);
-- 다운로드할 때마다 새 문서번호 (FR-25). 발급 당시 신청서 내용 저장
CREATE TABLE tb_application_doc (
  doc_no        varchar(40)  PRIMARY KEY,        -- A-YYYYMMDD-NNNN-vN
  app_id        bigint       NOT NULL REFERENCES tb_application(app_id),
  version_no    integer      NOT NULL,
  snapshot_json text         NOT NULL,           -- 발급 당시 값 -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  issue_dt      timestamp    NOT NULL
);
CREATE TABLE tb_application_upload (
  upload_id     bigint       PRIMARY KEY,
  app_id        bigint       NOT NULL REFERENCES tb_application(app_id),
  doc_no        varchar(40),
  file_id       bigint       NOT NULL REFERENCES tb_file(file_id),
  cancel_yn     char(1)      NOT NULL DEFAULT 'N',
  reg_dt        timestamp    NOT NULL,
  cancel_dt     timestamp
);

CREATE TABLE tb_inquiry (
  inquiry_id    bigint       PRIMARY KEY,
  member_id     bigint       NOT NULL REFERENCES tb_member(member_id),
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  band_no       integer      NOT NULL,
  reg_dt        timestamp    NOT NULL,
  from_band_no  integer,                         -- 톤수 상향에서 문의: 기존 등록 톤수
  content       text,                            -- 문의 내용(1,000자) -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  mail_id       bigint                           -- 이때 보낸 문의 메일 (tb_mail_log, 회원 문의 목록에서 내용 보기, FR-81, 2026-12-21). 예전 문의는 비어 있을 수 있음
);

-- 알림 메일 (테스트 단계: 발송 대신 기록만, 수신메일 조회 화면에서 확인)
CREATE TABLE tb_mail_log (
  mail_id       bigint       PRIMARY KEY,
  mail_kind_cd  varchar(30)  NOT NULL,           -- INQUIRY / UPLOAD / CANCEL / OWNER_CHANGE / FX_FAIL(환율 수신 실패) / BACKUP_FAIL(백업 실패) / AUTH_CODE / TEMP_PWD(관리자가 회원에게 임시 비밀번호 발행) / ...
  req_type_cd   varchar(10),                     -- 요청자 구분: MEMBER / ADMIN / SYSTEM(인증코드·계정 안내) (FR-50, 2026-12-20)
  req_id        bigint,                          -- 요청자 member_id 또는 admin_id (SYSTEM이면 비움)
  to_addr       text         NOT NULL,           -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json)
  subject       varchar(300) NOT NULL,
  body          text,                            -- 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json) · 인증코드·임시 비밀번호는 ******로 가림
  reg_dt        timestamp    NOT NULL
);

-- 감사로그 (수정·삭제 불가)
CREATE TABLE tb_audit_log (
  log_id        bigint       PRIMARY KEY,
  actor_type_cd varchar(10)  NOT NULL,           -- ADMIN / MEMBER / GUEST / SYSTEM(서버가 스스로 한 일)
  actor_id      varchar(50),
  action_cd     varchar(30)  NOT NULL,           -- LOGIN / LOGIN_FAIL / MENU / CREATE / UPDATE / DELETE / DOWNLOAD / UPLOAD / MAIL
  target        varchar(300),
  ip_addr       varchar(50),
  result_cd     varchar(10)  NOT NULL,           -- OK / FAIL
  reg_dt        timestamp    NOT NULL,
  actor_company_nm varchar(200),                 -- 회사 정보를 고친 사람의 소속회사 (FR-55, 2026-12-24)
  actor_nm      varchar(400),                    -- 고친 사람 이름. 암호문 enc:v1 (AES-256-GCM, db/crypto-columns.json). 탈퇴하면 '탈퇴회원'
  detail        text                             -- 고치기 전후: 한 줄에 '항목: 전 → 후'
);

-- 실무 담당자가 물질을 맡은 기간 (FR-36, 2026-12-29). 계정을 지워도 이력은 남도록 이름을 함께 둔다
CREATE TABLE tb_product_owner_hist (
  hist_id       bigint       PRIMARY KEY,
  product_id    bigint       NOT NULL REFERENCES tb_product(product_id),
  admin_id      bigint       NOT NULL,
  admin_nm      varchar(50)  NOT NULL,           -- 맡을 때의 이름
  dept_nm       varchar(50),                     -- 맡을 때의 부서
  start_dt      timestamp    NOT NULL,
  end_dt        timestamp                        -- 지금 맡고 있으면 비움
);
CREATE INDEX ix_owner_hist_product ON tb_product_owner_hist(product_id);

-- 검색용 지문(블라인드 인덱스) 색인: 이메일로 찾기 (암호문은 매번 달라 직접 검색할 수 없음)
CREATE INDEX ix_member_email_bidx ON tb_member(email_bidx);
CREATE INDEX ix_admin_email_bidx ON tb_admin(email_bidx);
CREATE INDEX ix_auth_code_email_bidx ON tb_auth_code(target_email_bidx);
-- 날짜 조회 색인 (2026-12-22, dev-plan 8-2 #8): 대시보드 건수(db/queries/dashboard.sql)·목록 기간 조회가 자료가 많아져도 빠르도록
CREATE INDEX ix_upload_reg_dt   ON tb_application_upload(reg_dt);
CREATE INDEX ix_quote_issue_dt  ON tb_quote(issue_dt);
CREATE INDEX ix_inquiry_reg_dt  ON tb_inquiry(reg_dt);
CREATE INDEX ix_application_owner ON tb_application(owner_admin_id);
CREATE INDEX ix_audit_reg_dt    ON tb_audit_log(reg_dt);
CREATE INDEX ix_mail_reg_dt     ON tb_mail_log(reg_dt);
