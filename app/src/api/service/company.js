// 회사 정보 (tb_company): 사업자등록번호마다 한 줄. 회원·관리자 누가 고쳐도 이 한 줄이 바뀐다 (FR-10, FR-46, FR-88)
import { rows, mutate, now } from '../store/db';
import { BizError, audit } from './common';
import { SIZE_NM } from '@/domain/format';
import { COMPANY_KEYS, COMPANY_LABEL, COMPANY_REQUIRED, companyDiff, diffText } from '@/domain/company';

export const findCompany = async biz_no => (await rows('tb_company')).find(c => c.biz_no === biz_no) || null;
export const companyFields = c => Object.fromEntries(COMPANY_KEYS.map(k => [k, (c && c[k]) || '']));

// 회원 + 소속 회사 정보 (운영: JOIN tb_company)
export async function membersWithCompany() {
  const [M, C] = await Promise.all(['tb_member', 'tb_company'].map(rows));
  const byBizNo = new Map(C.map(c => [c.biz_no, c]));
  return M.map(m => {
    const c = byBizNo.get(m.biz_no);
    return {
      ...m,
      ...companyFields(c),
      biz_file_id: c ? c.biz_file_id : null,
      biz_file_login_id: (c && c.biz_file_login_id) || null
    };
  });
}
export const memberWithCompany = async id => (await membersWithCompany()).find(m => m.member_id === +id) || null;

// 마지막으로 고친 사람. 이름은 저장하지 않고 아이디로 찾는다(탈퇴하면 '탈퇴회원'으로 보임)
export async function lastEdit(c) {
  const isAdmin = c.upd_type_cd === 'ADMIN',
    people = await rows(isAdmin ? 'tb_admin' : 'tb_member'),
    p = people.find(x => x.login_id === c.upd_login_id);
  return { dt: c.upd_dt, company_nm: c.upd_company_nm, name: p ? (isAdmin ? p.admin_nm : p.member_nm) : '' };
}

function checkFields(fields, isNew) {
  const blank = COMPANY_REQUIRED.find(k => (isNew || k in fields) && !String(fields[k] ?? '').trim());
  if (blank) throw new BizError(COMPANY_LABEL[blank] + '을(를) 입력해 주세요.');
  if ('company_size_cd' in fields && !SIZE_NM[fields.company_size_cd]) throw new BizError('기업 구분을 선택해 주세요.');
}

/**
 * 회사 정보 저장. fields = 고친 항목만, file = 새 사업자등록증, editor = {type, login_id, name, company_nm}
 * 바뀐 항목이 있으면 마지막 고친 사람·일시를 바꾸고 감사로그에 전후를 남긴다. 돌려주는 값 = 바뀐 항목 이름
 */
export async function saveCompany({ biz_no, fields, file = null, editor }) {
  const isNew = !(await findCompany(biz_no));
  checkFields(fields, isNew);
  const files = file ? await rows('tb_file') : [];
  let diff = [];
  await mutate(
    'tb_company',
    r => {
      let c = r.find(x => x.biz_no === biz_no);
      if (!c) {
        c = { biz_no, ...companyFields(null), biz_file_id: null, biz_file_login_id: null, reg_dt: now() };
        r.push(c);
      }
      diff = companyDiff(c, fields);
      COMPANY_KEYS.filter(k => k in fields).forEach(k => (c[k] = String(fields[k] ?? '').trim()));
      if (file) {
        const old = files.find(f => f.file_id === c.biz_file_id);
        diff.push({ label: '사업자등록증', before: old ? old.file_nm : '없음', after: file.file_nm });
        c.biz_file_id = file.file_id;
        c.biz_file_login_id = editor.type === 'MEMBER' ? editor.login_id : null; // 올린 회원과 관리자만 연다 (FR-10)
      }
      if (diff.length)
        Object.assign(c, {
          upd_dt: now(),
          upd_type_cd: editor.type,
          upd_login_id: editor.login_id,
          upd_company_nm: editor.company_nm
        });
    },
    'company ' + biz_no
  );
  if (diff.length)
    await auditEdit(isNew ? 'CREATE' : 'UPDATE', `회사 정보 ${biz_no}${isNew ? ' 등록' : ''}`, diff, editor);
  return diff.map(d => d.label);
}

// 고치기 전후와 고친 사람(소속회사·이름)을 함께 남기는 감사로그 (FR-55)
export function auditEdit(action, target, diff, editor) {
  return audit(action, target, 'OK', editor, {
    actor_company_nm: editor.company_nm,
    actor_nm: editor.name,
    detail: diffText(diff)
  });
}
export const adminEditor = async s => ({
  type: 'ADMIN',
  login_id: s.login_id,
  name: s.name,
  company_nm: ((await rows('tb_seller'))[0] || {}).corp_nm || ''
});
