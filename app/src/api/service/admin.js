// 관리자 업무 (FR-31~55). 권한: requireAdmin(true) = 본부장/팀장만
import { settlementPeriod } from '@/domain/settlementPeriod';
import { rows, mutate, now, bidx } from '../store/db';
import {
  BizError,
  session,
  setSession,
  requireCurrentPassword,
  emailJustChanged,
  isEmail,
  requireSystem,
  requireAdmin,
  requireForPassword,
  requireNotTemp,
  finishPasswordChange,
  hashTemp,
  audit,
  mail,
  hashPwd,
  tempPassword,
  yn,
  SYSTEM_MAIL
} from './common';
import { issuedTempMail, adminIdMail, adminTempMail } from './mailText';
import { handOverProducts } from './productOwner';
import { openSubstanceBook, requireListedNumbers } from './substances';
import { substanceErrors, substanceWarnings } from '@/domain/substance';
import { storeFile } from './files';
import { pwOk } from '@/domain/password';
import { checkBizNo, moveMember } from './member';
import {
  membersWithCompany,
  memberWithCompany,
  findCompany,
  companyFields,
  lastEdit,
  saveCompany,
  adminEditor
} from './company';
const noSecret = ({ pwd_hash, email_bidx, ...rest }) => rest; // 화면으로 비밀번호 해시·검색용 지문을 보내지 않는다
import { loadDocData } from './context';
import { FORM_CDS, calcDoc, orderOfSt } from '@/domain/docs-v2';
import { isNonCarcinogenic } from '@/domain/docs';
import { bandText, regNm, regFullNm, usesText } from '@/domain/order';
import { canEditPrice, canLead, DENY } from '@/domain/permission';
import { priceOrderErrors } from '@/domain/priceOrder';
import { loadFx } from './fx';
import { BANDS, REQ_ST_NM as ST } from '@/domain/format';
import { COMPANY_KEYS } from '@/domain/company';
import { parseCas, normCas, CAS_ERR } from '@/domain/search';
import { AMOUNT_DIGITS, isWonOnly } from '@/domain/priceGroups';
import {
  importChanges,
  importErrors,
  importNotes,
  OPTIONAL_FLAGS,
  importWarnings,
  warnText
} from '@/domain/productImport';
import { teamOk } from '@/domain/teams';
import { countSeries } from '@/domain/dashboard';
const TEAM_GUIDE = '부서를 목록에서 골라 주세요.';
const byId = (list, k, v) => list.find(x => x[k] === v);
// 목록·상세에 보여 줄 신청 조건 (FR-83): 등록 구분, 톤수(상향이면 기등록 → 변경), 용도 수
const orderInfo = (r, cu) => ({
  reg_nm: regNm(r.reg_cd),
  reg_full: regFullNm(r.reg_cd, r.use_kind_cd),
  band: bandText({ reg: r.reg_cd, from: r.from_band_no, band: r.band_no }),
  use_cnt: r.use_cnt || 1,
  uses_txt: usesText({ reg: r.reg_cd, band: r.band_no, uses: r.use_cnt || 1, cu, con: r.cu_cnt ?? null })
});
const FORM_LIST = Object.values(FORM_CDS); // 양식 4종 (FR-87)
// ---- 구매요청 (FR-31~37)
export async function listRequests() {
  requireAdmin();
  const [A, U, D, P, M, AD] = await Promise.all(
    ['tb_application', 'tb_application_upload', 'tb_application_doc', 'tb_product', 'tb_member', 'tb_admin'].map(rows)
  );
  // 구매요청 = 구매자가 신청서 PDF를 내려받은 건(날인본 대기)부터. 날인본을 올리기 전에 구매자가 취소한 건은 빼고, 올린 뒤 취소한 건만 '취소'로 남긴다 (FR-33, 12-20)
  return A.map(a => {
    const ups = U.filter(u => u.app_id === a.app_id),
      ds = D.filter(d => d.app_id === a.app_id);
    return { a, up: ups[ups.length - 1], dc: ds[ds.length - 1] };
  })
    .filter(({ a, up, dc }) => (up || dc) && !(a.status_cd === 'CANCELED' && !up))
    .map(({ a, up, dc }) => {
      const b = JSON.parse(a.buyer_json);
      const p = byId(P, 'product_id', a.product_id);
      const m = byId(M, 'member_id', a.member_id);
      return {
        app_id: a.app_id,
        product_id: a.product_id,
        doc_no: a.status_cd === 'UPLOAD_WAIT' || !up ? dc.doc_no : up.doc_no,
        company: b.co,
        buyer: m ? m.member_nm : '',
        product_nm: p.name_ko,
        cas_no: p.cas_no,
        band_no: a.band_no,
        ...orderInfo(a, a.cu_cd === 'O'),
        amount_krw: a.amount_krw,
        issue_dt: dc ? dc.issue_dt : null,
        upload_dt: up && a.status_cd !== 'UPLOAD_WAIT' ? up.reg_dt : null,
        status_cd: a.status_cd,
        owner_admin_id: a.owner_admin_id,
        owner_nm: (byId(AD, 'admin_id', a.owner_admin_id) || {}).admin_nm || ''
      };
    })
    .sort((x, y) => ((x.upload_dt || x.issue_dt) < (y.upload_dt || y.issue_dt) ? 1 : -1));
}
// 정산 엑셀: 항목별 원래 통화·원화 (FR-37)
// 정산 보고서 (FR-37, 2026-12-20): 금액·환율은 모두 '날인본으로 올라온 신청서'(업로드할 때의 문서번호 저장본) 그대로 — 내려받는 시점의 환율로 다시 계산하지 않는다
// 저장본의 항목별 금액 (FR-84, 견적서와 같은 원화 금액)
function settleLines(s, m) {
  const c = calcDoc(s, m, orderOfSt(s.st)),
    lines = c.lines.filter(l => l.krw != null);
  return {
    lines: lines.map(l => ({
      name: l.name + (l.cnt > 1 ? ' × ' + l.cnt : ''),
      value: l.krw,
      cur: 'KRW',
      krw: l.krw,
      alpha: false
    })),
    total: c.krw,
    used: [...new Set(lines.flatMap(l => l.raw.match(/EUR|USD/g) || []))]
  };
}
export async function settlementRows({ from, to, include_cancel }) {
  const s0 = requireAdmin();
  const period = settlementPeriod(from, to, now().slice(0, 10));
  if (period.error) throw new BizError(period.error);
  const list = (await listRequests()).filter(
    r =>
      r.upload_dt &&
      r.upload_dt.slice(0, 10) >= period.from &&
      r.upload_dt.slice(0, 10) <= period.to &&
      (include_cancel || r.status_cd !== 'CANCELED')
  );
  const D = await rows('tb_application_doc');
  const apps = list.map(r => {
    const d = D.find(x => x.doc_no === r.doc_no);
    const s = JSON.parse(d.snapshot_json);
    const m = s.products[0];
    const fx = s.FX || {};
    const { lines, total, used } = settleLines(s, m);
    return {
      doc_no: r.doc_no,
      company: r.company,
      product_nm: r.product_nm,
      cas_no: r.cas_no,
      reg: r.reg_full,
      band: r.band,
      uses: r.use_cnt,
      uses_txt: r.uses_txt,
      upload_dt: r.upload_dt.slice(0, 10),
      status: ST[r.status_cd],
      owner_nm: r.owner_nm,
      fx: used.map(cu => cu + ' ' + (fx[cu] || '-')).join(', '),
      fx_date: used.length ? fx.date || '' : '',
      lines,
      total_krw: total,
      alpha: lines.some(l => l.alpha)
    };
  });
  await audit('DOWNLOAD', '정산용 엑셀 (' + period.from + ' ~ ' + period.to + ')');
  return {
    from: period.from,
    to: period.to,
    include_cancel: !!include_cancel,
    made_by: s0.name,
    made_dt: now().slice(0, 16).replace('T', ' '),
    apps
  };
}
// ---- 대시보드 (FR-76, SCR-A-15): 위 = 사이트 전체 구매·견적·문의 건수(이번 달·지난달·12주), 아래 = 내 담당 구매요청
export async function getDashboard() {
  const s = requireAdmin();
  const today = now().slice(0, 10);
  const [U, Q, MQ, I] = await Promise.all(
    ['tb_application_upload', 'tb_quote', 'tb_manual_quote', 'tb_inquiry'].map(rows)
  );
  const mine = (await listRequests()).filter(r => r.owner_admin_id === s.id);
  // 구매는 날인본 업로드만(취소된 업로드 제외). 수기 신청서는 세지 않는다
  const uploads = U.filter(u => u.cancel_yn !== 'Y').map(u => u.reg_dt),
    quotes = Q.map(q => q.issue_dt),
    manualQuotes = MQ.map(q => q.issue_dt);
  return {
    today,
    buy: countSeries(uploads, today),
    quote: countSeries([...quotes, ...manualQuotes], today),
    quote_system: countSeries(quotes, today),
    quote_manual: countSeries(manualQuotes, today),
    inquiry: countSeries(
      I.map(i => i.reg_dt),
      today
    ),
    mine,
    mine_counts: countBy(mine, r => r.status_cd)
  };
}
const countBy = (list, key) =>
  list.reduce((counts, row) => ({ ...counts, [key(row)]: (counts[key(row)] || 0) + 1 }), {});
// ---- 견적서 발급이력 (FR-38, FR-39)
export async function listQuotesAdmin() {
  requireAdmin();
  const [Q, QI, P] = await Promise.all(['tb_quote', 'tb_quote_item', 'tb_product'].map(rows)),
    M = await membersWithCompany();
  // 수기 발급은 여기에 넣지 않는다: 수기 발급 메뉴의 이력에서만 본다 (12-31)
  const list = Q.map(q => {
    const m = byId(M, 'member_id', q.member_id) || {};
    const it = QI.filter(i => i.quote_id === q.quote_id);
    const ps = it.map(i => byId(P, 'product_id', i.product_id));
    return {
      quote_no: q.quote_no,
      company: m.company_nm,
      buyer: m.member_nm,
      products: ps.map(p => p.name_ko).join(', '),
      cas: ps.map(p => p.cas_no).join(' '),
      // 물질마다 '후발등록 10~100톤 · 산업적(전문적) 2개 · 전문가/소비자 1개'
      orders: it
        .map(i => {
          const o = orderInfo(i, i.cu_yn === 'Y');
          return o.reg_full + ' ' + o.band + ' · ' + o.uses_txt;
        })
        .join(', '),
      total_krw: q.total_krw,
      alpha_yn: q.alpha_yn,
      issue_dt: q.issue_dt,
      owner_ids: ps.map(p => p.owner_admin_id),
      kind_cd: q.kind_cd
    };
  });
  return list.sort((a, b) => (a.issue_dt < b.issue_dt ? 1 : -1));
}
// ---- 문의 이력 (FR-45)
export async function listInquiries() {
  requireAdmin();
  const [I, P] = await Promise.all(['tb_inquiry', 'tb_product'].map(rows)),
    M = await membersWithCompany();
  return I.map(i => {
    const p = byId(P, 'product_id', i.product_id),
      m = byId(M, 'member_id', i.member_id) || {};
    return {
      ...i,
      product_nm: p.name_ko,
      cas_no: p.cas_no,
      owner_admin_id: p.owner_admin_id,
      company: m.company_nm,
      buyer: m.member_nm
    };
  }).sort((a, b) => b.inquiry_id - a.inquiry_id);
}
/** 회사별: 사업자등록번호로 묶음. 회사 정보·사업자등록증은 번호마다 하나 */
export async function listCompanies() {
  const byCompany = new Map();
  for (const m of await listMembers()) byCompany.set(m.biz_no, [...(byCompany.get(m.biz_no) || []), m]);
  return [...byCompany].map(([biz_no, members]) => ({
    biz_no,
    company_nm: members[0].company_nm,
    company_size_cd: members[0].company_size_cd,
    cnt: members.filter(m => m.status_cd === 'ACTIVE').length,
    file: members[0].biz_file,
    edit: members[0].company_edit
  }));
}
export async function listCompanyMembers({ biz_no }) {
  return (await listMembers()).filter(m => m.biz_no === biz_no).sort((a, b) => b.member_id - a.member_id);
}
export async function getMemberDetail({ member_id }) {
  requireAdmin();
  const m = await memberWithCompany(member_id);
  if (!m) throw new BizError('회원 정보를 찾을 수 없습니다.');
  const rest = noSecret(m);
  return {
    ...rest,
    inquiry_cnt: (await rows('tb_inquiry')).filter(i => i.member_id === m.member_id).length,
    buy_cnt: (await rows('tb_application')).filter(a => a.member_id === m.member_id && a.status_cd === 'RECEIVED')
      .length
  };
}
// ---- 회원 (FR-46)
export async function listMembers() {
  requireAdmin();
  const F = await rows('tb_file'),
    edits = new Map();
  for (const c of await rows('tb_company')) edits.set(c.biz_no, await lastEdit(c));
  return (await membersWithCompany()).map(noSecret).map(m => ({
    ...m,
    biz_file: F.find(f => f.file_id === m.biz_file_id) || null,
    company_edit: edits.get(m.biz_no)
  }));
}
// 회원 정보 수정 (FR-46): 화면은 고친 항목만 보낸다. 회사 정보는 사업자등록번호마다 하나라 같은 회사 회원 모두에게 바로 보인다.
// 사업자등록번호를 바꾸면 이 회원만 그 회사로 옮긴다
const PERSON_LABEL = { member_nm: '이름', position_nm: '직책', phone_no: '휴대폰', email: '이메일' };
export async function saveMember(input) {
  const s = requireAdmin();
  const cur = await memberWithCompany(input.member_id);
  if (!cur) throw new BizError('회원 정보를 찾을 수 없습니다.');
  if (cur.status_cd === 'WITHDRAWN') throw new BizError('탈퇴한 회원의 정보는 수정할 수 없습니다.');
  const blank = ['member_nm', 'email'].find(k => k in input && !String(input[k] || '').trim());
  if (blank) throw new BizError(PERSON_LABEL[blank] + '을(를) 입력해 주세요.');
  const company = await saveMemberCompany(cur, input, await adminEditor(s));
  const changed = await savePerson(cur, input);
  return { ok: true, changed: [...changed, ...company.changed], synced: company.synced };
}
async function savePerson(cur, input) {
  const keys = Object.keys(PERSON_LABEL).filter(
    k => k in input && String(input[k] ?? '').trim() !== String(cur[k] ?? '')
  );
  if (!keys.length) return [];
  await mutate(
    'tb_member',
    r => {
      const x = r.find(y => y.member_id === cur.member_id);
      keys.forEach(k => (x[k] = String(input[k] ?? '').trim()));
    },
    'admin member save'
  );
  const changed = keys.map(k => PERSON_LABEL[k]);
  await audit('UPDATE', '회원 ' + cur.member_id + ': ' + changed.join(', '));
  return changed;
}
// synced = 회사 정보가 함께 바뀐 같은 회사의 다른 정상 회원 수
async function saveMemberCompany(cur, input, editor) {
  const bizNo = String(input.biz_no ?? cur.biz_no).trim(),
    moved = bizNo !== cur.biz_no;
  let fields = Object.fromEntries(COMPANY_KEYS.filter(k => k in input).map(k => [k, input[k]]));
  if (moved) {
    await checkBizNo({ biz_no: bizNo });
    if (!(await findCompany(bizNo))) fields = { ...companyFields(cur), ...fields };
  }
  const file = input.biz_file ? await storeFile(input.biz_file, 'doc') : null;
  const changed = file || Object.keys(fields).length ? await saveCompany({ biz_no: bizNo, fields, file, editor }) : [];
  if (moved) await moveMember(cur, bizNo, editor);
  const mates = (await rows('tb_member')).filter(
    m => m.biz_no === bizNo && m.status_cd === 'ACTIVE' && m.member_id !== cur.member_id
  );
  return { changed: moved ? ['사업자등록번호', ...changed] : changed, synced: changed.length ? mates.length : 0 };
}
// 회원 임시 비밀번호 발행 (FR-46, 비상용): 모든 관리자. 등록된 이메일로만 보내고 잠금도 푼다. 기록의 비밀번호는 가림
// 계정 도용 방지: 관리자가 이메일을 바꾼 지 24시간이 안 됐으면 본부장·팀장만. 바꾼 때는 감사로그(saveMember 가 남긴 '회원 N: …이메일…')로 확인
export async function issueMemberTempPassword({ member_id }) {
  const s = requireAdmin();
  const m = (await rows('tb_member')).find(x => x.member_id === +member_id);
  if (!m) throw new BizError('회원 정보를 찾을 수 없습니다.');
  if (m.status_cd === 'WITHDRAWN') throw new BizError('탈퇴한 회원에게는 임시 비밀번호를 보낼 수 없습니다.');
  if (!canLead(s.role)) {
    if (await emailJustChanged(m.member_id))
      throw new BizError(
        '이메일을 바꾼 지 24시간이 지나지 않아 본부장·팀장만 임시 비밀번호를 보낼 수 있습니다.',
        'FORBIDDEN'
      );
  }
  const temp = tempPassword(),
    h = await hashTemp(temp),
    locked = m.status_cd === 'LOCKED';
  await mutate(
    'tb_member',
    r => {
      const x = r.find(y => y.member_id === m.member_id);
      x.pwd_hash = h;
      x.fail_cnt = 0;
      if (x.status_cd === 'LOCKED') x.status_cd = 'ACTIVE';
    },
    'member temp pwd'
  );
  await mail('TEMP_PWD', m.email, '[LOAHUB] 관리자 발급 임시 비밀번호 안내', issuedTempMail(m.login_id, temp), temp);
  await audit('UPDATE', '회원 ' + m.member_id + ' 임시비번발행' + (locked ? ' · 잠금 해제' : ''));
  return { sent: true, email: m.email, unlocked: locked, test_temp: temp };
}
// ---- 메일·감사로그 (FR-50, FR-55)
// 수신메일 (FR-50): 요청자 이름을 붙이고 업무 메일(BIZ)·시스템 메일(SYS)로 나눈다. 요청자 정보는 id만 저장하고 이름은 여기서 붙임(개인정보 중복 저장 안 함)
// 12-21: 화면이 둘로 나뉨 — group 'BIZ' = 업무메일 이력(SCR-A-09), 'SYS' = 시스템 메일(SCR-A-09-1), 없으면 전체
export async function listMails({ group } = {}) {
  requireAdmin();
  const [L, M, AD] = await Promise.all(['tb_mail_log', 'tb_member', 'tb_admin'].map(rows));
  return L.slice()
    .reverse()
    .map(l => {
      const sys = SYSTEM_MAIL.includes(l.mail_kind_cd);
      const t = l.req_type_cd || (sys ? 'SYSTEM' : '');
      const m = t === 'MEMBER' && byId(M, 'member_id', l.req_id),
        a = t === 'ADMIN' && byId(AD, 'admin_id', l.req_id);
      const req_nm =
        t === 'SYSTEM'
          ? 'LOAHUB 시스템'
          : m
            ? (m.company_nm ? m.company_nm + ' ' : '') + m.member_nm
            : a
              ? a.admin_nm + ' (관리자)'
              : '-';
      return {
        ...l,
        req_type_cd: t,
        req_nm,
        group_cd: sys ? 'SYS' : 'BIZ',
        send_status_cd: 'RECORDED',
        fail_reason: null
      }; // 테스트 사이트는 보내지 않고 기록만
    })
    .filter(l => !group || l.group_cd === group);
}
export async function listAudit() {
  requireAdmin();
  return (await rows('tb_audit_log')).slice().reverse();
}
export async function logMenu({ menu }) {
  const s = session();
  if (s && s.type === 'ADMIN') await audit('MENU', menu);
  return { ok: true };
}
// ---- 관리자 계정 (FR-51)
export async function listAdmins() {
  requireAdmin();
  return (await rows('tb_admin')).map(noSecret);
}
// 대표 메일은 여럿이 함께 보므로 인증코드를 받는 관리자 계정에 쓸 수 없다 (FR-50)
async function requirePersonalEmail(email) {
  const seller = (await rows('tb_seller'))[0] || {};
  if (String(email).trim().toLowerCase() === String(seller.email || '').toLowerCase())
    throw new BizError('대표 이메일은 관리자 계정에 쓸 수 없습니다. 본인만 보는 회사 메일을 입력해 주세요.');
}
// 시스템관리자 계정은 시스템관리자만 만들고 고친다 (FR-51)
function requireSystemFor(...roles) {
  if (roles.includes('SYSTEM')) requireSystem();
}
function requireRoleChange(s, before, role) {
  requireSystemFor(before.role_cd, role);
  if (role && role !== before.role_cd && before.admin_id === s.id)
    throw new BizError('본인의 권한은 바꿀 수 없습니다.');
}
export async function saveAdmin(input) {
  const s = requireAdmin(true);
  requireSystemFor(input.role_cd);
  if (!input.admin_nm || !input.email || !input.login_id) throw new BizError('아이디·이름·이메일을 입력해 주세요.');
  await requirePersonalEmail(input.email);
  const all = await rows('tb_admin');
  if (all.some(a => a.login_id === input.login_id && a.admin_id !== +input.admin_id))
    throw new BizError('이미 사용 중인 아이디입니다.');
  if (input.password && !pwOk(input.password, input.login_id))
    throw new BizError('비밀번호는 영문·숫자·특수문자를 넣어 8~20자로 입력해 주세요. (공백·아이디 사용 불가)');
  const before = all.find(a => a.admin_id === +input.admin_id);
  if (before) requireRoleChange(s, before, input.role_cd);
  const pwd = input.password ? await hashPwd(input.password) : null;
  let id = +input.admin_id || null,
    stChg = null;
  await mutate(
    'tb_admin',
    (r, nextId) => {
      let x = id && r.find(a => a.admin_id === id);
      if (!x) {
        if (!pwd) throw new BizError('새 계정의 초기 비밀번호를 입력해 주세요.');
        id = nextId();
        x = { admin_id: id, fail_cnt: 0, last_login_dt: null, reg_dt: now(), upd_dt: null, status_cd: 'ACTIVE' };
        r.push(x);
      } else if (input.status_cd && input.status_cd !== x.status_cd) {
        // 수정 창의 상태: 잠금 / 사용(잠금 해제) (FR-51, 12-20)
        if (input.status_cd === 'LOCKED' && x.admin_id === s.id) throw new BizError('본인 계정은 잠글 수 없습니다.');
        if (!['ACTIVE', 'LOCKED'].includes(input.status_cd)) throw new BizError('상태를 선택해 주세요.');
        stChg = input.status_cd;
        x.status_cd = input.status_cd;
        x.fail_cnt = 0;
      }
      if (!teamOk(input.dept_nm, x.dept_nm)) throw new BizError(TEAM_GUIDE);
      x.upd_dt = now();
      Object.assign(x, {
        login_id: input.login_id,
        admin_nm: input.admin_nm,
        position_nm: input.position_nm || '',
        dept_nm: input.dept_nm || '',
        role_cd: input.role_cd || x.role_cd || 'STAFF',
        tel_no: input.tel_no || '',
        email: input.email
      });
      if (pwd) x.pwd_hash = pwd;
    },
    'admin save'
  );
  await audit(
    input.admin_id ? 'UPDATE' : 'CREATE',
    '관리자 계정 ' + input.admin_nm + (stChg ? (stChg === 'LOCKED' ? ' · 잠금' : ' · 잠금 해제') : '')
  );
  return { admin_id: id };
}
export async function deleteAdmin({ admin_id }) {
  const s = requireAdmin(true);
  if (+admin_id === s.id) throw new BizError('본인 계정은 삭제할 수 없습니다.');
  let nm;
  await mutate(
    'tb_admin',
    r => {
      const i = r.findIndex(a => a.admin_id === +admin_id);
      requireSystemFor(r[i].role_cd);
      nm = r[i].admin_nm;
      r.splice(i, 1);
    },
    'admin delete'
  );
  await audit('DELETE', '관리자 계정 ' + nm);
  return { ok: true };
}
export async function unlockAdmin({ admin_id }) {
  requireAdmin(true);
  let nm;
  await mutate(
    'tb_admin',
    r => {
      const x = r.find(a => a.admin_id === +admin_id);
      requireSystemFor(x.role_cd);
      x.status_cd = 'ACTIVE';
      x.fail_cnt = 0;
      x.upd_dt = now();
      nm = x.admin_nm;
    },
    'admin unlock'
  );
  await audit('UPDATE', '관리자 계정 잠금 해제 ' + nm);
  return { ok: true };
}
export async function findAdminId({ admin_nm, email }) {
  const eb = await bidx('tb_admin', 'email', email);
  const a = (await rows('tb_admin')).find(x => x.email_bidx === eb && x.admin_nm === String(admin_nm || '').trim());
  if (a) await mail('FIND_ID', email, '[LOAHUB] 관리자 아이디 안내', adminIdMail(a.login_id));
  return { sent: true, test_login_id: a ? a.login_id : null };
}
export async function resetAdminPassword({ login_id, email }) {
  const eb = await bidx('tb_admin', 'email', email);
  const a = (await rows('tb_admin')).find(x => x.login_id === String(login_id || '').trim() && x.email_bidx === eb);
  let t = null;
  if (a) {
    t = tempPassword();
    const h = await hashTemp(t);
    await mutate(
      'tb_admin',
      r => {
        const x = r.find(y => y.admin_id === a.admin_id);
        x.pwd_hash = h;
        x.fail_cnt = 0;
        if (x.status_cd === 'LOCKED') x.status_cd = 'ACTIVE'; // 임시 비밀번호를 받으면 잠금도 풀린다 (FR-58)
        x.upd_dt = now();
      },
      'admin reset pwd'
    );
    await mail('RESET_PWD', email, '[LOAHUB] 관리자 임시 비밀번호 안내', adminTempMail(t), t);
  }
  return { sent: true, test_temp: t };
}
// ---- 판매자 이미지 (CFG-01)
export async function uploadSellerImage({ kind, file }) {
  requireAdmin(true);
  const f = await storeFile(file, 'image');
  await mutate(
    'tb_seller',
    r => {
      r[0][kind === 'seal' ? 'seal_file_id' : 'logo_file_id'] = f.file_id;
      r[0].upd_dt = now();
    },
    'seller image'
  );
  await mutate(
    'tb_seller_hist',
    (r, nextId) => {
      r.push({
        hist_id: nextId(),
        seller_id: 1,
        chg_items: kind === 'seal' ? '직인' : '로고',
        before_json: null,
        after_json: JSON.stringify({ file_id: f.file_id }),
        reg_dt: now(),
        reg_admin_id: session().id
      });
    },
    'seller hist'
  );
  await audit('UPLOAD', '판매자 ' + (kind === 'seal' ? '직인' : '로고'));
  return f;
}
// ---- 공지 (CFG-10, FR-48)
export async function listNoticesAdmin() {
  requireAdmin();
  const AD = await rows('tb_admin');
  return (await rows('tb_notice'))
    .filter(n => n.del_yn === 'N')
    .sort((a, b) => b.notice_id - a.notice_id)
    .map(n => ({ ...n, reg_admin_nm: (byId(AD, 'admin_id', n.reg_admin_id) || {}).admin_nm || '' }));
}
export async function getNoticeAdmin({ notice_id }) {
  const n = byId(await listNoticesAdmin(), 'notice_id', +notice_id),
    F = await rows('tb_file');
  const ids = String((n && n.file_ids) || '')
    .split(',')
    .filter(Boolean);
  return n && { ...n, files: ids.map(id => byId(F, 'file_id', +id)).filter(Boolean) };
}
export async function saveNotice(input) {
  const s = requireAdmin();
  if (!String(input.title || '').trim() || !String(input.content || '').trim())
    throw new BizError('제목과 내용을 입력해 주세요.');
  if (!['ALL', 'MEMBER', 'ADMIN'].includes(input.target_cd)) throw new BizError('공지를 보여 줄 곳을 골라 주세요.');
  if (
    input.popup_yn === 'Y' &&
    (!input.popup_start_dt || !input.popup_end_dt || input.popup_end_dt < input.popup_start_dt)
  )
    throw new BizError('팝업 게시 기간(시작일·종료일)을 확인해 주세요.');
  const ids = String(input.file_ids || '')
    .split(',')
    .filter(Boolean)
    .map(Number);
  for (const f of input.new_files || []) ids.push((await storeFile(f, 'attach')).file_id);
  let id = +input.notice_id || null;
  await mutate(
    'tb_notice',
    (r, nextId) => {
      let x = id && r.find(n => n.notice_id === id);
      if (!x) {
        id = nextId();
        x = { notice_id: id, del_yn: 'N', reg_dt: now(), reg_admin_id: s.id };
        r.push(x);
      }
      Object.assign(x, {
        title: input.title,
        content: input.content,
        target_cd: input.target_cd,
        kind_cd: input.target_cd === 'ADMIN' && input.kind_cd === 'PATCH' ? 'PATCH' : 'GENERAL',
        popup_yn: input.popup_yn === 'Y' ? 'Y' : 'N',
        popup_start_dt: input.popup_yn === 'Y' ? input.popup_start_dt : null,
        popup_end_dt: input.popup_yn === 'Y' ? input.popup_end_dt : null,
        file_ids: ids.join(',') || null
      });
    },
    'notice save'
  );
  await audit(input.notice_id ? 'UPDATE' : 'CREATE', '공지 ' + input.title);
  return { notice_id: id };
}
export async function deleteNotice({ notice_id }) {
  requireAdmin();
  await mutate(
    'tb_notice',
    r => {
      r.find(n => n.notice_id === +notice_id).del_yn = 'Y';
    },
    'notice delete'
  );
  await audit('DELETE', '공지 ' + notice_id);
  return { ok: true };
}
// ---- 신청서 양식 (CFG-09, FR-49)
// ---- 참조권 구매신청서 양식 (FR-49, CFG-09) ----
// 본문 = { head, b1, b3: [[종류, 문구(, {var})]...], b2c: [별지 2] 공통 문구 } — 형식: docs/dev/data-model.md
export const FORM_SECS = ['head', 'b1', 'b3'];
const BLK_TYPES = ['t', 'h', 'c', 'p'],
  ALPHA_CDS = ['none', 'nc', 'ncc', 'to', 'toc'];
const commonOf = (C, fc) => {
  const g = cd => {
    const r = C.find(x => x.form_cd === fc && x.field_cd === cd);
    try {
      return r ? JSON.parse(r.content_json) : null;
    } catch (e) {
      return null;
    }
  };
  return { foot: g('FOOT') || '', notes: g('NOTES') || [], alpha: String(g('ALPHA') || 'NONE').toLowerCase() };
};
export async function getFormsAdmin() {
  requireAdmin();
  const [F, V, FI, AD, SRC, C] = await Promise.all(
    ['tb_app_form', 'tb_app_form_version', 'tb_file', 'tb_admin', 'tb_app_form_src', 'tb_app_common_text'].map(rows)
  );
  const adm = id => (byId(AD, 'admin_id', id) || {}).admin_nm || '';
  return F.map(f => {
    return {
      ...f,
      watermark_file: byId(FI, 'file_id', f.watermark_file_id),
      common: commonOf(C, f.form_cd),
      sources: SRC.filter(x => x.form_cd === f.form_cd)
        .sort((a, b) => b.src_id - a.src_id)
        .map(x => ({
          src_id: x.src_id,
          file_nm: x.file_nm,
          reg_dt: x.reg_dt,
          reg_admin_nm: adm(x.reg_admin_id),
          file: x.file_id ? byId(FI, 'file_id', x.file_id) || null : null
        })),
      versions: V.filter(v => v.form_cd === f.form_cd)
        .sort((a, b) => b.version_no - a.version_no)
        .map(v => ({
          version_no: v.version_no,
          reg_dt: v.reg_dt,
          reg_admin_nm: adm(v.reg_admin_id),
          body: JSON.parse(v.body_json)
        }))
    };
  });
}
// 본문·공통 문구 검사 후 정리 (빈 문단 제외). 서버에서도 같은 규칙으로 검사한다
export function cleanFormBody(body, common) {
  if (!body || typeof body !== 'object') throw new BizError('본문을 확인해 주세요.');
  const out = {};
  FORM_SECS.forEach(k => {
    const list = Array.isArray(body[k]) ? body[k] : [];
    out[k] = list
      .filter(b => Array.isArray(b) && String(b[1] == null ? '' : b[1]).trim())
      .map(b => {
        if (!BLK_TYPES.includes(b[0])) throw new BizError('문단 종류를 확인해 주세요.');
        const t = String(b[1]).replace(/\r\n?/g, '\n').trim();
        if (t.length > 5000) throw new BizError('문단 하나는 5,000자까지 입력할 수 있습니다.');
        const o =
          b[2] && typeof b[2] === 'object' && /^[A-Z0-9_]{1,20}$/.test(String(b[2].var || ''))
            ? { var: b[2].var }
            : null; // 물질별 문단 표시(구조만)
        return o ? [b[0], t, o] : [b[0], t];
      });
  });
  if (!out.head.length) throw new BizError('머리말·약관에 문단을 하나 이상 입력해 주세요.');
  const c = common || {};
  const notes = (Array.isArray(c.notes) ? c.notes : []).map(x => String(x).trim()).filter(Boolean);
  const alpha = String(c.alpha || 'none').toLowerCase();
  if (!ALPHA_CDS.includes(alpha)) throw new BizError('α 안내 박스를 선택해 주세요.');
  if (String(c.foot || '').length > 1000 || notes.some(n => n.length > 2000))
    throw new BizError('[별지 2] 공통 문구가 너무 깁니다. 줄여서 입력해 주세요.');
  out.b2c = { foot: String(c.foot || '').trim(), notes, alpha };
  return out;
}
export async function saveFormVersion({ form_cd, body, common }) {
  const s = requireAdmin();
  if (!FORM_LIST.includes(form_cd)) throw new BizError('양식을 선택해 주세요.');
  const b = cleanFormBody(body, common);
  let ver;
  await mutate(
    'tb_app_form_version',
    r => {
      ver = Math.max(0, ...r.filter(v => v.form_cd === form_cd).map(v => v.version_no)) + 1;
      r.push({ form_cd, version_no: ver, body_json: JSON.stringify(b), reg_dt: now(), reg_admin_id: s.id });
    },
    'form version'
  );
  // [별지 2] 공통 문구 현재 값 (신청서를 만들 때 읽는 표)
  await mutate(
    'tb_app_common_text',
    r => {
      const put = (cd, v) => {
        const x = r.find(y => y.form_cd === form_cd && y.field_cd === cd);
        const cj = JSON.stringify(v);
        if (x) x.content_json = cj;
        else r.push({ form_cd, field_cd: cd, content_json: cj });
      };
      put('FOOT', b.b2c.foot);
      put('NOTES', b.b2c.notes);
      put('ALPHA', b.b2c.alpha.toUpperCase());
    },
    'form common text'
  );
  await mutate(
    'tb_app_form',
    r => {
      const f = r.find(x => x.form_cd === form_cd);
      f.cur_version_no = ver;
      f.upd_dt = now();
    },
    'form cur version'
  );
  await audit('UPDATE', '신청서 양식 ' + form_cd + ' v' + ver);
  return { version_no: ver };
}
// 원본(src): docx 보관만 — 자동으로 읽지 않는다. 이전 원본도 이력으로 남긴다 / 워터마크(wm): 이미지
export async function uploadFormFile({ form_cd, kind, file }) {
  const s = requireAdmin();
  if (!FORM_LIST.includes(form_cd)) throw new BizError('양식을 선택해 주세요.');
  if (kind === 'src') {
    const f = await storeFile(file, 'form');
    await mutate(
      'tb_app_form_src',
      (r, nextId) => {
        r.push({
          src_id: nextId(),
          form_cd,
          file_id: f.file_id,
          file_nm: f.file_nm,
          reg_dt: now(),
          reg_admin_id: s.id
        });
      },
      'form src'
    );
    await mutate(
      'tb_app_form',
      r => {
        r.find(x => x.form_cd === form_cd).src_file_nm = f.file_nm;
      },
      'form src name'
    );
  } else {
    const f = await storeFile(file, 'image');
    await mutate(
      'tb_app_form',
      r => {
        r.find(x => x.form_cd === form_cd).watermark_file_id = f.file_id;
      },
      'form watermark'
    );
  }
  await audit('UPLOAD', '신청서 양식 ' + form_cd + ' ' + kind);
  return { ok: true };
}
// ---- 상품 (CFG-04~08, FR-40~44, FR-62, FR-67~69)
export async function listProductsAdmin() {
  requireAdmin();
  const [P, PR, AT, AD] = await Promise.all(
    ['tb_product', 'tb_product_price', 'tb_product_app_text', 'tb_admin'].map(rows)
  );
  return P.filter(p => p.del_yn === 'N').map(p => {
    const cur = [
      ...new Set(PR.filter(r => r.product_id === p.product_id && r.price_amt != null).map(r => r.currency_cd))
    ];
    const at = AT.filter(r => r.product_id === p.product_id);
    const diff = [];
    const md = cd => (at.find(r => r.field_cd === cd) || {}).mode_cd;
    if (md('FOOT') && md('FOOT') !== 'INHERIT') diff.push('각주');
    if (md('NOTES') && md('NOTES') !== 'INHERIT') diff.push('비고');
    const prices = Object.fromEntries(
      PR.filter(r => r.product_id === p.product_id).map(r => [
        r.item_cd,
        { amt: r.price_amt == null || r.price_amt === '' ? null : Number(r.price_amt), cur: r.currency_cd }
      ])
    ); // 엑셀 항목별 가격 (FR-79, 12-21)
    return {
      ...p,
      owner_nm: (byId(AD, 'admin_id', p.owner_admin_id) || {}).admin_nm || '',
      owner_dept: (byId(AD, 'admin_id', p.owner_admin_id) || {}).dept_nm || '', // 담당팀 = 실무 담당자의 부서 (FR-41)
      quote_nm: (byId(AD, 'admin_id', p.quote_admin_id) || {}).admin_nm || '',
      currencies: cur,
      prices,
      app_diff: diff
    };
  });
}
export async function getProductAdmin({ product_id }) {
  requireAdmin();
  const p = (await rows('tb_product')).find(x => x.product_id === +product_id);
  if (!p) return null;
  return {
    ...p,
    noncarc_yn: yn(isNonCarcinogenic(p)),
    prices: (await rows('tb_product_price')).filter(r => r.product_id === p.product_id),
    app_texts: (await rows('tb_product_app_text')).filter(r => r.product_id === p.product_id)
  };
}
// 가격 변동 이력 (FR-43, 12-21): 항목(행) × 시점(열) 표. 최초 등록 가격 → 변경 시점(같은 시각·같은 사람의 저장 = 한 번)마다의 가격 → 현재
// 최초 가격 = 항목의 첫 이력의 '이전' 값(이력이 없으면 지금 가격). 상품을 새로 등록하며 넣은 가격(이전 값이 모두 없음)은 최초 등록으로 본다
export async function getPriceHistory({ product_id }) {
  requireAdmin();
  const pid = +product_id;
  const [H0, AD, IT, PR, P] = await Promise.all(
    ['tb_product_price_hist', 'tb_admin', 'tb_price_item', 'tb_product_price', 'tb_product'].map(rows)
  );
  const p = P.find(x => x.product_id === pid) || {};
  const amt = v => (v == null || v === '' ? null : Number(v));
  const H = H0.filter(h => h.product_id === pid).sort((a, b) => a.hist_id - b.hist_id);
  const anm = id => (byId(AD, 'admin_id', id) || {}).admin_nm || '';
  const itemNm = cd => {
    const it = byId(IT, 'item_cd', cd) || {};
    return (it.item_nm || cd) + (it.band_no != null ? ' ' + BANDS[it.band_no] : '');
  };
  const events = [];
  H.forEach(h => {
    const e = events[events.length - 1];
    if (e && e.at === h.reg_dt && e.admin_id === h.reg_admin_id) e.rows.push(h);
    else events.push({ at: h.reg_dt, admin_id: h.reg_admin_id, rows: [h] });
  });
  const state = {};
  IT.forEach(it => {
    const f = H.find(h => h.item_cd === it.item_cd);
    const cur = PR.find(r => r.product_id === pid && r.item_cd === it.item_cd);
    state[it.item_cd] = f
      ? { amt: amt(f.before_amt), cur: f.currency_cd }
      : { amt: cur ? amt(cur.price_amt) : null, cur: cur ? cur.currency_cd : 'KRW' };
  });
  const cols = [{ key: 'init', label: '최초 등록', at: p.reg_dt || '', admin_nm: '' }];
  const grid = {};
  const put = (k, st, changed) =>
    IT.forEach(it => {
      (grid[it.item_cd] = grid[it.item_cd] || []).push({
        ...st[it.item_cd],
        changed: changed ? changed.has(it.item_cd) : false,
        delta: changed && changed.has(it.item_cd) ? changed.get(it.item_cd) : null
      });
    });
  if (events.length && events[0].rows.every(h => amt(h.before_amt) == null)) {
    const e = events.shift();
    e.rows.forEach(h => {
      state[h.item_cd] = { amt: amt(h.after_amt), cur: h.currency_cd };
    });
    cols[0] = { ...cols[0], at: e.at, admin_nm: anm(e.admin_id) };
  }
  put('init', state, null);
  events.forEach((e, i) => {
    const ch = new Map();
    e.rows.forEach(h => {
      const prev = state[h.item_cd],
        a = amt(h.after_amt);
      state[h.item_cd] = { amt: a, cur: h.currency_cd };
      ch.set(h.item_cd, a != null && prev.amt != null && prev.cur === h.currency_cd ? a - prev.amt : null);
    }); // 통화가 바뀌면 증감 없음
    cols.push({ key: 'e' + (i + 1), label: i + 1 + '차 변경', at: e.at, admin_nm: anm(e.admin_id) });
    put('e' + (i + 1), state, ch);
  });
  cols[cols.length - 1].current = true;
  const items = IT.slice()
    .sort((a, b) => a.sort_ord - b.sort_ord)
    .filter(it => grid[it.item_cd].some(c => c.amt != null))
    .map(it => ({ item_cd: it.item_cd, item_nm: itemNm(it.item_cd), grp: it.item_grp, cells: grid[it.item_cd] }));
  const log = H.slice()
    .reverse()
    .map(h => ({
      ...h,
      before_amt: amt(h.before_amt),
      after_amt: amt(h.after_amt),
      item_nm: itemNm(h.item_cd),
      reg_admin_nm: anm(h.reg_admin_id)
    }));
  return { cols, items, log };
}
// section: PRODUCT / PRICE / QUOTE / APP / ALL
export async function saveProduct(input) {
  const { ownerChange, ...saved } = await saveProductOnly(input);
  await handOverProducts([ownerChange]);
  return saved;
}
// 실무 담당자는 본부장·팀장만 정한다 (FR-36). 실무 담당자가 새로 등록한 물질은 '지정 안 됨'으로 둔다
function requireOwnerRight(s, section, old, product) {
  if (!['ALL', 'PRODUCT'].includes(section) || canLead(s.role)) return;
  if ((+product.owner_admin_id || null) !== ((old && old.owner_admin_id) || null))
    throw new BizError(DENY.LEAD.msg, 'FORBIDDEN');
}
const FLAG_KEYS = ['noncarc_yn', 'carc_yn', 'simple_yn'];
/** 지금 저장된 구분. 예전 상품에는 비발암 칸이 없다 */
const flagsOf = p => ({
  noncarc_yn: yn(isNonCarcinogenic(p)),
  carc_yn: p.carc_yn || 'N',
  simple_yn: p.simple_yn || 'N'
});
/** 비발암과 발암은 둘 다 고를 수 있지만 하나는 골라야 한다 (FR-84). 바뀐 구분이 있는지 돌려준다 */
function checkFlags(product, old) {
  const before = flagsOf(old),
    after = { ...before, ...Object.fromEntries(FLAG_KEYS.filter(k => k in product).map(k => [k, product[k]])) };
  if (after.noncarc_yn !== 'Y' && after.carc_yn !== 'Y')
    throw new BizError('비발암물질과 발암물질 중 하나 이상을 선택해 주세요.');
  return FLAG_KEYS.some(k => after[k] !== before[k]);
}
/** 저장하는 묶음인지. section 이 ALL 이면 모든 묶음을 저장한다 */
const saves = (section, part) => section === 'ALL' || section === part;
/** 물질명·CAS 번호 검사. CAS 번호를 표준 모양으로 바꾼 상품을 돌려준다 (FR-40) */
function checkedProduct(product, all, id) {
  if (!String(product.name_ko || '').trim() || !String(product.cas_no || '').trim())
    throw new BizError('물질명과 CAS No.를 입력해 주세요.');
  const c = parseCas(product.cas_no);
  if (!c.ok) throw new BizError(CAS_ERR);
  const dup = all.find(p => normCas(p.cas_no) === c.std && p.product_id !== id && p.del_yn === 'N');
  if (dup) throw new BizError('이미 등록된 CAS 번호입니다 (' + dup.name_ko + ').');
  return { ...product, cas_no: c.std };
}
/** 금액 검사: 숫자만, 원화 전용 항목은 원화만. 쉼표를 뺀 금액으로 바꿔 둔다 */
function checkPrices(prices) {
  prices.forEach(pr => {
    const v = String(pr.price_amt ?? '')
      .replace(/,/g, '')
      .trim();
    if (v && !/^\d+$/.test(v)) throw new BizError('금액은 숫자로만 입력해 주세요.');
    if (v.length > AMOUNT_DIGITS) throw new BizError(`금액은 ${AMOUNT_DIGITS}자리까지 입력할 수 있습니다.`);
    if (isWonOnly(pr.item_cd) && pr.currency_cd !== 'KRW')
      throw new BizError('유로·달러는 시험자료 참조권에만 쓸 수 있습니다. 이 항목은 원화로만 입력해 주세요.');
    pr.price_amt = v;
  });
}
const amountOf = pr => (pr.price_amt === '' || pr.price_amt == null ? null : Number(pr.price_amt));
// 가격 입력 권한 (FR-86): 본부장·팀장. 정부생산자료·별도 시험·재작성·용도 추가·별지 26호는 실무 담당자도. 바뀐 항목만 검사
async function requirePriceRight(s, id, prices, flagsChanged) {
  if (canEditPrice(s.role, 'LEAD')) return;
  const PR = await rows('tb_product_price'),
    IT = await rows('tb_price_item');
  const denied = (prices || []).some(pr => {
    const x = PR.find(y => y.product_id === id && y.item_cd === pr.item_cd),
      amt = amountOf(pr);
    const same = x ? x.price_amt === amt && (amt == null || x.currency_cd === pr.currency_cd) : amt == null;
    return !same && !canEditPrice(s.role, (byId(IT, 'item_cd', pr.item_cd) || {}).edit_cd);
  });
  if (denied || flagsChanged) throw new BizError(DENY.LEAD.msg, 'FORBIDDEN');
}
const productCols = product => ({
  name_ko: product.name_ko.trim(),
  name_en: product.name_en || '',
  cas_no: product.cas_no.trim(),
  ke_no: product.ke_no || '',
  max_band: +product.max_band,
  sale_yn: product.sale_yn,
  kcia_yn: product.kcia_yn,
  owner_admin_id: +product.owner_admin_id || null,
  ...('quote_admin_id' in product ? { quote_admin_id: +product.quote_admin_id } : {}) // 견적 담당자도 ① 상품에서 고른다 (FR-41)
});
const NOTE_KINDS = [
  ['quote_note', 'quote_note_mode_cd', '후발등록'],
  ['quote_note_chg', 'quote_note_chg_mode_cd', '변경등록']
];
/** 견적서 비고 (FR-85): INHERIT 공통 비고 + 이 물질의 문구, CUSTOM 이 문구만, HIDE 넣지 않음. 방식을 보내지 않는 엑셀 일괄 등록의 문구는 공통 비고에 더한다 */
function quoteNoteCols(product, saved) {
  if ('quote_note_mode_cd' in product) {
    const cols = { note_same_yn: 'N' };
    for (const [key, modeKey, name] of NOTE_KINDS) {
      const mode = product[modeKey],
        note = mode === 'HIDE' ? '' : String(product[key] || '').trim();
      if (!['INHERIT', 'CUSTOM', 'HIDE'].includes(mode))
        throw new BizError('견적서 비고를 공통 + 개별, 직접 입력만, 표시 안 함 중에서 골라 주세요.');
      if (mode === 'CUSTOM' && !note)
        throw new BizError(
          `견적서 비고(${name})의 직접 입력 문구를 적어 주세요. 비고를 넣지 않으려면 '표시 안 함'을 골라 주세요.`
        );
      Object.assign(cols, { [key]: note, [modeKey]: mode });
    }
    return cols;
  }
  const cols = {
    quote_note: product.quote_note || '',
    quote_note_chg: ('quote_note_chg' in product ? product.quote_note_chg : saved.quote_note_chg) || '',
    note_same_yn: ('note_same_yn' in product ? product.note_same_yn : saved.note_same_yn) === 'Y' ? 'Y' : 'N'
  };
  if (cols.note_same_yn === 'Y') cols.quote_note_chg = cols.quote_note; // 후발등록 내용을 복사해 둔다
  for (const [key, modeKey] of NOTE_KINDS)
    cols[modeKey] = cols[key] === (saved[key] || '') ? saved[modeKey] || 'INHERIT' : 'INHERIT'; // 문구가 그대로면 고른 방식도 그대로
  return cols;
}
const quoteCols = (product, saved) => ({
  ...quoteNoteCols(product, saved),
  ...('keco_note' in product ? { keco_note: product.keco_note == null ? null : String(product.keco_note).trim() } : {}), // null 기본 문구, 빈 글자는 넣지 않음
  ...('alpha_yn' in product ? { alpha_yn: yn(product.alpha_yn !== 'N') } : {})
});
/** 상품 줄을 고치거나 새로 만들고 상품 번호를 돌려준다 */
function writeProduct(s, section, id, product, flagsChanged) {
  return mutate(
    'tb_product',
    (r, nextId) => {
      let x = id && r.find(p => p.product_id === id);
      if (!x) {
        x = {
          product_id: nextId(),
          status_cd: 'ON_SALE',
          del_yn: 'N',
          reg_dt: now(),
          quote_admin_id: 1,
          quote_note: ''
        };
        Object.assign(x, {
          noncarc_yn: 'Y',
          carc_yn: 'N',
          simple_yn: 'N',
          keco_note: null,
          alpha_yn: 'Y',
          quote_note_chg: '',
          note_same_yn: 'N',
          quote_note_mode_cd: 'INHERIT',
          quote_note_chg_mode_cd: 'INHERIT'
        });
        r.push(x);
      }
      if (saves(section, 'PRODUCT')) Object.assign(x, productCols(product));
      if (saves(section, 'QUOTE')) Object.assign(x, quoteCols(product, x));
      if (flagsChanged) FLAG_KEYS.forEach(k => k in product && (x[k] = yn(product[k] === 'Y')));
      x.upd_dt = now();
      x.upd_admin_id = s.id;
      return x.product_id;
    },
    'product save ' + section
  );
}
/** 환율이 아직 없으면 통화가 다른 가격은 견주지 않는다 */
const rateOrNone = () => loadFx().catch(() => ({}));
/** 높은 톤수가 낮은 톤수보다 싸면 저장하지 않는다 (FR-43). 실무 담당자는 고칠 수 있는 정부생산자료만 본다 */
async function requirePriceOrder(s, prices) {
  const sent = Object.fromEntries(prices.map(p => [p.item_cd, { ...p, price_amt: amountOf(p) }])),
    wrong = priceOrderErrors(sent, await rateOrNone()).filter(x => canLead(s.role) || x.kind === 'G');
  if (wrong.length) throw new BizError('톤수가 높은 구간의 가격이 더 쌉니다. ' + wrong.map(x => x.msg).join(' '));
}
/** 바뀐 금액만 고치고, 바뀐 것마다 가격 변동 이력을 남긴다 */
async function writePrices(s, id, prices) {
  const hist = await mutate(
    'tb_product_price',
    r => {
      const changed = [];
      prices.forEach(pr => {
        let x = r.find(y => y.product_id === id && y.item_cd === pr.item_cd);
        const amt = amountOf(pr);
        if (!x) {
          x = { product_id: id, item_cd: pr.item_cd, currency_cd: pr.currency_cd, price_amt: null };
          r.push(x);
        }
        if (x.price_amt === amt && x.currency_cd === pr.currency_cd) return;
        changed.push({ item_cd: pr.item_cd, currency_cd: pr.currency_cd, before_amt: x.price_amt, after_amt: amt });
        x.price_amt = amt;
        x.currency_cd = pr.currency_cd;
      });
      return changed;
    },
    'price save'
  );
  if (!hist.length) return;
  await mutate(
    'tb_product_price_hist',
    (r, nextId) => {
      hist.forEach(h => r.push({ hist_id: nextId(), product_id: id, ...h, reg_dt: now(), reg_admin_id: s.id }));
    },
    'price hist'
  );
}
/** 신청서 문구: 이 상품의 것을 모두 지우고 새로 넣는다 */
const writeAppTexts = (id, texts) =>
  mutate(
    'tb_product_app_text',
    r => {
      for (let i = r.length - 1; i >= 0; i--) if (r[i].product_id === id) r.splice(i, 1);
      texts.forEach(t =>
        r.push({ product_id: id, field_cd: t.field_cd, mode_cd: t.mode_cd, content_json: t.content_json })
      );
    },
    'app text save'
  );
// 담당자가 바뀐 것은 돌려주기만 한다. 엑셀 일괄 등록은 모아서 한 번에 알린다
async function saveProductOnly({ section = 'ALL', product: input, prices, app_texts }) {
  const s = requireAdmin();
  const all = await rows('tb_product');
  const oldId = +input.product_id || null,
    old = all.find(p => p.product_id === oldId) || {},
    ownerBefore = old.owner_admin_id || null;
  const product = saves(section, 'PRODUCT') ? checkedProduct(input, all, oldId) : input;
  if (saves(section, 'PRODUCT')) await requireListedNumbers(product, old);
  requireOwnerRight(s, section, old, product);
  if (!oldId && !saves(section, 'PRODUCT')) throw new BizError('먼저 상품 정보를 저장해 주세요.');
  if (prices) checkPrices(prices);
  const savePrice = saves(section, 'PRICE');
  const flagsChanged = savePrice && checkFlags(product, old);
  if (savePrice) await requirePriceRight(s, oldId, prices, flagsChanged);
  if (savePrice && prices) await requirePriceOrder(s, prices);
  const id = await writeProduct(s, section, oldId, product, flagsChanged);
  if (savePrice && prices) await writePrices(s, id, prices);
  if (saves(section, 'APP') && app_texts) await writeAppTexts(id, app_texts);
  const saved = (await rows('tb_product')).find(p => p.product_id === id);
  await audit(product.product_id ? 'UPDATE' : 'CREATE', `상품 ${saved.name_ko} (CAS ${saved.cas_no}) (${section})`);
  return { product_id: id, ownerChange: { product: saved, before: ownerBefore, after: saved.owner_admin_id } };
}
export async function setProductStatus({ product_id, status_cd }) {
  requireAdmin();
  await mutate(
    'tb_product',
    r => {
      const x = r.find(p => p.product_id === +product_id);
      x.status_cd = status_cd;
      x.upd_dt = now();
    },
    'product status'
  );
  await audit('UPDATE', '상품 ' + product_id + ' ' + status_cd);
  return { ok: true };
}
export async function deleteProduct({ product_id }) {
  requireAdmin();
  await mutate(
    'tb_product',
    r => {
      const x = r.find(p => p.product_id === +product_id);
      x.del_yn = 'Y';
      x.upd_dt = now();
    },
    'product delete'
  );
  await audit('DELETE', '상품 ' + product_id);
  return { ok: true };
}
// 엑셀 일괄 등록 (FR-40, FR-42): items = [{cas_no, name_ko, name_en, ke_no, max_band, sale_yn, kcia_yn, owner_login, quote_login, quote_note, note_same_yn, quote_note_chg, carc_yn, simple_yn, prices:{ITEM:[amt,cur]}}]
// 2026-12-21: 견적 담당자·견적서 비고 추가, 칸마다 검사해 '오류' 줄로 보여 준다(오류 줄은 빼고 등록, 12-26). 견적 담당자·비고를 비우면 갱신은 기존 값, 신규는 기본값
// 줄마다 kind(신규·갱신·오류), err(오류 이유), warns(등록자가 볼 것)를 붙인다. 규칙은 domain/productImport.js
// earlier_cas: 나눠 보낼 때 앞 묶음에 있던 CAS 번호(묶음이 달라도 엑셀 안의 중복을 찾는다)
export async function previewImport({ items, earlier_cas = [] }) {
  requireAdmin(true); // 일괄 등록은 본부장·팀장만 (FR-86)
  const lookup = await importLookup(),
    fx = await rateOrNone(),
    book = await openSubstanceBook(), // 기존화학물질 목록 (FR-90)
    seen = new Set(
      earlier_cas
        .map(parseCas)
        .filter(c => c.ok)
        .map(c => c.std)
    );
  return items.map(item => {
    const cas = parseCas(item.cas_no),
      product = cas.ok ? lookup.products.get(cas.std) : null,
      saved = product && savedProduct(product, lookup),
      row = { ...item };
    for (const key of ['sale_yn', 'kcia_yn', ...Object.keys(OPTIONAL_FLAGS)])
      row[key] = String(item[key] || '').toUpperCase();
    row.errors = [
      ...importErrors(row, saved, Object.keys(lookup.adminNames), lookup.itemNames, fx),
      ...substanceErrors(row, book)
    ];
    if (cas.ok && seen.has(cas.std))
      row.errors.push({ check: 'DUP', cell: 'cas_no', text: '같은 CAS No.가 엑셀에 두 번 있습니다.' });
    seen.add(cas.std);
    row.warns = [...importWarnings(row, saved, lookup.itemNames), ...substanceWarnings(row, book)];
    if (row.errors.length)
      return { ...row, kind: '오류', err: row.errors.map(e => e.text).join(' / '), product_id: null };
    return {
      ...row,
      max_band: +row.max_band,
      cas_no: cas.std,
      kind: product ? '갱신' : '신규',
      product_id: product ? product.product_id : null,
      changes: saved ? importChanges(row, saved, lookup.adminNames) : []
    };
  });
}
async function importLookup() {
  const [P, AD, items, prices] = await Promise.all(
    ['tb_product', 'tb_admin', 'tb_price_item', 'tb_product_price'].map(rows)
  );
  return {
    admins: AD,
    adminNames: Object.fromEntries([
      ...AD.map(a => [a.admin_nm, a.admin_nm]),
      ...AD.map(a => [a.login_id, a.admin_nm])
    ]),
    itemNames: Object.fromEntries(items.map(x => [x.item_cd, x.item_nm])),
    products: new Map(P.filter(p => p.del_yn === 'N').map(p => [normCas(p.cas_no), p])),
    prices: Map.groupBy(prices, x => x.product_id)
  };
}
function savedProduct(p, { admins, prices }) {
  const nameOf = id => (byId(admins, 'admin_id', id) || {}).admin_nm;
  return {
    ...p,
    noncarc_yn: yn(isNonCarcinogenic(p)),
    owner_nm: nameOf(p.owner_admin_id),
    quote_nm: nameOf(p.quote_admin_id),
    prices: Object.fromEntries((prices.get(p.product_id) || []).map(x => [x.item_cd, [x.price_amt, x.currency_cd]]))
  };
}
/** 등록을 시작할 때 이력을 남긴다. 공개 테스트 사이트라 원본 엑셀은 저장하지 않는다(암호화 키도 공개, 12-26 상무) */
export async function startImport({ file, total }) {
  const s = requireAdmin(true);
  let import_id;
  await mutate(
    'tb_product_import',
    (r, nextId) => {
      import_id = nextId();
      r.push({
        import_id,
        admin_id: s.id,
        admin_nm: s.name,
        file_id: null,
        file_nm: String(file.name).slice(-200),
        total_cnt: total,
        created_cnt: 0,
        updated_cnt: 0,
        same_cnt: 0,
        reg_dt: now()
      });
    },
    'product import'
  );
  await audit('UPLOAD', `상품 엑셀 일괄 등록 ${total}건 · ${file.name}`);
  return { import_id };
}
/** 등록 이력 (FR-42) */
export async function listImports() {
  requireAdmin(true);
  return (await rows('tb_product_import'))
    .map(x => ({ ...x, failed_cnt: x.total_cnt - x.created_cnt - x.updated_cnt }))
    .sort((a, b) => b.import_id - a.import_id);
}
// 화면을 거치지 않은 요청도 막는다: 오류가 있거나 확인하지 않은 주의가 있으면 그 이유
function importBlock(it) {
  if (it.kind === '오류') return it.err;
  const left = it.warns.map(warnText).find(t => !(it.confirmed || []).includes(t));
  return left ? `확인하지 않은 주의가 있습니다(${left}). 다시 검증해 주세요.` : '';
}
// 한 묶음 등록: 실패한 줄은 건너뛰고 나머지를 저장한다. failures = [{index(묶음 안 순서), err}]
export async function commitImport({ import_id, items }) {
  requireAdmin(true);
  const AD = await rows('tb_admin'),
    pv = await previewImport({ items }),
    result = { created: 0, updated: 0, same: 0, failures: [] }, // same = updated 가운데 내용이 같던 상품
    ownerChanges = [];
  for (const [index, it] of pv.entries()) {
    try {
      const block = importBlock(it);
      if (block) throw new BizError(block);
      const saved = await saveProductOnly(await importedProduct(it, AD));
      ownerChanges.push(saved.ownerChange);
      result[it.kind === '갱신' ? 'updated' : 'created']++;
      if (it.kind === '갱신' && !it.changes.length) result.same++;
    } catch (e) {
      if (!e.code) console.error(e);
      result.failures.push({ index, err: e.code ? e.message : '저장하지 못했습니다. 다시 올려 주세요.' });
    }
  }
  await handOverProducts(ownerChanges, { notify: false }); // 엑셀 등록은 담당자에게 메일을 보내지 않는다 (12-26 상무)
  await mutate(
    'tb_product_import',
    r => {
      const x = byId(r, 'import_id', import_id);
      if (!x) throw new BizError('등록 정보를 찾을 수 없습니다. 파일 업로드부터 다시 진행해 주세요.');
      x.created_cnt += result.created;
      x.updated_cnt += result.updated;
      x.same_cnt += result.same;
    },
    'product import ' + import_id
  );
  return result;
}
async function importedProduct(it, AD) {
  const who = v => v && AD.find(a => a.login_id === v || a.admin_nm === v),
    owner = who(it.owner_login),
    quoter = who(it.quote_login),
    cur = (await rows('tb_product')).find(p => p.product_id === it.product_id) || {};
  return {
    section: 'ALL',
    product: {
      product_id: it.product_id,
      name_ko: it.name_ko,
      name_en: it.name_en,
      cas_no: it.cas_no,
      ke_no: it.ke_no || cur.ke_no || '',
      max_band: it.max_band,
      sale_yn: it.sale_yn,
      kcia_yn: it.kcia_yn,
      owner_admin_id: owner ? owner.admin_id : cur.owner_admin_id || null,
      quote_admin_id: quoter ? quoter.admin_id : cur.quote_admin_id || 1,
      ...importNotes(it, cur),
      ...Object.fromEntries(FLAG_KEYS.filter(k => it[k]).map(k => [k, it[k]]))
    },
    prices: Object.entries(it.prices || {}).map(([item_cd, [price_amt, currency]]) => ({
      item_cd,
      price_amt,
      currency_cd: currency || 'KRW'
    }))
  };
}
// 신청서 미리보기용 데이터 (FR-68)
export async function adminDocData() {
  requireAdmin();
  return loadDocData({});
}

// ---- 관리자 내 정보 (SCR-A-16, 2026-12-20): 본인 정보 보기·고치기, 비밀번호 변경. 아이디·권한·상태는 바꿀 수 없음(관리자 계정에서)
export async function getMyAdmin() {
  const s = requireAdmin();
  const a = (await rows('tb_admin')).find(x => x.admin_id === s.id);
  const { pwd_hash, email_bidx, fail_cnt, ...rest } = a;
  return rest;
}
export async function updateMyAdmin(input) {
  const s = requireAdmin();
  const a = (await rows('tb_admin')).find(x => x.admin_id === s.id);
  const v = k => String(input[k] ?? '').trim();
  if (!v('admin_nm') || !v('email')) throw new BizError('이름과 이메일을 입력해 주세요.');
  if (!isEmail(v('email'))) throw new BizError('이메일 주소를 정확히 입력해 주세요.');
  await requirePersonalEmail(v('email'));
  if (!teamOk(v('dept_nm'), a.dept_nm)) throw new BizError(TEAM_GUIDE);
  const mailChg = v('email').toLowerCase() !== String(a.email).toLowerCase();
  if (mailChg)
    await requireCurrentPassword(s, input.current, a.pwd_hash, '이메일을 바꾸려면 현재 비밀번호를 입력해 주세요.');
  if (mailChg) {
    const eb = await bidx('tb_admin', 'email', v('email'));
    if ((await rows('tb_admin')).some(x => x.admin_id !== s.id && x.email_bidx === eb))
      throw new BizError('다른 관리자가 쓰는 이메일입니다.');
  }
  await mutate(
    'tb_admin',
    r => {
      const x = r.find(y => y.admin_id === s.id);
      Object.assign(x, {
        admin_nm: v('admin_nm'),
        position_nm: v('position_nm'),
        dept_nm: v('dept_nm'),
        tel_no: v('tel_no'),
        email: v('email'),
        upd_dt: now()
      });
    },
    'my admin ' + s.id
  );
  setSession({ ...s, name: v('admin_nm') });
  await audit('UPDATE', '관리자 내 정보' + (mailChg ? ' · 이메일 변경' : ''));
  return { ok: true };
}
export async function changeAdminPassword({ current, password }) {
  const s = requireForPassword('ADMIN');
  const a = (await rows('tb_admin')).find(x => x.admin_id === s.id);
  if (!s.pw_change) await requireCurrentPassword(s, current, a.pwd_hash);
  if (!pwOk(password, a.login_id))
    throw new BizError('비밀번호는 영문·숫자·특수문자를 넣어 8~20자로 입력해 주세요. (공백·아이디 사용 불가)');
  await requireNotTemp(s, password, a.pwd_hash);
  const h = await hashPwd(password);
  await mutate(
    'tb_admin',
    r => {
      const x = r.find(y => y.admin_id === s.id);
      x.pwd_hash = h;
      x.upd_dt = now();
    },
    'my admin pwd'
  );
  finishPasswordChange(s);
  await audit('UPDATE', '관리자 비밀번호 변경');
  return { ok: true };
}
