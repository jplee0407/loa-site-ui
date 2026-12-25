// 구매요청 화면에서 실무 담당자 바꾸기 (FR-36, 12-25). 담당자는 물질마다 정하므로 물질의 담당자를 바꾼다
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin } from './common';
import { listRequests } from './admin';
import { handOverProducts } from './productOwner';
async function productOf(app_id) {
  const app = (await rows('tb_application')).find(a => a.app_id === +app_id);
  if (!app) throw new BizError('요청하신 구매요청을 찾을 수 없습니다.', 'NOT_FOUND');
  return (await rows('tb_product')).find(p => p.product_id === app.product_id);
}
const nameIn = (admins, id) => (admins.find(a => a.admin_id === id) || {}).admin_nm;
/** 확인 창에 보여 줄 물질과, 함께 넘어갈 구매요청 수 */
export async function getRequestOwner({ app_id }) {
  requireAdmin();
  const p = await productOf(app_id);
  return {
    name_ko: p.name_ko,
    cas_no: p.cas_no,
    owner_nm: nameIn(await rows('tb_admin'), p.owner_admin_id) || null,
    request_cnt: (await listRequests()).filter(r => r.product_id === p.product_id).length
  };
}
export async function changeOwner({ app_id, admin_id }) {
  const s = requireAdmin(true);
  const admins = await rows('tb_admin'),
    new_nm = nameIn(admins, +admin_id);
  if (!new_nm) throw new BizError('선택한 담당자를 찾을 수 없습니다.');
  const product = await productOf(app_id),
    before = product.owner_admin_id || null;
  if (before !== +admin_id) {
    await mutate(
      'tb_product',
      r =>
        Object.assign(
          r.find(p => p.product_id === product.product_id),
          { owner_admin_id: +admin_id, upd_dt: now(), upd_admin_id: s.id }
        ),
      'owner by request'
    );
    await handOverProducts([{ product, before, after: +admin_id }]);
  }
  return { old_nm: nameIn(admins, before) || '지정 안 됨', new_nm };
}
