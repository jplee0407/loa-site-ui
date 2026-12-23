// 같은 회사 회원끼리 회사 정보가 잘못 퍼지지 않는지 (FR-10, FR-46, 12-24)
import { describe, it, expect, beforeEach, vi } from 'vitest';
const store = vi.hoisted(() => ({ tb_member: [], tb_file: [] }));
vi.mock('../store/db', async original => ({
  ...(await original()),
  rows: async name => structuredClone(store[name] || []),
  mutate: async (name, change) => change(store[name])
}));
vi.mock('./common', async original => ({
  ...(await original()),
  requireAdmin: () => ({ id: 1, role: 'LEAD' }),
  audit: async () => {}
}));
import { saveMember } from './admin';
import { checkBizNo } from './member';
const BIZ_NO = '123-45-67890';
const member = (member_id, ceo_nm, addr1) => ({
  member_id,
  biz_no: BIZ_NO,
  status_cd: 'ACTIVE',
  member_nm: '회원' + member_id,
  phone_no: '010-0000-0000',
  company_nm: '예시화학(주)',
  ceo_nm,
  addr1
});
const find = id => store.tb_member.find(m => m.member_id === id);
beforeEach(() => {
  store.tb_member = [member(1, '김대표', '서울'), member(2, '박대표', '부산'), member(3, '김대표', '서울')];
});
describe('같은 회사의 회사 정보', () => {
  it('가입 확인은 처음 가입한 회원의 회사 정보를 보여 줌', async () => {
    store.tb_member.reverse();
    expect((await checkBizNo({ biz_no: BIZ_NO })).company.ceo_nm).toBe('김대표');
  });
  it('관리자가 휴대폰만 고치면 다른 회원의 회사 정보는 그대로', async () => {
    const result = await saveMember({ ...find(2), phone_no: '010-1111-2222' });
    expect(result.synced).toBe(0);
    expect(find(1)).toMatchObject({ ceo_nm: '김대표', addr1: '서울', phone_no: '010-0000-0000' });
  });
  it('관리자가 대표자를 고치면 대표자만 모두에게 반영', async () => {
    const result = await saveMember({ ...find(2), ceo_nm: '이대표' });
    expect(result.synced).toBe(2);
    expect(store.tb_member.map(m => m.ceo_nm)).toEqual(['이대표', '이대표', '이대표']);
    expect(store.tb_member.map(m => m.addr1)).toEqual(['서울', '부산', '서울']);
  });
});
