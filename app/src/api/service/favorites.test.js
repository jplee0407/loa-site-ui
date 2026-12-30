// 관심물질과 α 공통 문구의 저장 규칙 (FR-63, FR-92)
import { beforeEach, expect, test, vi } from 'vitest';
const store = vi.hoisted(() => ({}));
const member = vi.hoisted(() => ({ type: 'MEMBER', id: 1 }));
vi.mock('../store/db', () => ({
  rows: async name => structuredClone(store[name] || []),
  mutate: async (name, change) => change(store[name], () => store[name].length + 1),
  now: () => '2026-12-30 21:00:00'
}));
vi.mock('./common', () => ({
  BizError: class extends Error {},
  requireMember: () => member,
  requireAdmin: () => member,
  audit: async () => {}
}));
import { addFavorite, listFavorites, removeFavorite } from './favorites';
import { saveAlphaTexts } from './alphaText';
import { DEFAULT_ALPHA_TEXTS } from '@/domain/alphaBox';

const CAS = i => `100-00-${i}`;
beforeEach(() => {
  member.id = 1;
  store.tb_product = Array.from({ length: 8 }, (_, i) => ({ cas_no: CAS(i), name_ko: '물질' + i, del_yn: 'N' }));
  store.tb_member_favorite = [];
  store.tb_app_alpha = [{ alpha_cd: 'NC', lines_json: '["옛 문구"]' }];
});

test('회원마다 7개까지, 두 번 눌러도 하나, 다른 회원 것은 지우지 못한다', async () => {
  for (let i = 0; i < 7; i++) await addFavorite({ cas_no: CAS(i) });
  expect(await addFavorite({ cas_no: CAS(0) })).toHaveLength(7);
  await expect(addFavorite({ cas_no: CAS(7) })).rejects.toThrow('7개까지');
  await expect(addFavorite({ cas_no: '없음' })).rejects.toThrow('찾을 수 없습니다');
  member.id = 2;
  expect(await removeFavorite({ cas_no: CAS(0) })).toEqual([]);
  member.id = 1;
  expect(await listFavorites()).toHaveLength(7);
});
test('α 공통 문구: 쓸 수 없는 금액 자리와 빈 문구는 막고, 예전 문구는 그대로 둔다', async () => {
  const save = cn => saveAlphaTexts({ texts: { ...DEFAULT_ALPHA_TEXTS, cn } });
  await expect(save(['{발암 금액}'])).rejects.toThrow('자리를 쓸 수 없습니다');
  await expect(save([' '])).rejects.toThrow('입력해 주세요');
  await save(['새 문구 {비발암 금액}', '']);
  expect(store.tb_app_alpha.map(r => r.alpha_cd)).toEqual(['NC', 'CN', 'CC', 'CB']);
  expect(store.tb_app_alpha[1].lines_json).toBe('["새 문구 {비발암 금액}"]');
});
