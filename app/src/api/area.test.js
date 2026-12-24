import { describe, it, expect, beforeEach } from 'vitest';
import { areaOf, setLoginArea } from './area';
import { session, setSession } from './service/common';

const admin = { type: 'ADMIN', id: 1, login_id: 'lead', role: 'LEAD' };
const member = { type: 'MEMBER', id: 1, login_id: 'hong01' };

describe('관리자·회원 로그인 칸', () => {
  beforeEach(() => {
    sessionStorage.clear();
    setLoginArea('/');
  });

  it('주소로 칸을 정한다', () => {
    expect(['/admin', '/admin/login', '/mypage', '/administer'].map(areaOf)).toEqual([
      'ADMIN',
      'ADMIN',
      'MEMBER',
      'MEMBER'
    ]);
  });

  it('두 로그인이 함께 유지되고, 로그아웃은 지금 칸만 한다', () => {
    setSession(admin);
    setSession(member);
    expect(session().login_id).toBe('hong01');
    setSession(null);
    expect(session()).toBe(null);
    setLoginArea('/admin/dashboard');
    expect(session().login_id).toBe('lead');
  });
});
