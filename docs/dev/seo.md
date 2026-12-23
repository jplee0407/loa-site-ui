# 검색 노출 (SEO·GEO) — 개발·운영 안내

요구사항: NFR-01(검색 노출), NFR-05(회원·관리자·가격 정보 검색 차단). 2026-12-19 반영.
목표: "LOA 참조권", "화평법 참조권", "참조권 구매" 같은 검색과 AI 검색(ChatGPT·Gemini·Perplexity 등)에서 LOAHUB가 위에 나오게 한다.

## 1. 무엇을 했나

| 항목 | 내용 | 파일 |
|---|---|---|
| 의미 있는 주소 | `#/notices/3` → `/notices/3`, `/guide/loa`. 예전 `#` 주소로 들어오면 새 주소로 바꿔 준다 | `app/src/router/index.js` |
| 화면별 제목·설명 | 제목 `<화면> \| LOAHUB`, 설명(meta description), 대표 주소(canonical), 공유 정보(Open Graph) | `app/src/seo.js`, 라우터 `meta.public/desc` |
| 검색 허용 범위 | **공개 화면만**: 첫 화면, 이용 안내 4쪽, 공지 목록·상세(전체 공개 공지만), 이용약관, 개인정보처리방침. 그 밖(로그인·회원가입·검색 결과·견적 카트·마이페이지·내 정보·관리자 전체)은 `noindex,nofollow` + robots.txt 차단 | `seo.js`, `scripts/seo-files.mjs` |
| 구조화 데이터 (JSON-LD) | 첫 화면 WebSite(사이트 검색 포함)·Organization, 이용 안내 Article, 자주 묻는 질문 FAQPage, 공지 상세 Article | `seo.js`, `Guide.vue`, `NoticeDetail.vue` |
| 이용 안내 페이지 | LOA 참조권이란 / 화평법 공동제출과 참조권 / 구매 절차 / 자주 묻는 질문 (SCR-P-07). AI 검색이 인용하기 좋은 질문·답 형태. **문구는 초안 — 현업 검토 필요**(요구사항 9장 14번) | `app/src/content/guide.js` |
| 사전 렌더링 | 공개 화면을 배포 때 완성된 HTML로 미리 만든다. 네이버·AI 검색 로봇 대부분은 자바스크립트를 실행하지 않아, 이것이 없으면 빈 페이지로 본다. 사람도 같은 HTML을 먼저 받고 곧 앱이 다시 그린다(내용 동일 → 클로킹 아님) | `app/scripts/prerender.py` |
| robots.txt / sitemap.xml | 운영 주소가 있으면 공개 화면 허용·비공개 경로 차단 + sitemap. 없으면(테스트) 전체 차단 | `app/scripts/seo-files.mjs` (npm run build 뒤 자동) |
| llms.txt | AI 검색용 사이트 요약(무엇을 하는 사이트인지, 이용 안내 링크). 가격·회원 정보 없음 | 같은 파일 |
| 자바스크립트 꺼진 환경 | `<noscript>`에 사이트 설명과 이용 안내 링크 | `app/index.html` |
| 404 처리 | 없는 주소는 "페이지를 찾을 수 없습니다" 화면. GitHub Pages 는 `404.html`(앱 복사본)로 새로고침·직접 접속을 처리 | `NotFound.vue`, `pages.yml` |

검색 차단(NFR-05) 확인: 비회원 검색 결과·물질 상세에 금액 없음(이미 서비스에서 막음), 생성 파일(HTML·sitemap·llms.txt)에 가격·회원 정보 없음 — `tests/e2e_seo.py`.

## 2. 테스트 사이트와 운영의 차이

| | 테스트 (GitHub Pages) | 운영 |
|---|---|---|
| 설정 | `VITE_SITE_URL` 없음 | `VITE_SITE_URL=https://loahub.net`, `VITE_BASE=/` |
| 검색 | 모든 화면 noindex, robots.txt 전체 차단 (테스트 사이트가 검색에 잡히면 운영 사이트와 경쟁·혼동) | 공개 화면만 index |
| sitemap | 만들지 않음 | 만듦 |

운영 도메인은 **loahub.net**(2026-12-21 결정·구매 완료). 운영 빌드에 `VITE_SITE_URL=https://loahub.net`만 넣으면 된다. 테스트 사이트(GitHub Pages) 빌드에는 넣지 않는다(검색엔진이 아직 열리지 않은 운영 주소를 대표 주소로 잡지 않도록).

## 3. 운영 이관 (Spring Boot / Node.js)

1. **빌드**: `VITE_SITE_URL=https://<도메인> VITE_BASE=/ VITE_DATA_MODE=rest npm run build` → `python scripts/prerender.py`(빌드 서버에 Python+Playwright, 또는 같은 일을 하는 Node Puppeteer 스크립트). 결과 `dist/` 를 Apache 문서 폴더에 올린다.
   - 사전 렌더링은 렌더링할 때의 공지 목록을 담는다. 공지를 새로 올리면 다시 만들거나(배포 작업에 넣기), 아래 4번처럼 서버가 만든다.
2. **Apache**: 실제 파일이 있으면 그 파일(`/guide/loa/index.html`), 없으면 `index.html` 로 넘긴다.
   ```apache
   RewriteEngine On
   RewriteCond %{REQUEST_URI} !^/api/
   RewriteCond %{DOCUMENT_ROOT}%{REQUEST_URI} !-f
   RewriteCond %{DOCUMENT_ROOT}%{REQUEST_URI} !-d
   RewriteRule ^ /index.html [L]
   ```
   (Node: `express.static(dist)` 뒤에 `app.get('*', (req, res) => res.sendFile('index.html'))`)
3. **관리자 화면**: 회사 안에서만 열리게 하고(security.md 12장), robots.txt·noindex 에 더해 서버에서 `X-Robots-Tag: noindex` 헤더를 붙인다.
4. **sitemap 을 서버가 만들기(권장)**: Spring `@GetMapping("/sitemap.xml")` 에서 공개 화면 + 전체 공개 공지(`target_cd='ALL' AND del_yn='N'`)를 내보낸다. 규칙은 `scripts/seo-files.mjs` 와 같게.
5. **검색 등록**: 운영 오픈 후 Google Search Console, 네이버 서치어드바이저, Bing 웹마스터 도구에 사이트 등록·sitemap 제출(사이트 소유 확인용 meta 태그 또는 파일은 그때 받아 넣는다).
6. **운영 빌드에서 테스트 전용 코드 빼기**: 지금 번들에는 로컬 모드용 초기 데이터(`data/*.json`, 테스트 값)와 테스트 안내(`TestNote`, 하단 테스트 막대)가 들어 있다. `rest` 모드에서는 테스트 안내가 자동으로 숨겨지지만, 초기 데이터는 운영 빌드에서 빼도록 저장소 선택 코드를 나눈다(이관 작업 항목).

## 4. 앞으로 검토할 것

- **물질별 공개 페이지**(요구사항 9장 13번): "니켈 참조권", "7440-02-0 LOA" 같은 물질 검색에 가장 효과가 크다. 대신 판매 물질 목록 전체가 공개된다(가격은 아님). 사용자 검토 후 결정.
- 이용 안내 문구 현업 검토(9장 14번).
- 공지 작성 시 제목·첫 문장에 물질명·CAS 번호를 넣으면 검색 노출에 도움이 된다(관리자 안내).
