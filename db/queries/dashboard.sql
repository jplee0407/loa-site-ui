-- 관리자 대시보드 건수 (FR-76, getDashboard) — 운영 PostgreSQL 용 (2026-12-22)
-- 규칙 원본: app/src/domain/dashboard.js (테스트 앱은 표 전체를 읽어 JS로 셈, 운영은 아래 SQL로 셈 — 결과가 같아야 함)
--   이번 달 = 1일 ~ 오늘, 지난달 = 1일 ~ 말일, 주 = 월요일 ~ 일요일, 최근 12주(맨 끝이 이번 주)
--   구매(buy) = 날인본 업로드(tb_application_upload, 취소된 업로드 제외), 견적(quote) = tb_quote.issue_dt, 문의(inquiry) = tb_inquiry.reg_dt
-- :today = 서버 기준 오늘 날짜(한국 시간). DB 세션 시간대는 'Asia/Seoul' 이어야 함(일시 칸은 한국 시간으로 저장)
-- PostgreSQL date_trunc('week', …) 는 월요일 시작이라 규칙과 같음
-- 주의: 이 PC에 PostgreSQL 이 없어 실제 DB 에서 돌려 보지는 않음. 운영 DB 준비 후 테스트 앱과 같은 자료로 건수 비교 필요

-- 1) 이번 달·지난달 건수 (3줄: buy / quote / inquiry)
WITH p AS (SELECT CAST(:today AS date) AS d, date_trunc('month', CAST(:today AS date))::date AS m1),
ev AS (
  SELECT 'buy' AS k, reg_dt::date AS d FROM tb_application_upload, p WHERE cancel_yn <> 'Y' AND reg_dt >= p.m1 - interval '1 month'
  UNION ALL SELECT 'quote', issue_dt::date FROM tb_quote, p WHERE issue_dt >= p.m1 - interval '1 month'
  UNION ALL SELECT 'inquiry', reg_dt::date FROM tb_inquiry, p WHERE reg_dt >= p.m1 - interval '1 month'
)
SELECT ev.k,
       count(*) FILTER (WHERE ev.d >= p.m1 AND ev.d <= p.d)                             AS month,
       count(*) FILTER (WHERE ev.d >= p.m1 - interval '1 month' AND ev.d < p.m1)       AS prev
FROM ev, p GROUP BY ev.k;

-- 2) 최근 12주 주별 건수 (자료가 없는 주는 줄이 안 나오므로 서버가 12주를 0으로 채운 뒤 넣는다 — weekRanges 규칙)
WITH p AS (SELECT date_trunc('week', CAST(:today AS date))::date AS w0),   -- 이번 주 월요일
ev AS (
  SELECT 'buy' AS k, reg_dt::date AS d FROM tb_application_upload, p WHERE cancel_yn <> 'Y' AND reg_dt >= p.w0 - interval '11 weeks' AND reg_dt < p.w0 + interval '7 days'
  UNION ALL SELECT 'quote', issue_dt::date FROM tb_quote, p WHERE issue_dt >= p.w0 - interval '11 weeks' AND issue_dt < p.w0 + interval '7 days'
  UNION ALL SELECT 'inquiry', reg_dt::date FROM tb_inquiry, p WHERE reg_dt >= p.w0 - interval '11 weeks' AND reg_dt < p.w0 + interval '7 days'
)
SELECT k, date_trunc('week', d)::date AS week_from, (date_trunc('week', d) + interval '6 days')::date AS week_to, count(*) AS n
FROM ev GROUP BY k, date_trunc('week', d) ORDER BY k, week_from;

-- 3) 내 담당 구매요청 (아래쪽 표) = 구매요청 목록(listRequests)과 같은 조건 + owner_admin_id = 로그인한 관리자
--    목록 쿼리에 WHERE a.owner_admin_id = :admin_id 를 더한다 (ix_application_owner 사용)
