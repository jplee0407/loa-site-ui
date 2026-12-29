// 환율 관리 (FR-75, CFG-12): 저장된 최신 환율을 견적·금액 표시에 씀. 입력·자동 갱신은 새 행(이력)
// 운영: 서버 작업이 영업일 11:10·11:40·13:00·15:00에 환율 API → src_cd 'API', src_nm = API 연동 은행명(tb_fx_bank)인 행 추가 (docs/dev-plan.md 8-2)
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin, audit } from './common';
import {
  expectedNoticeDay,
  fxLagDays,
  fxStale,
  appliedRate,
  quoteRate,
  FX_MARGIN_DEFAULT,
  FX_MARGIN_RANGE
} from '@/domain/fx';
const SRC = { API: 'API 가져오기', MANUAL: '관리자 입력' };
export const FX_SRC_DEFAULT = '한국수출입은행';
const latest = R =>
  R.slice().sort((a, b) => (a.notice_dt === b.notice_dt ? b.fx_id - a.fx_id : a.notice_dt < b.notice_dt ? 1 : -1))[0];
// 살 때 환율에 더하는 금액(원): 마지막 행이 현재 값
async function currentMargin() {
  const r = (await rows('tb_fx_margin')).slice().sort((a, b) => b.margin_id - a.margin_id)[0];
  return r ? Number(r.margin_amt) : FX_MARGIN_DEFAULT;
}
// API 연동 은행명: 자동 갱신한 환율에 붙이는 이름. 마지막 행이 현재 값
async function currentBank() {
  const r = (await rows('tb_fx_bank')).slice().sort((a, b) => b.bank_id - a.bank_id)[0];
  return r ? r.bank_nm : FX_SRC_DEFAULT;
}
// 견적·금액 계산용 환율: USD·EUR = 적용 환율(1의 자리 올림 + 더하는 금액), base = 살 때 환율, date = 고시일 — 화면을 열 때 API를 부르지 않음
export async function loadFx() {
  const r = latest(await rows('tb_fx_rate'));
  if (!r) throw new BizError('환율 정보가 아직 등록되지 않았습니다. 잠시 후 다시 시도해 주세요.', 'FX_NONE');
  const margin = await currentMargin(),
    base = { USD: quoteRate(r, 'usd'), EUR: quoteRate(r, 'eur') };
  return {
    USD: appliedRate(base.USD, margin),
    EUR: appliedRate(base.EUR, margin),
    base,
    margin,
    date: r.notice_dt,
    src: r.src_nm || FX_SRC_DEFAULT, // 출처 이름: 견적서 비고에 그대로 (FR-75, FR-85)
    source: '적용 환율(' + (r.src_nm || FX_SRC_DEFAULT) + ')'
  };
}
async function withNames(list) {
  const ad = await rows('tb_admin');
  return list.map(r => ({
    ...r,
    how_nm: SRC[r.src_cd] || r.src_cd, // 입력 방법 (자동/관리자)
    reg_admin_nm: r.reg_admin_id ? (ad.find(a => a.admin_id === r.reg_admin_id) || {}).admin_nm || '' : ''
  }));
}
// 관리자 맨 위 표시·환율 관리 화면: 현재 값과 상태
export async function getFxCurrent() {
  requireAdmin();
  const r = latest(await rows('tb_fx_rate'));
  const t = now(),
    margin = await currentMargin(),
    api_bank = await currentBank();
  if (!r) return { none: true, margin, api_bank, expected_dt: expectedNoticeDay(t) };
  const [x] = await withNames([r]);
  return {
    ...x,
    margin,
    api_bank,
    usd_applied: appliedRate(quoteRate(r, 'usd'), margin),
    eur_applied: appliedRate(quoteRate(r, 'eur'), margin),
    lag: fxLagDays(r.notice_dt, t),
    stale: fxStale(r.notice_dt, t),
    expected_dt: expectedNoticeDay(t)
  };
}
export async function getFxHist() {
  requireAdmin();
  return withNames((await rows('tb_fx_rate')).slice().sort((a, b) => b.fx_id - a.fx_id));
}
// 관리자 직접 입력(살 때 환율) — 관리자 누구나. 입력자·시각이 이력과 감사로그에 남음
export async function saveFxRate({ notice_dt, usd, eur, memo, src_nm }) {
  const s = requireAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(notice_dt || ''))) throw new BizError('고시일을 입력해 주세요.');
  if (notice_dt > now().slice(0, 10)) throw new BizError('고시일은 오늘 이후로 입력할 수 없습니다.');
  const n = v => Math.round(Number(v) * 100) / 100,
    u = n(usd),
    e = n(eur);
  [
    [u, 'USD'],
    [e, 'EUR']
  ].forEach(([v, c]) => {
    if (!Number.isFinite(v) || v < 100 || v > 5000)
      throw new BizError(c + ' 환율을 100~5,000원 사이 숫자로 입력해 주세요.');
  });
  const m = String(memo || '').trim();
  if (m.length > 200) throw new BizError('메모는 200자 이내로 입력해 주세요.');
  const src = String(src_nm || '').trim();
  if (!src) throw new BizError('은행명을 입력해 주세요.');
  if (src.length > 50) throw new BizError('은행명은 50자 이내로 입력해 주세요.');
  let id;
  await mutate(
    'tb_fx_rate',
    (r, nextId) => {
      id = nextId();
      r.push({
        fx_id: id,
        notice_dt,
        usd_rate: null, // 매매기준율과 팔 때는 은행에서 받을 때만 있음
        eur_rate: null,
        usd_tts: u,
        usd_ttb: null,
        eur_tts: e,
        eur_ttb: null,
        src_cd: 'MANUAL',
        memo: m || null,
        reg_dt: now(),
        reg_admin_id: s.id,
        src_nm: src
      });
    },
    'fx rate ' + notice_dt
  );
  await audit('UPDATE', '환율 직접 입력(' + src + '): 고시일 ' + notice_dt + ' USD ' + u + ' EUR ' + e);
  return { fx_id: id };
}
// 은행 환율 가져오기와 중단·다시 시작 (FR-75): 서버에 연결했을 때만 됨. 테스트 사이트 화면에는 버튼이 없음
function serverOnly() {
  requireAdmin();
  throw new BizError('테스트 사이트에서는 은행 환율을 가져올 수 없습니다. 직접 입력해 주세요.', 'FX_FETCH_FAIL');
}
export const fetchFxRate = async () => serverOnly();
export const switchFxFeed = async () => serverOnly();
// 더하는 금액 (FR-75, 2026-12-23): 바꿀 때마다 새 행 = 이력. 환율 입력과 같이 관리자 누구나
export async function getFxMarginHist() {
  requireAdmin();
  return withNames((await rows('tb_fx_margin')).slice().sort((a, b) => b.margin_id - a.margin_id));
}
export async function saveFxMargin({ margin, memo }) {
  const s = requireAdmin();
  const v = String(margin ?? '').trim() === '' ? NaN : Number(margin),
    [lo, hi] = FX_MARGIN_RANGE;
  if (!Number.isInteger(v) || v < lo || v > hi)
    throw new BizError('더하는 금액을 ' + lo + '~' + hi + '원 사이 정수로 입력해 주세요.');
  const m = String(memo || '').trim();
  if (m.length > 200) throw new BizError('메모는 200자 이내로 입력해 주세요.');
  const before = await currentMargin();
  if (before === v) throw new BizError('지금 적용 중인 금액과 같습니다.');
  let id;
  await mutate(
    'tb_fx_margin',
    (r, nextId) => {
      id = nextId();
      r.push({ margin_id: id, margin_amt: v, memo: m || null, reg_dt: now(), reg_admin_id: s.id });
    },
    'fx margin ' + v
  );
  await audit('UPDATE', '환율에 더하는 금액 ' + before + '원 → ' + v + '원');
  return { margin_id: id };
}
// API 연동 은행명 (FR-75, 2026-12-23): 연동 대상이 바뀔 수 있어 설정값으로 둔다. 이미 저장된 환율의 은행명은 바꾸지 않음
export async function getFxBankHist() {
  requireAdmin();
  return withNames((await rows('tb_fx_bank')).slice().sort((a, b) => b.bank_id - a.bank_id));
}
export async function saveFxBank({ bank_nm, memo }) {
  const s = requireAdmin();
  const v = String(bank_nm || '').trim(),
    m = String(memo || '').trim();
  if (!v) throw new BizError('API 연동 은행명을 입력해 주세요.');
  if (v.length > 50) throw new BizError('은행명은 50자 이내로 입력해 주세요.');
  if (m.length > 200) throw new BizError('메모는 200자 이내로 입력해 주세요.');
  const before = await currentBank();
  if (before === v) throw new BizError('지금 설정된 은행명과 같습니다.');
  let id;
  await mutate(
    'tb_fx_bank',
    (r, nextId) => {
      id = nextId();
      r.push({ bank_id: id, bank_nm: v, memo: m || null, reg_dt: now(), reg_admin_id: s.id });
    },
    'fx bank'
  );
  await audit('UPDATE', 'API 연동 은행명 ' + before + ' → ' + v);
  return { bank_id: id };
}
