// 회사 정보는 사업자등록번호마다 하나 (FR-10, FR-46, FR-88, 12-24)
import { describe, it, expect, beforeEach, vi } from 'vitest';
const store = vi.hoisted(() => ({}));
const logs = vi.hoisted(() => []);
const session = vi.hoisted(() => ({ type: 'MEMBER', id: 2, login_id: 'user2' }));
vi.mock('../store/db', async original => ({
  ...(await original()),
  rows: async name => structuredClone(store[name] || []),
  mutate: async (name, change) => change(store[name], () => 99)
}));
vi.mock('./common', async original => ({
  ...(await original()),
  requireAdmin: () => ({ id: 1, login_id: 'lead', name: '이본부', role: 'LEAD' }),
  requireMember: () => session,
  setSession: () => {},
  audit: async (action, target, result, actor, extra) => logs.push({ action, target, ...extra })
}));
vi.mock('./files', () => ({ storeFile: async f => ({ file_id: 50, file_nm: f.name }) }));
import { saveMember } from './admin';
import { checkBizNo, updateMyInfo } from './member';
import { membersWithCompany } from './company';
const A = '123-45-67890',
  B = '119-81-34254',
  NEW = '999-88-77774';
const member = (member_id, biz_no) => ({
  member_id,
  biz_no,
  login_id: 'user' + member_id,
  status_cd: 'ACTIVE',
  member_nm: '홍길' + member_id,
  phone_no: '010-0000-0000',
  email: 'a@example.com'
});
const company = (biz_no, company_nm) => ({
  biz_no,
  company_nm,
  ceo_nm: '김대표',
  company_size_cd: 'MEDIUM',
  zip_cd: '06631',
  addr1: '서울',
  addr2: '',
  company_tel_no: '',
  homepage_url: '',
  biz_file_id: 1,
  upd_dt: '2026-12-20T10:00:00',
  upd_type_cd: 'MEMBER',
  upd_login_id: 'user1',
  upd_company_nm: company_nm
});
const find = async id => (await membersWithCompany()).find(m => m.member_id === id);
const co = no => store.tb_company.find(c => c.biz_no === no);
beforeEach(() => {
  logs.length = 0;
  Object.assign(store, {
    tb_member: [member(1, A), member(2, A), member(3, B)],
    tb_company: [company(A, '가회사'), company(B, '나회사')],
    tb_file: [{ file_id: 1, file_nm: 'old.pdf', reg_dt: '2026-12-18T00:00:00' }],
    tb_admin: [{ login_id: 'lead', admin_nm: '이본부' }],
    tb_seller: [{ corp_nm: '판매사' }]
  });
});
describe('회사 정보 하나로 관리', () => {
  it('회원이 고치면 같은 회사 모두에게 보이고 다른 회사는 그대로', async () => {
    await updateMyInfo({ ceo_nm: '박대표' });
    expect((await find(1)).ceo_nm).toBe('박대표');
    expect((await find(3)).ceo_nm).toBe('김대표');
  });
  it('감사로그에 전후·소속회사·이름을 남김', async () => {
    await updateMyInfo({ ceo_nm: '박대표', company_size_cd: 'SMALL' });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ actor_company_nm: '가회사', actor_nm: '홍길2' });
    expect(logs[0].detail).toBe('대표자: 김대표 → 박대표\n기업 구분: 중소기업(중기업) → 중소기업(소기업)');
  });
  it('가입 확인은 최종 갱신일·회사·가린 이름을 돌려줌', async () => {
    await updateMyInfo({ addr1: '부산' });
    const r = await checkBizNo({ biz_no: A });
    expect(r.company.addr1).toBe('부산');
    expect(r.last).toMatchObject({ company_nm: '가회사', name: '홍*2' });
    expect(JSON.stringify(r)).not.toContain('홍길2');
  });
  it('고친 항목이 없으면 마지막 고친 사람도 그대로', async () => {
    await updateMyInfo({ ceo_nm: '김대표' });
    expect(co(A).upd_login_id).toBe('user1');
    expect(logs).toHaveLength(0);
  });
  it('필수 항목을 비우면 저장하지 않음', async () => {
    await expect(updateMyInfo({ company_nm: ' ' })).rejects.toThrow('업체명');
    expect(co(A).company_nm).toBe('가회사');
  });
  it('관리자가 고치면 반영된 다른 회원 수를 알려 주고 관리자 이름으로 기록', async () => {
    const r = await saveMember({ member_id: 1, ceo_nm: '이대표' });
    expect(r).toMatchObject({ changed: ['대표자'], synced: 1 });
    expect(logs[0]).toMatchObject({ actor_company_nm: '판매사', actor_nm: '이본부' });
  });
  it('관리자가 휴대폰만 고치면 회사 정보는 그대로', async () => {
    const r = await saveMember({ member_id: 1, phone_no: '010-1111-2222' });
    expect(r).toMatchObject({ changed: ['휴대폰'], synced: 0 });
  });
});
describe('회사 옮김 (사업자등록번호 변경)', () => {
  it('이미 등록된 회사로: 합류만 하고 그 회사 정보는 덮어쓰지 않음', async () => {
    await updateMyInfo({ biz_no: B });
    expect(await find(2)).toMatchObject({ biz_no: B, company_nm: '나회사' });
    expect((await find(1)).company_nm).toBe('가회사');
    expect(store.tb_company).toHaveLength(2);
    expect(logs[0].detail).toBe(`사업자등록번호: ${A} → ${B}`);
  });
  it('처음 나온 번호로: 새 사업자등록증이 있어야 하고 회사가 새로 생김, 예전 회사는 그대로', async () => {
    await expect(updateMyInfo({ biz_no: NEW, company_nm: '새회사' })).rejects.toThrow('사업자등록증');
    expect((await find(2)).biz_no).toBe(A);
    await updateMyInfo({ biz_no: NEW, company_nm: '새회사', biz_file: { name: 'new.pdf' } });
    expect(await find(2)).toMatchObject({ biz_no: NEW, company_nm: '새회사', biz_file_id: 50 });
    expect(co(A)).toMatchObject({ company_nm: '가회사', biz_file_id: 1 });
  });
});
