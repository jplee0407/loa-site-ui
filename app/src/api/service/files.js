// 파일 저장 (사업자등록증, 날인본, 로고·직인, 공지 첨부) → tb_file + 저장소 files/
// 시큐어 코딩: 용도별 허용 확장자·크기 제한, 파일 앞부분(매직 넘버)으로 실제 종류 확인, 저장 이름은 서버가 정함, 내려받기는 권한 확인
import { rows, mutate, now, putFile } from '../store/db';
import { BizError, session } from './common';
import { memberWithCompany } from './company';
import { unb64 } from '../secure/crypto.js';

export const MAX_FILE_MB = 10;
// 용도 → 허용 확장자. doc: 사업자등록증·날인본 / image: 로고·직인·워터마크 / form: 신청서 원본 양식 / attach: 공지 첨부
export const FILE_KINDS = {
  doc: ['pdf', 'jpg', 'jpeg', 'png'],
  image: ['png', 'jpg', 'jpeg'],
  form: ['docx'], // 신청서 원본 양식: docx만 (한글 hwp·hwpx 불가, FR-49 2026-12-20)
  attach: [
    'pdf',
    'jpg',
    'jpeg',
    'png',
    'gif',
    'docx',
    'xlsx',
    'pptx',
    'hwp',
    'hwpx',
    'doc',
    'xls',
    'ppt',
    'txt',
    'csv',
    'zip'
  ]
};
const MIME = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  ppt: 'application/vnd.ms-powerpoint',
  hwp: 'application/x-hwp',
  hwpx: 'application/hwp+zip'
};
// 파일 맨 앞 바이트(매직 넘버): 확장자만 바꾼 위장 파일을 막는다
const SIG = {
  pdf: ['25504446'],
  png: ['89504e47'],
  jpg: ['ffd8ff'],
  jpeg: ['ffd8ff'],
  gif: ['47494638'],
  zip: ['504b0304'],
  docx: ['504b0304'],
  xlsx: ['504b0304'],
  pptx: ['504b0304'],
  hwpx: ['504b0304'],
  doc: ['d0cf11e0'],
  xls: ['d0cf11e0'],
  ppt: ['d0cf11e0'],
  hwp: ['d0cf11e0']
};
export function checkUpload({ name, b64 }, kind = 'doc') {
  const allow = FILE_KINDS[kind];
  if (!allow) throw new BizError('파일을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.');
  const nm = String(name || '').trim();
  const ext = (nm.match(/\.([A-Za-z0-9]+)$/) || [])[1];
  if (!ext || !allow.includes(ext.toLowerCase()))
    throw new BizError(
      kind === 'form'
        ? 'Word(docx) 파일만 올릴 수 있습니다. 한글 파일은 docx로 저장해 올려 주세요.'
        : '첨부할 수 있는 파일 형식: ' + allow.join(', ')
    );
  if (!b64 || typeof b64 !== 'string') throw new BizError('내용이 없는 파일입니다. 파일을 확인해 주세요.');
  const size = Math.floor((b64.replace(/=+$/, '').length * 3) / 4);
  if (size === 0) throw new BizError('내용이 없는 파일입니다. 파일을 확인해 주세요.');
  if (size > MAX_FILE_MB * 1024 * 1024) throw new BizError(`파일은 ${MAX_FILE_MB}MB 이하만 첨부할 수 있습니다.`);
  const e = ext.toLowerCase(),
    sig = SIG[e];
  if (sig) {
    const head = Array.from(unb64(b64.slice(0, 16)))
      .map(x => x.toString(16).padStart(2, '0'))
      .join('');
    if (!sig.some(s => head.startsWith(s)))
      throw new BizError('파일 내용이 확장자(.' + e + ') 형식과 맞지 않습니다. 올바른 파일인지 확인해 주세요.');
  }
  return { ext: e, size, mime: MIME[e] || 'application/octet-stream' };
}
// 서비스 내부용: 각 업무 서비스가 권한을 확인한 뒤 부른다
export async function storeFile(file, kind = 'doc') {
  const c = checkUpload(file, kind);
  let id;
  // 저장 이름 = 번호 + 무작위 없이 정리한 원래 이름 (경로 문자·특수문자 제거 → 경로 조작 방지). 원래 이름은 file_nm 에만 둔다
  const safe = String(file.name)
    .replace(/[\\/]/g, '_')
    .replace(/[^\w.가-힣-]/g, '_')
    .replace(/^\.+/, '_')
    .slice(-120);
  await mutate(
    'tb_file',
    (r, nextId) => {
      id = nextId();
      r.push({
        file_id: id,
        file_nm: String(file.name).slice(0, 200),
        mime_type: c.mime,
        file_size: c.size,
        storage_path: 'files/u/' + id + '_' + safe,
        reg_dt: now()
      });
    },
    'file ' + id
  );
  const f = (await rows('tb_file')).find(x => x.file_id === id);
  await putFile(f.storage_path, file.b64, 'upload ' + id);
  return f;
}
// 공개 API: 로그인한 회원·관리자만
export async function saveFile(file) {
  if (!session()) throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  return storeFile(file, (file && file.kind) || 'doc');
}
// 파일 정보 조회 (FR-46 사업자등록증 등): 관리자는 모두, 회원은 자기가 올린 사업자등록증·자기 날인본만
export async function getFile({ file_id }) {
  const s = session();
  if (!s) throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  const f = (await rows('tb_file')).find(x => x.file_id === +file_id) || null;
  if (!f || s.type === 'ADMIN') return f;
  const me = await memberWithCompany(s.id);
  if (me && me.biz_file_id === f.file_id && me.biz_file_login_id === me.login_id) return f;
  const mine = new Set((await rows('tb_application')).filter(a => a.member_id === s.id).map(a => a.app_id));
  if ((await rows('tb_application_upload')).some(u => u.file_id === f.file_id && mine.has(u.app_id))) return f;
  throw new BizError('파일을 열람할 권한이 없습니다.', 'FORBIDDEN');
}
