// 사업자등록증은 올린 회원과 관리자만 열람(FR-10), 탈퇴는 비밀번호 확인 뒤에만(FR-13)
import { describe, it, expect, beforeEach, vi } from 'vitest';
const store = vi.hoisted(() => ({}));
const who = vi.hoisted(() => ({ now: null }));
vi.mock('../store/db', async original => ({
  ...(await original()),
  rows: async name => structuredClone(store[name] || []),
  mutate: async (name, change) => change((store[name] ||= []), () => 50),
  putFile: async () => {}
}));
vi.mock('./common', async original => ({
  ...(await original()),
  session: () => who.now,
  requireMember: () => who.now,
  setSession: () => {},
  audit: async () => {}
}));
import { getFile } from './files';
import { getMyInfo, updateMyInfo, withdraw } from './member';
import { hashPwd } from './common';
const BIZ = '123-45-67890',
  PDF = { name: 'new.pdf', b64: btoa('%PDF-1.4 x') };
const pwdHash = await hashPwd('test1234!');
const login = n => (who.now = { type: 'MEMBER', id: n, login_id: 'user' + n });
const member = n => ({
  member_id: n,
  login_id: 'user' + n,
  biz_no: BIZ,
  status_cd: 'ACTIVE',
  member_nm: '회원' + n,
  email: `user${n}@example.com`,
  phone_no: '010-0000-0000',
  pwd_hash: pwdHash
});
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  Object.assign(store, {
    tb_member: [member(1), member(2)],
    tb_company: [{ biz_no: BIZ, company_nm: '가회사', biz_file_id: 7, biz_file_login_id: 'user1' }],
    tb_file: [{ file_id: 7, file_nm: 'old.pdf', reg_dt: '2026-12-18T00:00:00' }]
  });
});
describe('사업자등록증 열람', () => {
  it('올린 회원은 열고, 같은 회사의 다른 회원은 등록한 날짜만 본다', async () => {
    login(1);
    expect((await getMyInfo()).biz_file_id).toBe(7);
    expect((await getFile({ file_id: 7 })).file_nm).toBe('old.pdf');
    login(2);
    const info = await getMyInfo();
    expect(info).toMatchObject({ biz_file_id: null, biz_file_reg_dt: '2026-12-18T00:00:00' });
    expect(info).not.toHaveProperty('biz_file_login_id');
    await expect(getFile({ file_id: 7 })).rejects.toThrow('권한');
  });
  it('올린 사람의 기록이 없는 파일은 관리자만 연다', async () => {
    delete store.tb_company[0].biz_file_login_id;
    login(1);
    await expect(getFile({ file_id: 7 })).rejects.toThrow('권한');
    who.now = { type: 'ADMIN', id: 1, login_id: 'lead' };
    expect((await getFile({ file_id: 7 })).file_id).toBe(7);
  });
  it('새로 올리면 올린 사람이 바뀐다', async () => {
    login(2);
    await updateMyInfo({ biz_file: PDF });
    expect((await getMyInfo()).biz_file_id).toBe(50);
    login(1);
    await expect(getFile({ file_id: 50 })).rejects.toThrow('권한');
  });
});
describe('회원 탈퇴', () => {
  it('비밀번호가 비었거나 틀리면 탈퇴되지 않는다', async () => {
    login(1);
    await expect(withdraw({})).rejects.toThrow('현재 비밀번호를 입력');
    await expect(withdraw({ current: 'wrong' })).rejects.toThrow('일치하지 않습니다');
    expect(store.tb_member[0]).toMatchObject({ status_cd: 'ACTIVE', email: 'user1@example.com' });
  });
  it('비밀번호가 맞으면 탈퇴된다', async () => {
    login(1);
    await withdraw({ current: 'test1234!' });
    expect(store.tb_member[0]).toMatchObject({ status_cd: 'WITHDRAWN', email: '' });
  });
});
