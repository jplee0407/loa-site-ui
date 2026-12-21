// 운영(rest 모드) 어댑터: op → HTTP 호출. 테스트 단계에서는 쓰지 않음
import { API_BASE } from '@/config';
import { ROUTES } from './routes';
export async function restCall(op, payload = {}) {
  const r = ROUTES[op];
  if (!r) throw new Error('정의되지 않은 API: ' + op);
  let [method, path] = r;
  const body = { ...payload };
  path = path.replace(/\{(\w+)\}/g, (_, k) => {
    const v = body[k];
    delete body[k];
    return encodeURIComponent(v);
  });
  let url = API_BASE + path;
  const opt = { method, credentials: 'include', headers: { 'Content-Type': 'application/json' } };
  if (method === 'GET') {
    const q = new URLSearchParams(body).toString();
    if (q) url += '?' + q;
  } else opt.body = JSON.stringify(body);
  const res = await fetch(url, opt);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(j.message || '오류 ' + res.status);
    e.code = j.code;
    throw e;
  }
  return j.data !== undefined ? j.data : j;
}
