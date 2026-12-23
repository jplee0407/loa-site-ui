// 자료 모양(형태) 정의 — 코드 형태 자동 검사(npm run check:types)와 API 약속서(OpenAPI)의 바탕 (2026-12-21, 이관 준비 8-2 #2)
// 실행되는 코드는 없다. DB 칸은 db/schema.sql 과 같은 이름. 다른 파일에서는 /** @param {import('./types').Product} p */ 처럼 쓴다.
// 운영 이관: Spring 이면 이 정의대로 Java 클래스(DTO)를, Node 면 TypeScript type 을 만든다.

/** @typedef {'KRW'|'EUR'|'USD'} Currency 통화 */
/** @typedef {0|1|2|3} Band 톤수 구간 (0: 1~10톤, 1: 10~100톤, 2: 100~1,000톤, 3: 1,000톤 이상) */

/** 상품 (tb_product)
 * @typedef {object} Product
 * @property {number} product_id
 * @property {string} cas_no CAS 번호 (표준 모양 7440-02-0)
 * @property {string} name_ko 물질명
 * @property {string} [name_en] 영문명
 * @property {string} [ke_no] KE 번호
 * @property {Band} max_band 판매 최대 톤수
 * @property {'Y'|'N'} sale_yn 판매 구분
 * @property {'Y'|'N'} kcia_yn 화산협(KCIA) 상품
 * @property {'ON_SALE'|'STOP'} status_cd
 * @property {number | null} [owner_admin_id] 실무 담당자
 * @property {number | null} [quote_admin_id] 견적 담당자
 * @property {string} [quote_note] 견적서 비고(후발등록)
 * @property {string} [quote_note_chg] 견적서 비고(변경등록)
 * @property {'Y'|'N'} [note_same_yn] 후발등록 비고를 변경등록에서도 사용
 * @property {'Y'|'N'} [carc_yn] 발암물질 (노출평가 발암 금액)
 * @property {'Y'|'N'} [simple_yn] 간소화 등록 물질
 * @property {'Y'|'N'} [keco_yn] 시험자료를 한국환경공단에서 직접 구매
 * @property {'Y'|'N'} del_yn
 */

/** 가격 항목 (tb_price_item)
 * @typedef {object} PriceItem
 * @property {string} item_cd OP·T0~T3·RISK·ADM·DOC·EXP·G0~G3·ETC·EXPC·ADD·ADDC·REEXP·REEXPC·CU·REDOC·F26
 * @property {1|2|3} item_grp 1 참조권 구매, 2 물질 등록 컨설팅, 3 전자수입인지
 * @property {string} item_nm
 * @property {Band | null} band_no 톤수 항목이면 구간
 * @property {'Y'|'N'} [form_yn] 신청서 [별지 2] 표에 나오는 항목
 * @property {'LEAD'|'ALL'} [edit_cd] 가격을 고칠 수 있는 관리자 (ALL 실무 담당자도)
 */

/** 상품 1건의 항목별 가격 { 항목 코드: { 통화, 금액 } } (tb_product_price 를 모은 것). 금액 null = 가격 없음(α 또는 판매 안 함)
 * @typedef {Record<string, {currency_cd: Currency, price_amt: number | null}>} PriceMap
 */

/** 환율 { 통화: 1단위의 원화 } (tb_fx_rate 최신 행)
 * @typedef {Partial<Record<'EUR'|'USD', number>>} FxMap
 */

/** 견적 선택 사항
 * @typedef {object} QuoteOpt
 * @property {boolean} [doc] 물질 등록 서류 대행(DOC)
 * @property {boolean} [exp] 노출 시나리오(EXP)
 * @property {boolean} [risk] 위해성 자료(10톤 이상 자동, false 면 뺌)
 */

/** 견적 금액 한 줄
 * @typedef {object} QuoteLine
 * @property {string} item_cd
 * @property {number} grp
 * @property {string} name
 * @property {number | null} amt 원래 통화 금액
 * @property {Currency} cur
 * @property {boolean} alpha 금액 없는 선택 항목(α, 합계 제외)
 * @property {number} krw 원화 금액(반올림)
 */

/** 견적 금액 계산 결과
 * @typedef {object} QuoteCalc
 * @property {QuoteLine[]} lines
 * @property {number} krw 원화 합계
 * @property {boolean} foreign 외화 항목이 있음(환율 줄 표시)
 * @property {boolean} alpha α 항목이 있음
 */

/** 서비스 중지 안내 (tb_service_notice)
 * @typedef {object} ServiceNotice
 * @property {'Y'|'N'} use_yn
 * @property {'REGULAR'|'URGENT'|'MOVE'|'ETC'} [kind_cd]
 * @property {string} [title]
 * @property {string} [body]
 * @property {string} [contact]
 * @property {string} start_dt 'YYYY-MM-DDTHH:mm'
 * @property {string} [end_dt] 비면 직접 끌 때까지
 * @property {number} [pre_days] 예고 일수
 */

export {};
