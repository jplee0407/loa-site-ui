import { API_BASE } from '@/config';
import { downloadPdf, fetchServerFile } from '@/api/rest';
// 파일 → {name, mime, b64, size}
export function readFile(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res({ name: file.name, mime: file.type, size: file.size, b64: String(r.result).split(',')[1] });
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
// 저장된 파일을 새 창으로 열기 (브라우저 저장 모드의 data: 주소는 파일 종류를 붙인 blob 주소로 바꿔 열어야 PDF·이미지가 바로 보임)
export async function openFile(url, mime) {
  if (!url) return;
  if (!url.startsWith('data:') && !url.startsWith(API_BASE)) {
    window.open(url, '_blank');
    return;
  }
  const blob = await fetchFile(url); // 서버는 파일을 '내려받기'로 보내므로 받아서 연다
  const b = mime ? new Blob([blob], { type: mime }) : blob;
  window.open(URL.createObjectURL(b), '_blank');
}
// 저장된 파일 내려받기 (원래 파일 이름으로)
export async function downloadFile(url, name) {
  if (!url) return;
  saveBlob(await fetchFile(url), name);
}
const fetchFile = async url => (url.startsWith(API_BASE) ? fetchServerFile(url) : (await fetch(url)).blob());
/** 받아 둔 파일 내용을 내려받기로 저장 */
export function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = name || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
/** 서버가 만든 PDF 내려받기 */
export async function saveServerPdf(path) {
  const { blob, name } = await downloadPdf(path);
  saveBlob(blob, name);
}
