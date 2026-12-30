// 관심물질 (FR-92): 회원마다 CAS 번호로 7개까지. 서버는 favorite 폴더가 같은 일을 한다
import { rows, mutate, now } from '../store/db';
import { BizError, requireMember } from './common';
import { FAVORITE_MAX, FAVORITE_FULL } from '@/domain/favorites';

export async function listFavorites() {
  const { id } = requireMember();
  const products = (await rows('tb_product')).filter(p => p.del_yn === 'N');
  return (await rows('tb_member_favorite'))
    .filter(f => f.member_id === id)
    .sort((a, b) => a.favorite_id - b.favorite_id)
    .map(({ cas_no }) => {
      const p = products.find(x => x.cas_no === cas_no);
      return { cas_no, name_ko: p ? p.name_ko : '', name_en: p ? p.name_en : '' };
    });
}
export async function addFavorite({ cas_no }) {
  const { id } = requireMember();
  if (!(await rows('tb_product')).some(p => p.cas_no === cas_no && p.del_yn === 'N'))
    throw new BizError('요청하신 물질을 찾을 수 없습니다.');
  await mutate(
    'tb_member_favorite',
    (r, nextId) => {
      const mine = r.filter(f => f.member_id === id);
      if (mine.some(f => f.cas_no === cas_no)) return;
      if (mine.length >= FAVORITE_MAX) throw new BizError(FAVORITE_FULL);
      r.push({ favorite_id: nextId(), member_id: id, cas_no, reg_dt: now() });
    },
    'favorite add'
  );
  return listFavorites();
}
export async function removeFavorite({ cas_no }) {
  const { id } = requireMember();
  await mutate(
    'tb_member_favorite',
    r => {
      const at = r.findIndex(f => f.member_id === id && f.cas_no === cas_no);
      if (at >= 0) r.splice(at, 1);
    },
    'favorite remove'
  );
  return listFavorites();
}
