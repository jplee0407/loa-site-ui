# 보안 설계 — 암호화·비밀번호·세션·파일·HTTPS (NFR-07, NFR-12)

2026-12-19 결정. 테스트 앱(`app/`)에 구현했고, 운영 서버가 **Spring Boot**이든 **Node.js**이든 같은 저장 값을 그대로 읽고 쓰도록 **표준 형식**으로 정했다. 이 문서의 형식·예시 값과 같게 구현하면 테스트 데이터와 운영 데이터가 서로 호환된다.

## 1. 결정 요약

| 항목 | 결정 | 테스트 앱 구현 위치 |
|---|---|---|
| 비밀번호 | 단방향 **PBKDF2-HMAC-SHA256**, 60만 회 반복, 솔트 16바이트(보안 난수) | `app/src/api/secure/crypto.js` |
| 개인정보 | 칸 단위 **AES-256-GCM**: 회원 이름·이메일·휴대폰, 관리자 이메일·전화, 메일 기록(받는 주소·본문), 문의 내용(12-23), 인증코드의 이메일 | `db/crypto-columns.json`, `secure/fieldCrypto.js`, `store/db.js` |
| 가격(회사 기밀) | 같은 방식: 상품 가격·가격 변경 이력, 견적·신청 금액, 발급 문서 저장본(snapshot) | 같음 |
| 이메일 검색 | **검색용 지문(블라인드 인덱스)** HMAC-SHA256 → `*_bidx` 칸 | 같음 |
| 비밀번호 규칙 | 영문·숫자·특수문자 모두, 8~20자, 공백 없음, 아이디 포함 금지 (KISA 권고, 관리자도 같음) | `domain/password.js` `pwRules` |
| 로그인 잠금 | 회원·관리자 5번 틀리면 잠금. 없는 아이디·틀린 비밀번호·잠긴 계정의 안내 문구는 모두 같다(아이디가 있는지 드러나지 않게, 12-25). 회원은 임시 비밀번호를 받으면 풀림, 관리자는 본부장/팀장이 해제하거나 임시 비밀번호를 받으면 풀림(12-24) | `service/auth.js` |
| 횟수 제한(서버) | 아이디·비밀번호 찾기: 같은 이메일로 1분 1번·24시간 5번(계정이 없어도 똑같이 셈). 문의: 회원마다 1분 5건·24시간 30건. 사업자등록번호 확인: 같은 IP에서 1시간 30번. 넘으면 429 `TOO_MANY` | 서버 `SendLimit`, `InquiryService`, `RateLimitFilter` |
| 임시 비밀번호 | 24시간만 유효. 로그인하면 새 비밀번호를 정할 때까지 서버가 다른 요청을 모두 막는다(`PW_CHANGE`) | 서버 `auth/TempPasswordFilter`, `service/common.js` |
| 이메일 변경 | 회원·관리자 모두 현재 비밀번호를 확인한다. 임시 비밀번호가 그 이메일로 가기 때문이다 | `service/member.js`, 서버 `MyInfoService` |
| 회원 탈퇴 | 되돌릴 수 없으므로 현재 비밀번호를 확인한다 (FR-13, 12-25) | `service/member.js`, 서버 `MyInfoService` |
| 사업자등록증 열람 | 올린 회원과 관리자만. 올린 사람의 기록이 없으면 관리자만 (FR-10, 12-25) | `service/files.js`, 서버 `FileService` |
| 자동 로그아웃 | 회원·관리자 모두 **30분** 미사용 | `service/common.js` `IDLE_MS`, `App.vue` |
| 다른 기기 로그인 | 한 아이디는 한 곳에서만. 나중 로그인만 유지(회원·관리자) | 서버의 `LoginSessions`(NFR-12). 테스트 버전은 제한 없음 |
| 브라우저 이름표 | 로그인하면 `LOA_BROWSER` 쿠키(무작위 값, 180일, `HttpOnly; SameSite=Strict`, 운영은 `Secure`)를 붙인다(12-25). 로그아웃 없이 닫은 같은 브라우저를 '다른 기기'로 묻지 않는 데만 쓰고, 이 값으로 로그인되지는 않는다. 개인정보처리방침 확정 때 법무에 알릴 것 | 서버 `BrowserCookie` |
| 방문 쿠키 | `LOA_VISIT`(90일, `HttpOnly; SameSite=Strict`, 운영은 `Secure`): 처음 유입 경로, 첫 방문일, 마지막 방문일만(12-26, FR-89). 방문자가 고칠 수 있어 서버가 모양을 확인하고, 틀리면 새 방문자로 본다. IP는 횟수 제한에만 메모리에서 1분 쓰고 저장하지 않는다. 방문자가 아주 적은 날에는 견적 날짜와 맞춰 누구인지 짐작할 수 있다. 12-28에 모든 관리자가 보고 접속 일시도 3개월 남기기로 바꿨다(상무 결정, 법무 확인은 `docs/todo.md`) |
| 유입 세부 이력 | 화면이 `?` 뒤를 떼어 보내고 서버가 한 번 더 뗀다(`RefererUrl`). 아이디가 든 주소, http(s)·앱이 아닌 주소, 사이트 이름과 다른 주소는 버린다. 화면에서는 누를 수 없는 글자로만 보여 준다(거짓으로 넣은 위험한 주소를 누르지 않게) |
| 관리자·회원 로그인 분리 | 쿠키(세션)는 하나이고 그 안에 관리자 칸과 회원 칸을 따로 둔다(12-25). 화면이 `X-Loa-Area` 머리글(파일 링크는 `?area=`)로 어느 칸인지 알린다. 관리자 주소(`/api/admin`)는 늘 관리자 칸이다. 이미 로그인한 칸 중에서 고를 뿐이라 권한이 늘지 않는다 | 화면 `api/area.js`, 서버 `LoginArea`·`LoginSlot`·`LoginStateFilter` |
| 주소 검색 | 키는 서버에만(운영 `LOA_JUSO_KEY`), 로그인 전에도 쓰므로 같은 IP에서 1분에 정한 횟수까지. 특수문자와 SQL 단어는 정부 서버에 보내기 전에 뺀다. **모의 해킹 때 이 API는 대상에서 뺀다**(정부 서버가 우리 IP를 막을 수 있음) | 서버 `address` |
| 환율 받기 | 키는 서버에만(운영 `LOA_FX_API_KEY`). 은행 API는 키를 주소에 넣어 부르므로 요청 주소와 오류 원문을 서버 기록에 남기지 않는다. 버튼은 관리자만 | 서버 `fx/EximClient` |
| 난수 | 인증코드·임시 비밀번호·솔트는 보안 난수(`crypto.getRandomValues`). `Math.random` 금지 | `secure/crypto.js` |
| 메일 기록 | 인증코드·임시 비밀번호는 기록에서 `******`로 가림 (실제 메일에만 들어감) | `service/common.js` `mail()` |
| 파일 | 용도별 허용 종류, 10MB, 파일 앞부분(매직 넘버)으로 실제 종류 확인, 저장 이름은 서버가 정함, 보기는 권한 확인 | `service/files.js` |
| 요청 크기와 속도 | 두 웹서버(Apache)가 15MB까지, 회사에서만 여는 관리자 주소는 140MB까지 받고 너무 느린 전송은 끊는다. 주소별 한도는 앱이 다시 본다(2027-01-01) | 서버 `ops/container`, `auth/BodyLimitFilter` |
| 시험 설정 차단 | 운영 주소를 시험 설정으로 켜거나 공개된 시험 키로 운영을 켜면 앱이 멈춘다(2027-01-01) | 서버 `common/StartupGuard` |
| 운영 통신 | **HTTPS** (HTTP→HTTPS 이동, HSTS, 보안 쿠키, TLS 1.2 이상) | 운영 설정 (9장) |

## 2. 테스트 단계의 한계 (꼭 알아 둘 것)

- 테스트 앱은 서버가 없고 데이터 저장소(`loa-site-data`)는 **공개**다(사용자 결정). 암호화 키도 앱 코드(`app/src/api/secure/testKeys.js`)에 들어 있어 **누구나 풀 수 있다.**
- 그래서 테스트 단계의 암호화는 **운영과 같은 구조·형식을 미리 만들어 시험**하는 것이다. 실제 보호는 운영에서 키를 서버 설정에만 둘 때 이루어진다.
- 테스트 키는 운영에서 **절대 쓰지 않는다.** 운영 키는 새로 만든다(8장).
- 테스트에도 실제 고객 정보를 넣지 않는다 (AGENTS.md 4장).

## 3. 저장 형식 (구현 언어와 무관한 규격)

### 3-1. 칸 암호화 `enc:v1:...`

```
enc:<키버전>:<base64( IV 12바이트 ‖ 암호문 ‖ GCM 인증 태그 16바이트 )>
```

- 알고리즘 AES-256-GCM, 태그 128비트, 추가 인증 데이터(AAD) 없음, IV는 값마다 새 보안 난수 12바이트.
- 평문은 UTF-8. 숫자 칸(`n`)은 10진수 문자열(예: `7500000`, `1500.5`)로 암호화하고 읽을 때 숫자로 바꾼다. JSON 칸(`j`)은 JSON 문자열 그대로.
- `null`·빈 문자열은 암호화하지 않고 그대로 둔다.
- `enc:`로 시작하지 않는 값은 **예전 평문**으로 보고 그대로 읽는다(점진 전환). 다음에 저장할 때 암호화된다.
- base64는 표준(RFC 4648, `+/`, `=` 채움). Java `Base64.getEncoder()`, Node `Buffer.toString('base64')`와 같다.
- Java `Cipher("AES/GCM/NoPadding").doFinal()` 결과는 `암호문‖태그`라 앞에 IV만 붙이면 된다. Node는 `cipher.getAuthTag()`를 뒤에 붙인다.

### 3-2. 검색용 지문 (블라인드 인덱스)

```
소문자 16진수 64자 = HMAC-SHA256( 지문 키, 정규화한 값 )
```

- 정규화: 이메일 = 앞뒤 공백 제거 + 소문자. 그 밖 = 앞뒤 공백 제거.
- 지문 키는 암호화 키와 **다른** 키를 쓴다.
- 쓰는 곳: 아이디 찾기·비밀번호 찾기·인증코드 조회 → `WHERE email_bidx = ?`.

### 3-3. 비밀번호

```
pbkdf2_sha256$<반복 횟수>$<base64 솔트 16바이트>$<base64 해시 32바이트>
```

- PBKDF2-HMAC-SHA256, 해시 길이 32바이트(256비트), 기준 반복 횟수 600000(OWASP 2023 권고).
- 비교는 **시간 차이가 나지 않는 방식**(Java `MessageDigest.isEqual`, Node `crypto.timingSafeEqual`).
- 반복 횟수가 기준보다 적거나 예전 형식(`sha256$솔트$해시`, 12-19 이전 테스트 데이터)이면, 로그인에 성공했을 때 새 형식으로 다시 만들어 저장한다(`needsRehash`).
- Spring Security 기본 `Pbkdf2PasswordEncoder`는 저장 형식이 다르므로 쓰지 말고, 아래 6-3의 `PasswordEncoder` 구현을 등록한다.

### 3-4. 파일 암호화 (서버, 12-24)

날인본, 사업자등록증, 신청서 양식의 원본 docx, 상품 일괄 등록에 쓴 엑셀(12-26)은 파일 내용도 AES-256-GCM으로 암호화해 둔다. 형식은 글자 `enc:<키버전>:` 뒤에 `IV 12바이트 ‖ 암호문 ‖ 태그 16바이트`를 base64로 바꾸지 않고 붙인 것이다. `tb_file.enc_yn`이 `Y`면 받을 때 푼다. 공지 첨부, 로고·직인은 암호화하지 않는다. 키를 잃으면 파일을 열 수 없으므로 예전 키 버전도 지우지 않는다.

## 4. 암호화하는 칸 (`db/crypto-columns.json`)

테스트 앱과 데이터 변환 도구는 이 JSON 파일을 따른다.

**서버는 휴대폰 번호, 이메일 주소, 가격만 암호화한다(12-24 결정).** 아래 표에서 `tb_member.member_nm`, `tb_admin.tel_no`, `tb_audit_log.actor_nm`, `tb_inquiry.content`는 서버에서 평문이다. 테스트 사이트의 자료는 공개된 키로 암호화한 시험 값이라 바꾸지 않았다. 서버로 자료를 옮길 때 이 네 칸은 풀어서 넣는다(서버의 `V5__Plain_names`가 같은 일을 한다).

| 테이블 | 암호화 칸 | 검색용 지문 칸 |
|---|---|---|
| tb_member | member_nm, email, phone_no | email_bidx |
| tb_admin | email, tel_no | email_bidx |
| tb_auth_code | target_email | target_email_bidx |
| tb_audit_log | actor_nm (12-24) | |
| tb_mail_log | to_addr, body | |
| tb_inquiry | content (12-23) | |
| tb_product_price | price_amt (숫자) | |
| tb_product_price_hist | before_amt, after_amt (숫자) | |
| tb_quote | total_krw (숫자), snapshot_json | |
| tb_quote_item | amount_krw (숫자), lines_json | |
| tb_application | amount_krw (숫자) | |
| tb_application_doc | snapshot_json | |
| tb_manual_quote | total_krw (숫자), snapshot_json(고객 회사의 담당자·연락처·이메일 포함) | |
| tb_manual_quote_item | amount_krw (숫자) | |
| tb_manual_application | snapshot_json | |
| tb_manual_customer | info_json(대표이사, 사업자등록번호, 주소, 담당자, 연락처, 이메일) | |

- `admin` 계정의 이메일 한 개는 서버의 파일(`/srv/loahub/alert/mail-to`)에도 평문으로 적는다(2027-01-01, NFR-16). 앱이 꺼졌을 때 알림을 보내기 위해서이며, 폴더와 파일은 앱 계정과 서버 관리자만 읽는다.
- 회사 정보(회사명·주소·사업자번호·대표자)는 공개 사업자 정보라 평문이다(사용자 결정). 관리자 회원 검색이 회사명으로 된다.
- 가입 확인(`checkBizNo`)은 로그인 전에도 부르므로 마지막으로 고친 사람 이름을 서버에서 가려서 보낸다. 운영 서버는 이 조회의 횟수를 제한한다(번호를 바꿔 가며 회사 정보를 모으지 못하게).
- DDL(`db/schema.sql`)에서 암호화 칸은 `varchar(200~400)` 또는 `text`다. 금액을 DB에서 합계·정렬하지 말고 서비스에서 복호화한 뒤 계산한다(정산 엑셀 등).

## 5. 검증용 예시 값 (구현이 맞는지 확인)

아래는 **검증 전용** 키다(운영 키 아님). 새로 구현한 코드가 같은 결과를 내면 형식이 맞다. 단위 테스트 `app/src/api/secure/crypto.test.js`가 같은 값을 확인한다.

| 항목 | 입력 | 결과 |
|---|---|---|
| 암호화 키 v1 | 바이트 `0x01` × 32 | base64 `AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=` |
| 지문 키 | 바이트 `0x02` × 32 | base64 `AgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgI=` |
| 칸 암호화 | 평문 `hong@example.com`, IV `0x00` × 12 | `enc:v1:AAAAAAAAAAAAAAAA11r2uzVee97+Cf4gX0euLA5jXfsXsX1vFRHR+6zzrhM=` |
| 검색용 지문 | `  Hong@Example.com ` (정규화 → `hong@example.com`) | `427a735783ca315766be02a522d99c22bab120459e013299f7b8cd069f51f6e9` |
| 비밀번호 | `test1234!`, 솔트 `0x03` × 16, 600000회 | 해시 base64 `zBsSLZuPHakp9m5BNOOLhv0DDFlI1bQzmyiKILX0EzY=` → `pbkdf2_sha256$600000$AwMDAwMDAwMDAwMDAwMDAw==$zBsSLZuPHakp9m5BNOOLhv0DDFlI1bQzmyiKILX0EzY=` |

(실제 운영에서는 IV를 절대 고정하지 않는다. 고정 IV는 예시 값을 맞추기 위한 것뿐이다.)

## 6. Spring Boot 구현 예

백엔드는 Spring Boot + MyBatis로 정했다(12-24). 아래 코드는 형식을 보여 주는 예시이며 Spring Boot 2.7 기준으로 적었다. Spring Boot 3(Java 17)에서는 `javax.*` 패키지를 `jakarta.*`로 바꾼다.

### 6-1. 암호화·지문

```java
@Component
public class FieldCrypto {
  private final Map<String, SecretKeySpec> encKeys = new HashMap<>(); // v1, v2 ...
  private final String cur; private final SecretKeySpec bidxKey;
  private final SecureRandom rnd = new SecureRandom();
  public FieldCrypto(@Value("${loa.crypto.enc-keys}") String encKeys,   // "v1:<base64>,v2:<base64>"
                     @Value("${loa.crypto.enc-cur}") String cur,
                     @Value("${loa.crypto.bidx-key}") String bidx) {
    for (String kv : encKeys.split(",")) { String[] p = kv.trim().split(":", 2); this.encKeys.put(p[0], new SecretKeySpec(Base64.getDecoder().decode(p[1]), "AES")); }
    this.cur = cur; this.bidxKey = new SecretKeySpec(Base64.getDecoder().decode(bidx), "HmacSHA256");
  }
  public String encrypt(String plain) {
    if (plain == null || plain.isEmpty()) return plain;
    try {
      byte[] iv = new byte[12]; rnd.nextBytes(iv);
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(Cipher.ENCRYPT_MODE, encKeys.get(cur), new GCMParameterSpec(128, iv));
      byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));          // 암호문 ‖ 태그
      byte[] out = ByteBuffer.allocate(12 + ct.length).put(iv).put(ct).array();
      return "enc:" + cur + ":" + Base64.getEncoder().encodeToString(out);
    } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
  }
  public String decrypt(String v) {
    if (v == null || !v.startsWith("enc:")) return v;                       // 예전 평문은 그대로
    try {
      String[] p = v.split(":", 3); byte[] a = Base64.getDecoder().decode(p[2]);
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(Cipher.DECRYPT_MODE, encKeys.get(p[1]), new GCMParameterSpec(128, a, 0, 12));
      return new String(c.doFinal(a, 12, a.length - 12), StandardCharsets.UTF_8);
    } catch (GeneralSecurityException e) { throw new IllegalStateException("복호화 실패", e); }
  }
  public String blindIndex(String kind, String v) {
    String s = v == null ? "" : v.trim(); if ("email".equals(kind)) s = s.toLowerCase(Locale.ROOT);
    try { Mac m = Mac.getInstance("HmacSHA256"); m.init(bidxKey); return Hex.encodeHexString(m.doFinal(s.getBytes(StandardCharsets.UTF_8))); } // commons-codec 또는 직접 변환
    catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
  }
}
```

### 6-2. 엔터티 칸에 자동 적용 (JPA)

```java
@Converter public class EncStringConverter implements AttributeConverter<String, String> {
  @Autowired FieldCrypto fc;   // Spring Boot 2.7 + Hibernate 5.6: 변환기에 빈 주입 가능
  public String convertToDatabaseColumn(String v) { return fc.encrypt(v); }
  public String convertToEntityAttribute(String v) { return fc.decrypt(v); }
}
@Converter public class EncNumberConverter implements AttributeConverter<BigDecimal, String> {
  @Autowired FieldCrypto fc;
  public String convertToDatabaseColumn(BigDecimal v) { return v == null ? null : fc.encrypt(v.stripTrailingZeros().toPlainString()); }
  public BigDecimal convertToEntityAttribute(String v) { String s = fc.decrypt(v); return s == null || s.isEmpty() ? null : new BigDecimal(s); }
}
// 엔터티:
@Convert(converter = EncStringConverter.class) @Column(name = "email") private String email;
@Column(name = "email_bidx") private String emailBidx;
@PrePersist @PreUpdate void bidx() { emailBidx = email == null ? null : SpringCtx.bean(FieldCrypto.class).blindIndex("email", email); }
```

MyBatis를 쓰면 같은 일을 `TypeHandler`로 한다. 숫자 칸을 10진 문자열로 만들 때 테스트 앱과 같게 지수 표기 없이(`toPlainString`) 만든다.

### 6-3. 비밀번호 (Spring Security `PasswordEncoder`)

```java
public class LoaPbkdf2Encoder implements PasswordEncoder {
  static final int ITER = 600000; final SecureRandom rnd = new SecureRandom();
  public String encode(CharSequence raw) { byte[] salt = new byte[16]; rnd.nextBytes(salt); return fmt(raw, salt, ITER); }
  public boolean matches(CharSequence raw, String stored) {
    String[] p = stored.split("\\$");
    if (p.length == 4 && "pbkdf2_sha256".equals(p[0])) return MessageDigest.isEqual(fmt(raw, Base64.getDecoder().decode(p[2]), Integer.parseInt(p[1])).getBytes(), stored.getBytes());
    if (p.length == 3 && "sha256".equals(p[0])) return MessageDigest.isEqual(sha256Hex(p[1] + raw).getBytes(), p[2].getBytes()); // 예전 테스트 형식
    return false;
  }
  public boolean upgradeEncoding(String stored) { return !stored.startsWith("pbkdf2_sha256$" + ITER + "$"); } // 로그인 성공 때 다시 저장
  static String fmt(CharSequence raw, byte[] salt, int iter) {
    try { byte[] h = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(new PBEKeySpec(raw.toString().toCharArray(), salt, iter, 256)).getEncoded();
      Base64.Encoder b = Base64.getEncoder(); return "pbkdf2_sha256$" + iter + "$" + b.encodeToString(salt) + "$" + b.encodeToString(h);
    } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
  }
}
```

### 6-4. 설정 (`application.yml`)

```yaml
loa:
  crypto:
    enc-keys: ${LOA_ENC_KEYS}      # v1:<base64 32바이트>[,v2:...]  — 환경변수(또는 키 관리 서비스)에서만
    enc-cur: ${LOA_ENC_CUR:v1}
    bidx-key: ${LOA_BIDX_KEY}
server:
  servlet:
    session:
      timeout: 30m                 # 자동 로그아웃 30분
      cookie: { secure: true, http-only: true, same-site: strict }
  forward-headers-strategy: native # Apache(HTTPS) 뒤의 Tomcat 이 원래 https 를 알게 함
spring:
  servlet:
    multipart: { max-file-size: 10MB, max-request-size: 12MB }
```

## 7. Node.js 구현 예 (Express)

```js
const crypto = require('node:crypto');
const KEYS = Object.fromEntries(process.env.LOA_ENC_KEYS.split(',').map(kv => { const [v, k] = kv.split(/:(.*)/s); return [v.trim(), Buffer.from(k, 'base64')]; }));
const CUR = process.env.LOA_ENC_CUR || 'v1', BIDX = Buffer.from(process.env.LOA_BIDX_KEY, 'base64');
function encrypt(plain) { if (plain == null || plain === '') return plain; const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEYS[CUR], iv);
  return `enc:${CUR}:` + Buffer.concat([iv, c.update(String(plain), 'utf8'), c.final(), c.getAuthTag()]).toString('base64'); }
function decrypt(v) { if (typeof v !== 'string' || !v.startsWith('enc:')) return v; const [, ver, b] = v.split(':'); const a = Buffer.from(b, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', KEYS[ver], a.subarray(0, 12)); d.setAuthTag(a.subarray(a.length - 16));
  return Buffer.concat([d.update(a.subarray(12, a.length - 16)), d.final()]).toString('utf8'); }
const blindIndex = (kind, v) => crypto.createHmac('sha256', BIDX).update(kind === 'email' ? String(v ?? '').trim().toLowerCase() : String(v ?? '').trim()).digest('hex');
function hashPassword(pwd, iter = 600000) { const salt = crypto.randomBytes(16); return `pbkdf2_sha256$${iter}$${salt.toString('base64')}$${crypto.pbkdf2Sync(pwd, salt, iter, 32, 'sha256').toString('base64')}`; }
function verifyPassword(pwd, stored) { const [alg, it, s, h] = String(stored).split('$'); if (alg !== 'pbkdf2_sha256') return false;
  const d = crypto.pbkdf2Sync(pwd, Buffer.from(s, 'base64'), +it, 32, 'sha256'), e = Buffer.from(h, 'base64'); return d.length === e.length && crypto.timingSafeEqual(d, e); }
// 세션·HTTPS
app.set('trust proxy', 1); app.use(require('helmet')());   // HSTS·nosniff·frame 차단 등 보안 헤더
app.use(require('express-session')({ secret: process.env.SESSION_SECRET, rolling: true, resave: false, saveUninitialized: false,
  cookie: { maxAge: 30 * 60 * 1000, secure: true, httpOnly: true, sameSite: 'strict' } }));
```

테스트 앱의 `app/src/api/secure/crypto.js`는 Web Crypto를 써서 Node.js 18 이상에서도 그대로 돌아간다. Node 서버는 이 파일을 가져다 써도 된다.

## 8. 운영 키 관리

1. 운영 키는 새로 만든다: `openssl rand -base64 32` (암호화 키·지문 키 각각). **테스트 키를 쓰지 않는다.**
2. 서버 환경변수 `LOA_ENC_KEYS`, `LOA_ENC_CUR`, `LOA_BIDX_KEY`(또는 키 관리 서비스)에만 둔다. 저장소·DB·로그·백업 파일에 넣지 않는다.
3. 키는 DB 백업과 **다른 곳에** 따로 보관한다(키를 잃으면 데이터를 영영 못 읽는다).
4. 키 교체: v2 키를 `LOA_ENC_KEYS`에 추가하고 `LOA_ENC_CUR=v2`로 바꾼다. 예전 값(v1)은 계속 읽히고, 저장할 때 v2로 바뀐다. 일괄로 바꾸려면 모든 행을 읽어 다시 저장하는 작업을 돌린 뒤 v1을 지운다.
5. 지문 키를 바꾸면 `*_bidx`를 모두 다시 계산해야 한다(평문을 복호화해 다시 계산).

## 9. HTTPS (운영)

| 항목 | 설정 |
|---|---|
| 인증서·TLS | Apache에서 TLS 종료, TLS 1.2 이상만(`SSLProtocol -all +TLSv1.2 +TLSv1.3`), 약한 암호 제외 |
| HTTP → HTTPS | 80 포트는 443으로 301 이동 |
| HSTS | `Strict-Transport-Security: max-age=31536000; includeSubDomains` (도메인 확정·HTTPS 안정화 뒤 적용) |
| 쿠키 | 세션 쿠키 `Secure; HttpOnly; SameSite=Strict` |
| Tomcat | Apache 뒤에서 원래 프로토콜을 알도록 `RemoteIpValve` 또는 `server.forward-headers-strategy` |
| 화면의 CSP | 빌드할 때 `index.html`에 넣음(`app/vite.config.js`, 12-26). `frame-ancestors`는 Apache 머리글로만 된다 |
| 접속자 IP | Apache가 손님이 보낸 `X-Forwarded-For`를 지우고 새로 적고, 서버는 `LOA_FORWARD_HEADERS=native`로 켠다. 빠지면 모두 한 IP로 보여 횟수 제한에 함께 걸린다 |
| 보안 헤더 | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`(또는 CSP `frame-ancestors 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy`(스크립트는 자기 도메인만) |
| 외부 리소스 | 없음. 글꼴도 앱과 함께 배포한다(12-26) |

## 10. 시큐어 코딩 점검 (행정안전부·KISA 소프트웨어 보안약점 진단 가이드, 구현 단계 49개)

2026-12-26에 서버(`loa-site-api`)와 화면을 항목별로 대조했다. 함께 한 일: 정적분석(SpotBugs + FindSecBugs, Semgrep), 동적분석(OWASP ZAP, 비회원·회원·관리자로 각각), 모의해킹(시험용 서버), 코드 검토 3건, 부품 검사(OSV, npm audit), Git 이력의 비밀 값 검사. **AI가 한 자체 점검이며, 공인 기관의 진단이나 인증은 아니다.** 고칠 것이 남은 항목은 비공개 저장소에만 적는다.

표시: 지킴 = 코드에서 확인, 해당 없음 = 그 기능을 쓰지 않음, 운영 때 = 운영 서버 설정으로 끝남

| 분류 | 보안약점 | 상태 | 내용 |
|---|---|---|---|
| 입력값 | SQL 삽입 | 지킴 | MyBatis `#{}`만 사용, `${}` 0건. 정렬·필터 칸은 허용 목록 |
| 입력값 | 코드 삽입 | 해당 없음 | 입력값을 코드로 실행하지 않음 |
| 입력값 | 경로 조작 및 자원 삽입 | 지킴 | 저장 이름은 서버가 정한 무작위 값 |
| 입력값 | 크로스사이트 스크립트 | 지킴 | Vue 자동 변환, `v-html`은 `esc`·`escHtml`을 거친 값만, 보안 정책(CSP) |
| 입력값 | 운영체제 명령어 삽입 | 해당 없음 | 명령을 실행하지 않음 |
| 입력값 | 위험한 형식 파일 업로드 | 지킴 | 허용 종류, 10MB, 실제 내용 확인, 늘 내려받기로만 응답 |
| 입력값 | 신뢰되지 않는 주소로 자동 이동 | 지킴 | 로그인 뒤 이동은 이 사이트 안의 주소만(`safeNext`) |
| 입력값 | XML 외부 개체 참조, XML 삽입, LDAP 삽입 (3개) | 해당 없음 | 서버에서 XML·LDAP를 쓰지 않음 |
| 입력값 | 크로스사이트 요청 위조 | 지킴 | `SameSite=Strict` 쿠키, JSON 요청만, 바꾸는 일은 GET으로 하지 않음 |
| 입력값 | 서버사이드 요청 위조 | 지킴 | 서버가 부르는 주소는 설정에 고정 |
| 입력값 | HTTP 응답분할 | 지킴 | 머리글에 입력값을 그대로 넣지 않음 |
| 입력값 | 정수형 오버플로우 | 지킴 | 톤수·용도 수는 범위 확인, 금액은 `long`·`BigDecimal` |
| 입력값 | 보안 결정에 쓰이는 부적절한 입력값 | 지킴 | 권한과 금액은 서버가 다시 계산. 필터는 풀어 쓴 주소로 비교(`RequestPath`) |
| 입력값 | 메모리 버퍼 오버플로우, 포맷 스트링 (2개) | 해당 없음 | Java·JavaScript |
| 보안기능 | 적절한 인증 없는 중요 기능 허용 | 지킴 | 적지 않은 주소는 모두 거절, 비밀번호·이메일 변경과 탈퇴는 현재 비밀번호 확인 |
| 보안기능 | 부적절한 인가 | 지킴 | 서비스가 권한과 주인을 다시 확인. 남의 자료는 "없음"으로 답함 |
| 보안기능 | 중요한 자원의 잘못된 권한 설정 | 운영 때 | 운영 서버의 폴더·파일 권한 |
| 보안기능 | 취약한 암호화 알고리즘, 충분하지 않은 키 길이 (2개) | 지킴 | AES-256-GCM, HMAC-SHA256 |
| 보안기능 | 암호화되지 않은 중요정보 | 운영 때 | 저장은 암호화함(4장). 전송은 운영 HTTPS(9장) |
| 보안기능 | 하드코드된 중요정보 | 지킴 | 서버는 환경변수만. 화면의 테스트 키는 운영용 빌드(`npm run build:prod`)에서 빠지고, 남아 있으면 빌드가 실패함(12-26) |
| 보안기능 | 적절하지 않은 난수 값 | 지킴 | 보안 난수만. `Math.random`은 저장 재시도 간격 한 곳(보안과 무관) |
| 보안기능 | 취약한 비밀번호 허용 | 지킴 | FR-54 규칙을 서버가 확인 |
| 보안기능 | 부적절한 전자서명 확인, 무결성 검사 없는 코드 다운로드 (2개) | 지킴 | 실행 중에 코드를 내려받지 않음. 부품은 잠금 파일로, 배포 작업은 커밋 번호로 고정 |
| 보안기능 | 부적절한 인증서 유효성 검증 | 지킴 | 검증을 끄는 코드 없음, 메일 서버 이름 확인 |
| 보안기능 | 하드디스크에 저장되는 쿠키 | 지킴 | 로그인 쿠키는 브라우저를 닫으면 사라짐. 남는 것은 무작위 이름표뿐 |
| 보안기능 | 주석문의 시스템 주요정보 | 지킴 | 코드와 Git 이력에서 비밀 값 0건 |
| 보안기능 | 솔트 없는 일방향 해시 | 지킴 | PBKDF2 60만 회, 무작위 솔트 |
| 보안기능 | 반복된 인증시도 제한 | 지킴 | 로그인 5회 잠금, 인증코드 5회, 현재 비밀번호 5회 로그아웃, IP별 횟수 |
| 시간·상태 | 검사 시점과 사용 시점 | 지킴 | 저장 전에 줄을 잠그고 다시 확인 |
| 시간·상태 | 끝나지 않는 반복·재귀 | 지킴 | 반복 횟수가 정해져 있음, 요청 크기 제한 |
| 오류 처리 | 오류 메시지 정보 노출 | 지킴 | 사용자에게는 번호 없는 일반 문구, 기록에는 오류 종류만. 주소를 깨뜨린 요청도 서버의 `QuietErrorValve`·`PlainErrorController`가 같은 문구로 답함(12-26). 앞단 웹서버의 오류 화면은 운영 때 |
| 오류 처리 | 오류 대응 부재, 부적절한 예외 처리 (2개) | 지킴 | 공통 처리기 한 곳(`ApiExceptionHandler`) |
| 코드 오류 | 널 역참조, 자원 해제, 해제된 자원, 초기화되지 않은 변수 (4개) | 지킴 | SpotBugs에서 해당 결과 없음 |
| 코드 오류 | 신뢰할 수 없는 데이터의 역직렬화 | 지킴 | Java 역직렬화를 쓰지 않음(JSON만) |
| 캡슐화 | 잘못된 세션에 의한 정보 노출 | 지킴 | 로그인 정보는 세션에만, 서비스는 요청별 값을 필드에 두지 않음 |
| 캡슐화 | 제거되지 않은 디버그 코드 | 운영 때 | 인증코드 표시와 API 설명서는 노트북 설정에서만. 운영에서 다시 확인 |
| 캡슐화 | Private 배열 반환·할당 (2개) | 지킴 | 화면과 주고받는 자료 묶음에서만 나오며 비밀 값이 없음 |
| API 오용 | DNS lookup에 의존한 보안 결정 | 해당 없음 | 이름 조회로 판단하지 않음 |
| API 오용 | 취약한 API 사용 | 지킴 | 부품 검사 0건(서버 OSV, 화면·PDF `npm audit`) |

목록 밖에서 함께 지키는 것: 엑셀 수식 삽입 방지(`= + - @`로 시작하는 칸), 계정이 있는지 드러나지 않는 안내 문구, NUL 글자 거절(`NullCharacterGuard`).

### 10-1. 분석·설계 단계 보안 항목 20개 (2026-12-26)

같은 가이드의 **설계 단계** 기준과 지금 설계를 비교했다. 위 표(49개)는 코드의 약점을, 이 표는 설계에서 정했어야 할 것을 본다. 항목 이름과 번호는 원문(한국인터넷진흥원 「소프트웨어 개발보안 가이드」 2021.12.29, 부록 제1절의 SR1-1~SR4-1)과 맞췄고 세부 요구사항과도 대조했다(12-27). AI가 한 자체 점검이다. "지킴"은 기본 설계가 있다는 뜻이며, 더 보완할 점은 비공개 저장소에만 적는다.

| 번호 | 설계 항목 | 상태 | 우리 설계 |
|---|---|---|---|
| 1-1 | DBMS 조회 및 결과 검증 | 지킴 | SQL은 매퍼 파일에만 두고 값은 `#{}`로만 넣음. 정렬·필터 칸은 허용 목록(`PageQuery`). 한 번에 보내는 줄 수 제한 |
| 1-2 | XML 조회 및 결과 검증 | 해당 없음 | 서버가 XML을 읽지 않음(엑셀은 화면에서 읽고 서버는 값을 다시 검사) |
| 1-3 | 디렉토리 서비스(LDAP 등) 조회 및 결과 검증 | 해당 없음 | 쓰지 않음 |
| 1-4 | 시스템 자원 접근 및 명령어 수행 입력값 검증 | 지킴 | 운영체제 명령을 실행하지 않음. 파일은 번호로만 찾고 저장 이름은 서버가 정함 |
| 1-5 | 웹 서비스 요청 및 결과 검증 | 지킴 | 화면 출력은 Vue 자동 변환, `v-html`은 `escHtml`을 거친 값만, 보안 정책(CSP) |
| 1-6 | 웹 기반 중요 기능 수행 요청 유효성 검증 | 지킴 | `SameSite=Strict` 쿠키, JSON 요청만, 바꾸는 일은 GET으로 하지 않음. 비밀번호·이메일 변경과 탈퇴는 현재 비밀번호 확인 |
| 1-7 | HTTP 프로토콜 유효성 검증 | 지킴 | 머리글에 입력값을 그대로 넣지 않음. 로그인 뒤 이동은 사이트 안의 주소만. 서버가 부르는 바깥 주소는 설정에 고정 |
| 1-8 | 허용된 범위 내 메모리 접근 | 해당 없음 | Java와 JavaScript. 요청 크기 제한은 둠(`BodyLimitFilter`) |
| 1-9 | 보안기능 입력값 검증 | 지킴 | 권한은 서버의 로그인 정보로만 판단. 금액은 화면에서 받지 않고 서버가 계산 |
| 1-10 | 업로드·다운로드 파일 검증 | 지킴 | 허용 종류, 10MB, 파일 앞부분으로 실제 종류 확인, 늘 내려받기로만 응답, 내려받을 때 권한 확인 |
| 2-1 | 인증 대상 및 방식 | 지킴 | 적지 않은 주소는 모두 거절(`SecurityConfig`). 관리자는 비밀번호와 메일 인증코드 2단계. 인증코드는 회사 IP 제한을 확인한 뒤에만 서버 설정(`LOA_ADMIN_MAIL_CODE`)으로 끈다. 주소마다 누가 쓰는지는 서버 저장소 `docs/api.md` |
| 2-2 | 인증 수행 제한 | 지킴 | 로그인 5회 잠금, 인증코드 5회, IP별·회원별 횟수 제한. 실패한 로그인은 감사로그에 남김 |
| 2-3 | 비밀번호 관리 | 지킴 | 영문·숫자·특수문자 8~20자, PBKDF2 60만 회와 무작위 솔트, 임시 비밀번호는 24시간 |
| 2-4 | 중요자원 접근통제 | 지킴 | 주소와 서비스에서 두 번 확인. 남의 자료는 "없음"으로 답함. 본부장·팀장만 하는 일을 나눔. 관리자 화면의 회사 IP 제한은 운영 때 |
| 2-5 | 암호키 관리 | 운영 때 | 키는 서버 환경변수에만, 버전을 붙여 바꿀 수 있음(8장). 운영 키 만들기와 보관 담당 정하기가 남음 |
| 2-6 | 암호연산 | 지킴 | AES-256-GCM, HMAC-SHA256, PBKDF2, 보안 난수. 직접 만든 암호 방식은 없음 |
| 2-7 | 중요정보 저장 | 지킴 | 이메일·휴대폰·가격과 날인본·사업자등록증 파일을 암호화(4장). 평문이 있는지 보는 `check-plaintext.sql` |
| 2-8 | 중요정보 전송 | 운영 때 | 메일 서버와 바깥 API는 암호화 연결. 사이트의 HTTPS는 개발서버와 운영서버에서 설정(9장) |
| 3-1 | 예외처리 | 지킴 | 처리하는 곳은 하나(`ApiExceptionHandler`). 사용자에게는 번호 없는 일반 문구만 보여 주고 자세한 원인은 서버 기록에만 남김 |
| 4-1 | 세션통제 | 지킴 | 로그인하면 세션 번호를 바꿈, 30분 자동 로그아웃, 한 계정은 한 기기에서만, 로그아웃하면 세션을 지움 |

결과: 지킴 15, 해당 없음 3, 운영 때 2. **갱신**: 로그인, 권한, 암호화, 파일, 세션, 오류 처리의 방식을 바꾸면 위 두 표의 해당 줄을 같은 작업에서 고친다. 오픈 직전 점검(할 일 다9) 때 모든 줄을 다시 본다.

## 11. 데이터 전환

- 도구: `node app/scripts/secure-data.mjs <데이터 폴더>` — 암호화 칸·지문 칸을 채우고, 테스트 비밀번호(`test1234!`)인 예전 형식은 새 형식으로 바꾼다. 여러 번 실행해도 결과가 같다.
- 12-19에 `data/`(초기 데이터)와 `loa-site-data`(테스트 DB)를 전환했고, 전환 전 값과 복호화한 값이 모두 같음을 확인했다.
- 테스터가 만든 계정의 예전 비밀번호는 그 사람이 다음에 로그인할 때 새 형식으로 바뀐다.
- **배포 주의**: 데이터 저장소와 새 앱을 **함께** 올려야 한다. 옛 앱은 암호문을 읽지 못한다. 새 앱은 옛 앱이 쓴 평문도 읽는다. 올리기 직전에 데이터 저장소를 최신으로 받아 도구를 한 번 더 돌린다.
- 운영 이관: 같은 규칙(3장)으로 DB 값을 바꾸는 일괄 작업을 운영 키로 돌린다.

## 12. 추가 결정

| 항목 | 결정 |
|---|---|
| 관리자 화면 개인정보 가리기 | 하지 않음 — 관리자 화면에서는 모두 보여 줌 |
| 탈퇴 회원 정보 | **연락처만 지우고 구매 기록은 남김** (FR-13): 이름→'탈퇴회원', 이메일·휴대폰·직책·email_bidx 삭제, 그 이메일의 인증코드 삭제·메일 기록 받는 주소 지움. 신청서·발급 문서(snapshot)·견적서·날인본·아이디·회사 정보는 보존(개인정보처리방침 4장). 구매 기록 보존 기간(5년) 뒤 처리는 운영 전에 결정 |
| 관리자 화면 접속 제한 (2026-12-23) | **회사 안에서만 접속.** 운영 서버(입구 서버 또는 방화벽)에서 관리자 화면 `/admin/**`과 관리자 API(`/api/admin/**`, 관리자 로그인 API)를 회사 IP에서만 열리게 한다. 테스트 앱에는 적용하지 않는다. 허용할 회사 IP는 서버 준비 때 받는다 |
| 개인정보 조회·내려받기 감사로그 | 남기지 않음 |
| 관리자 휴대폰 접속 (2026-12-20) | **막음.** 휴대폰으로 관리자 주소를 열면 "PC에서 이용해 주세요" 안내만 보여 줌. 기기 등록·승인은 하지 않음 |

### 12-1. 관리자 휴대폰 차단 (운영 서버에서 할 일)

판단 규칙은 테스트 앱 `app/src/domain/device.js`의 `isPhone()`과 같게 한다: 브라우저가 휴대폰이라고 알리거나(`Sec-CH-UA-Mobile: ?1`), 기기 정보(User-Agent)에 `iPhone`·`iPod`·`Android … Mobile`·`Windows Phone`·`IEMobile`·`Opera Mini`·`BlackBerry`가 있으면 휴대폰. 태블릿(아이패드, `Mobile` 없는 안드로이드)은 막지 않는다.

- 테스트 앱은 화면(라우터)에서만 막는다. 운영에서는 **서버에서도** `/admin/**` 화면과 관리자 API(`/api/admin/**`, 관리자 로그인 API)를 같은 규칙으로 막는다(화면 안내 주소 `/admin/mobile`로 보내고, API는 403 + "관리자 화면은 PC에서 이용해 주세요.").
- 한계: 휴대폰 브라우저의 "데스크톱 사이트로 보기"를 켜면 PC로 보인다. 이 규칙은 **일반적인 휴대폰 접속을 막는 장치**이고, 보안의 중심은 2단계 인증·잠금·자동 로그아웃이다. 회사 안에서만 접속하게 하는 제한(위 표)과 함께 쓴다.

Spring Boot (필터) 예:

```java
@Component
public class AdminPhoneBlockFilter extends OncePerRequestFilter {
  private static final Pattern PHONE = Pattern.compile("iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry", Pattern.CASE_INSENSITIVE);
  static boolean isPhone(HttpServletRequest r) {
    if ("?1".equals(r.getHeader("Sec-CH-UA-Mobile"))) return true;
    String ua = r.getHeader("User-Agent"); return ua != null && PHONE.matcher(ua).find();
  }
  @Override protected boolean shouldNotFilter(HttpServletRequest r) {
    String p = r.getRequestURI(); return !(p.startsWith("/api/admin") || (p.startsWith("/admin") && !p.equals("/admin/mobile")));
  }
  @Override protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws IOException, ServletException {
    if (!isPhone(req)) { chain.doFilter(req, res); return; }
    if (req.getRequestURI().startsWith("/api/")) { res.sendError(403, "관리자 화면은 PC에서 이용해 주세요."); return; }
    res.sendRedirect("/admin/mobile");
  }
}
```

Node.js (Express) 예:

```js
const PHONE = /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry/i;
const isPhone = req => req.get('Sec-CH-UA-Mobile') === '?1' || PHONE.test(req.get('User-Agent') || '');
app.use(['/api/admin', '/admin'], (req, res, next) => {
  if (!isPhone(req) || req.originalUrl.startsWith('/admin/mobile')) return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(403).json({ message: '관리자 화면은 PC에서 이용해 주세요.' });
  res.redirect('/admin/mobile');
});
```
