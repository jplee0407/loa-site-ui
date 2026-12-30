// 관리자 매뉴얼에서 읽은 장 (FR-93). 서버는 guide 폴더가 같은 일을 한다
import { rows, mutate, now } from '../store/db';
import { BizError, requireAdmin } from './common';

const mineOf = (reads, id) =>
  reads.filter(r => r.admin_id === id).map(({ chapter_cd, read_ver }) => ({ chapter_cd, read_ver }));

export async function listGuideReads() {
  return mineOf(await rows('tb_admin_guide_read'), requireAdmin().id);
}
export async function markGuideRead({ chapter_cd, read_ver }) {
  const { id } = requireAdmin();
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(chapter_cd) || !(read_ver > 0))
    throw new BizError('매뉴얼의 장을 확인할 수 없습니다.');
  await mutate(
    'tb_admin_guide_read',
    r => {
      const old = r.find(x => x.admin_id === id && x.chapter_cd === chapter_cd);
      if (!old) r.push({ admin_id: id, chapter_cd, read_ver, read_dt: now() });
      else if (old.read_ver < read_ver) Object.assign(old, { read_ver, read_dt: now() });
    },
    'guide read'
  );
  return listGuideReads();
}
