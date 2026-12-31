// 물질의 실무 담당자가 바뀌었을 때 (FR-36, 2026-12-25): 들어온 구매요청을 넘기고 두 담당자의 개인 메일로 알린다. 엑셀 일괄 등록은 메일 없이 넘기기만 한다(12-26)
import { rows, mutate, now } from '../store/db';
import { casName, short } from '@/domain/format';
import { audit, mail, requireAdmin } from './common';
import { ownerMail } from './mailText';
import { keepOwnerTerms } from './ownerHistory';
const MAX_ROWS = 50;
/** changes: [{ product, before, after }] — before·after는 관리자 번호(없으면 null) */
export async function handOverProducts(changes, { notify = true } = {}) {
  const s = requireAdmin();
  const moved = changes.filter(c => (c.before || null) !== (c.after || null));
  if (!moved.length) return;
  const newOwner = new Map(moved.map(c => [c.product.product_id, c.after || null]));
  if ((await rows('tb_application')).some(a => newOwner.has(a.product_id)))
    await mutate(
      'tb_application',
      r => r.forEach(a => newOwner.has(a.product_id) && (a.owner_admin_id = newOwner.get(a.product_id))),
      'owner by product'
    );
  await keepOwnerTerms(moved);
  const admins = await rows('tb_admin'),
    find = id => admins.find(a => a.admin_id === id),
    nameOf = id => (find(id) || {}).admin_nm || '지정 안 됨';
  for (const key of notify ? ['after', 'before'] : [])
    for (const id of new Set(moved.map(c => c[key]).filter(Boolean)))
      if (find(id))
        await tell(
          find(id),
          key === 'after',
          moved.filter(c => c[key] === id),
          nameOf,
          nameOf(s.id)
        );
  for (const c of moved)
    await audit(
      'UPDATE',
      `상품 ${c.product.name_ko} (CAS ${c.product.cas_no}) 실무 담당자 ${nameOf(c.before)} → ${nameOf(c.after)}`
    );
}
async function tell(admin, assigned, list, nameOf, changedBy) {
  const first = list[0].product,
    single = list.length === 1,
    product = c => casName(c.product),
    names = c => nameOf(c.before) + ' → ' + nameOf(c.after);
  const items = single
    ? [
        ['물질', product(list[0])],
        ['실무 담당자', names(list[0])]
      ]
    : list.slice(0, MAX_ROWS).map(c => ['물질', product(c) + ' · ' + names(c)]);
  if (list.length > MAX_ROWS) items.push(['그 밖에', list.length - MAX_ROWS + '건']);
  items.push(['변경한 사람', changedBy], ['변경 일시', now().slice(0, 16).replace('T', ' ')]);
  await mail(
    'OWNER_CHANGE',
    admin.email,
    `[LOAHUB] 실무 담당자 ${assigned ? '지정' : '변경'} – ${short(first.name_ko)} (${first.cas_no})` +
      (single ? '' : ` 외 ${list.length - 1}건`),
    ownerMail(assigned, items, '/admin/products' + (single ? '/' + first.product_id : ''))
  );
}
