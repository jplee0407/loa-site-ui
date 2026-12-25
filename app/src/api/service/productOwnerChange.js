// 상품 목록에서 실무 담당자 바꾸기 (FR-36, 12-25). 담당자는 물질마다 정하므로 그 물질의 구매요청도 함께 넘어간다
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin } from './common';
import { listRequests } from './admin';
import { handOverProducts } from './productOwner';
async function findProduct(product_id) {
  const p = (await rows('tb_product')).find(x => x.product_id === +product_id && x.del_yn !== 'Y');
  if (!p) throw new BizError('요청하신 상품을 찾을 수 없습니다.', 'NOT_FOUND');
  return p;
}
const nameIn = (admins, id) => (admins.find(a => a.admin_id === id) || {}).admin_nm;
/** 확인 창에 보여 줄 물질과, 함께 넘어갈 구매요청 수 */
export async function getProductOwner({ product_id }) {
  requireAdmin();
  const p = await findProduct(product_id);
  return {
    name_ko: p.name_ko,
    cas_no: p.cas_no,
    owner_nm: nameIn(await rows('tb_admin'), p.owner_admin_id) || null,
    request_cnt: (await listRequests()).filter(r => r.product_id === p.product_id).length
  };
}
export async function changeProductOwner({ product_id, admin_id }) {
  const s = requireAdmin(true);
  const admins = await rows('tb_admin'),
    new_nm = nameIn(admins, +admin_id);
  if (!new_nm) throw new BizError('선택한 담당자를 찾을 수 없습니다.');
  const product = await findProduct(product_id),
    before = product.owner_admin_id || null;
  if (before !== +admin_id) {
    await mutate(
      'tb_product',
      r =>
        Object.assign(
          r.find(p => p.product_id === product.product_id),
          { owner_admin_id: +admin_id, upd_dt: now(), upd_admin_id: s.id }
        ),
      'owner change'
    );
    await handOverProducts([{ product, before, after: +admin_id }]);
  }
  return { old_nm: nameIn(admins, before) || '지정 안 됨', new_nm };
}
