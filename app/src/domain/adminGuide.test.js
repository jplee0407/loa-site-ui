// 관리자 매뉴얼 (FR-93): 새 장 표시, 찾기, 빠진 메뉴가 없는지
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '@/content/adminGuide';
import { RELEASES } from '@/content/release';
import { ADMIN_MENU } from '@/router';
import { findChapters, isUnread } from './adminGuide';

const chapter = { id: 'a', group: '', title: '가격', path: '', ver: 2, date: '2026-12-01', change: '바뀜', body: '' };

describe('NEW 표시', () => {
  it('바뀐 장을 그 판까지 읽지 않았으면 NEW, 30일이 지나면 사라진다', () => {
    expect(isUnread(chapter, {}, '2026-12-30')).toBe(true);
    expect(isUnread(chapter, { a: 1 }, '2026-12-30')).toBe(true);
    expect(isUnread(chapter, { a: 2 }, '2026-12-30')).toBe(false);
    expect(isUnread(chapter, {}, '2026-12-31')).toBe(false);
  });
  it('바뀐 내용을 적지 않은 장은 NEW 가 아니다', () => {
    expect(isUnread({ ...chapter, change: undefined }, {}, '2026-12-02')).toBe(false);
  });
});
describe('내용', () => {
  it('모든 관리자 메뉴에 장이 있고, 장의 화면은 모두 있는 메뉴다', () => {
    const menus = ADMIN_MENU.flatMap(g => g.items.map(([path]) => path)).filter(path => path !== 'guide');
    const written = new Set(CHAPTERS.map(c => c.path.split('?')[0]));
    expect(menus.filter(path => !written.has(path))).toEqual([]);
    expect([...written].filter(path => !menus.includes(path))).toEqual([]);
  });
  it('장마다 구매자 화면에 미치는 영향이 있고 이름표는 서버가 받는 모양이며 겹치지 않는다', () => {
    for (const c of CHAPTERS) {
      expect(c.id).toMatch(/^[a-z][a-z0-9-]{0,39}$/);
      expect(!!c.effects?.length !== !!c.noEffect, c.id).toBe(true);
      c.effects?.forEach(row => expect(row, c.id).toHaveLength(3));
      expect(c.body.split('**').length % 2, c.id + ' 굵게 표시의 짝').toBe(1);
    }
    expect(new Set(CHAPTERS.map(c => c.id)).size).toBe(CHAPTERS.length);
  });
  it('표의 칸 수가 줄마다 같다', () => {
    for (const c of CHAPTERS)
      for (const table of c.body.match(/(^\|.*\n?)+/gm) || []) {
        const widths = table
          .trim()
          .split('\n')
          .map(line => line.split('|').length);
        expect(new Set(widths).size, c.id + ': ' + table.slice(0, 40)).toBe(1);
      }
  });
  it('버전은 새것이 맨 위다', () => {
    const numbers = RELEASES.map(
      r => r.ver.split('.').reduce((sum, n) => sum * 1000 + Number(n), 0) * (r.ver.split('.').length === 2 ? 1000 : 1)
    );
    expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
  });
});
describe('찾기', () => {
  it('낱말이 모두 든 장만, 찾은 줄과 함께', () => {
    const [first] = findChapters(CHAPTERS, '견적유효기간 화산협');
    expect(first.line).toContain('견적유효기간');
    expect(findChapters(CHAPTERS, '없는낱말입니다')).toEqual([]);
  });
});
