// 파일 저장 (사업자등록증, 날인본, 로고·직인, 공지 첨부) → tb_file + 저장소 files/
import { rows, mutate, now, putFile } from '../store/db';
export async function saveFile({ name, mime, b64, size }) {
  let id;
  await mutate('tb_file', (r, nextId) => { id = nextId(); r.push({ file_id: id, file_nm: name, mime_type: mime || 'application/octet-stream', file_size: size || Math.round(b64.length * 0.75), storage_path: 'files/u/' + id + '_' + name.replace(/[^\w.가-힣-]/g, '_'), reg_dt: now() }); }, 'file ' + name);
  const f = (await rows('tb_file')).find(x => x.file_id === id) || { storage_path: 'files/u/' + id + '_' + name };
  await putFile(f.storage_path, b64, 'upload ' + name);
  return f;
}
export async function getFile({ file_id }) { return (await rows('tb_file')).find(x => x.file_id === +file_id) || null; }
