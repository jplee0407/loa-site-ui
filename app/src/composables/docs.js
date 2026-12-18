// 발급 문서(견적서·신청서)를 목업과 같은 모양으로 그리기 위한 준비: 이미지 → data URL
import { fileUrl } from '@/api';
import { docs, toDataUrl } from '@/domain/docs';
export async function docsFor(data) {
  const W = {}; const f = data.imageFiles || {};
  await Promise.all(Object.keys(f).map(async k => { try { W[k] = f[k] ? await toDataUrl(fileUrl(f[k])) : ''; } catch (e) { W[k] = ''; } }));
  return docs({ ...data, WMIMG: W, APPFORMS: data.APPFORMS || {} });
}
