// 관리자 설정 CFG-01~03 (판매자 정보, 견적 조건, 정부수입인지)
import { bizNoCheck, BIZNO_MSG } from '@/domain/bizno';
import { validMonths, validPeriodText, quoteValidUntil, VALID_MONTHS_MAX } from '@/domain/quoteValid';
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin, audit } from './common';
const SELLER_LABEL = {
  corp_nm: '법인명',
  biz_no: '사업자등록번호',
  ceo_nm: '대표자',
  zip_cd: '우편번호',
  addr1: '주소1',
  addr2: '주소2(상세)',
  tel_no: '대표 전화',
  fax_no: '팩스',
  email: '대표 이메일',
  homepage_url: '홈페이지',
  logo_file_id: '로고',
  seal_file_id: '직인'
};
export async function getSeller() {
  const s = { ...(await rows('tb_seller'))[0] };
  const f = await rows('tb_file');
  s.logo_file = f.find(x => x.file_id === s.logo_file_id) || null;
  s.seal_file = f.find(x => x.file_id === s.seal_file_id) || null;
  return s;
}
export async function getSellerHist() {
  const ad = await rows('tb_admin');
  return (await rows('tb_seller_hist'))
    .slice()
    .sort((a, b) => b.hist_id - a.hist_id)
    .map(h => ({ ...h, reg_admin_nm: (ad.find(x => x.admin_id === h.reg_admin_id) || {}).admin_nm || '' }));
}
export async function saveSeller(input) {
  const s = requireAdmin(true);
  ['corp_nm', 'biz_no', 'ceo_nm', 'addr1', 'tel_no', 'email'].forEach(k => {
    if (!String(input[k] || '').trim()) throw new BizError(SELLER_LABEL[k] + '을(를) 입력해 주세요.');
  });
  {
    const bc = bizNoCheck(input.biz_no);
    if (bc !== 'ok') throw new BizError(BIZNO_MSG[bc]);
  } // 판매자 사업자등록번호: 확인 숫자까지 (12-22)
  if ((await rows('tb_admin')).some(a => String(a.email).toLowerCase() === input.email.trim().toLowerCase()))
    throw new BizError('관리자 계정에 등록된 개인 메일은 대표 이메일로 쓸 수 없습니다.');
  let changed = [],
    before;
  await mutate(
    'tb_seller',
    r => {
      const x = r[0];
      before = { ...x };
      Object.keys(SELLER_LABEL).forEach(k => {
        if (k in input && !k.endsWith('_file') && String(input[k] ?? '') !== String(x[k] ?? '')) {
          changed.push(SELLER_LABEL[k]);
          x[k] = input[k];
        }
      });
      x.upd_dt = now();
      x.upd_admin_id = s.id;
    },
    'save seller'
  );
  if (!changed.length) return { changed: [] };
  await mutate(
    'tb_seller_hist',
    (r, nextId) => {
      r.push({
        hist_id: nextId(),
        seller_id: 1,
        chg_items: changed.join(', '),
        before_json: JSON.stringify(before),
        after_json: JSON.stringify(input),
        reg_dt: now(),
        reg_admin_id: s.id
      });
    },
    'seller hist'
  );
  await audit('UPDATE', '판매자 정보: ' + changed.join(', '));
  return { changed };
}
export async function getQuoteSetting() {
  return (await rows('tb_quote_setting'))[0];
}
export async function getStampFees() {
  return rows('tb_stamp_fee');
}
/** 견적유효기간 'N개월' (1~12) (FR-64) */
function checkValidPeriod(value) {
  const months = validMonths(value);
  if (!(months >= 1 && months <= VALID_MONTHS_MAX) || String(value).trim() !== validPeriodText(months))
    throw new BizError('견적유효기간은 1~' + VALID_MONTHS_MAX + '개월 사이로 입력해 주세요.');
  return validPeriodText(months);
}
/** 마지막 날짜로 정한 견적유효기간(선택): 오늘부터 12개월 안 (FR-64, 12-28) */
function checkValidDate(value) {
  if (!value) return null;
  const today = now().slice(0, 10),
    time = Date.parse(value + 'T00:00:00Z'),
    real = !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
  if (!real || value < today || value > quoteValidUntil(today, validPeriodText(VALID_MONTHS_MAX)))
    throw new BizError('견적유효기간의 마지막 날짜는 오늘부터 ' + VALID_MONTHS_MAX + '개월 안의 날짜로 입력해 주세요.');
  return value;
}
export async function saveQuoteSetting({ setting, fees }) {
  const s = requireAdmin(false);
  ['service_term', 'payment_terms', 'valid_period', 'other_valid_period'].forEach(k => {
    if (!String(setting[k] || '').trim()) throw new BizError('견적 조건을 모두 입력해 주세요.');
  });
  // 견적유효기간: 화산협 물질과 비화산협 물질을 따로 정한다 (12-30)
  const valid = {
    valid_period: checkValidPeriod(setting.valid_period),
    valid_until_dt: checkValidDate(setting.valid_until_dt),
    other_valid_period: checkValidPeriod(setting.other_valid_period),
    other_valid_until_dt: checkValidDate(setting.other_valid_until_dt)
  };
  const same = setting.common_same_yn === 'Y';
  const FEE = ['fee_amt', 'chg_fee_amt']; // 후발등록·변경등록 (FR-66)
  if (fees.some(f => FEE.some(k => f[k] === '' || f[k] == null)))
    throw new BizError('정부수입인지 금액을 모두 입력해 주세요.');
  if (fees.some(f => FEE.some(k => !(Number(f[k]) >= 0))))
    throw new BizError('정부수입인지 금액은 0 이상의 숫자로 입력해 주세요.');
  await mutate(
    'tb_quote_setting',
    r => {
      Object.assign(r[0], {
        service_term: setting.service_term,
        payment_terms: setting.payment_terms,
        ...valid,
        common_note: setting.common_note,
        common_same_yn: same ? 'Y' : 'N', // 후발등록 내용을 변경등록에서도 사용: 내용을 복사해 둔다 (FR-85)
        common_note_chg: same ? setting.common_note : setting.common_note_chg,
        upd_dt: now(),
        upd_admin_id: s.id
      });
    },
    'save quote setting'
  );
  await mutate(
    'tb_stamp_fee',
    r => {
      fees.forEach(f => {
        const x = r.find(y => y.company_size_cd === f.company_size_cd);
        x.fee_amt = Number(f.fee_amt);
        x.chg_fee_amt = Number(f.chg_fee_amt);
        x.upd_dt = now();
      });
    },
    'save stamp fee'
  );
  await audit('UPDATE', '견적서 양식');
  return { ok: true };
}
export async function getCodes(grp) {
  return (await rows('tb_code')).filter(c => !grp || c.code_grp === grp).sort((a, b) => a.sort_ord - b.sort_ord);
}
export async function getPriceItems() {
  return (await rows('tb_price_item')).slice().sort((a, b) => a.sort_ord - b.sort_ord);
}
