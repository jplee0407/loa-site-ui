// 서버(REST) 연결: 화면이 부른 기능(op) → HTTP 요청. 테스트 사이트에서는 쓰지 않는다
import { API_BASE } from '@/config';
import { loginArea } from './area';
import { ROUTES } from './routes';
import { ADAPTERS } from './server/adapters';

/** 로그아웃됨·서비스 중지·임시 비밀번호처럼 화면 전체가 알아야 할 오류를 알리는 이벤트 이름 (App.vue 가 받는다) */
export const SERVER_STATE_EVENT = 'server-state';
const STATE_CODES = ['AUTH', 'SIGNED_OUT', 'SERVICE_STOP', 'PW_CHANGE'];

/** 관리자 화면인지 회원 화면인지 알려, 서버가 그 로그인으로 처리하게 한다 */
const areaHeader = () => ({ 'X-Loa-Area': loginArea() });

export async function restCall(op, payload) {
  const adapt = ADAPTERS[op];
  return adapt ? adapt(payload, send) : send(op, payload);
}

async function send(op, payload = {}) {
  if (!ROUTES[op]) throw new Error('정의되지 않은 API: ' + op);
  const [method, path] = ROUTES[op];
  const body = { ...payload };
  const url = API_BASE + fillPath(path, body);
  if (method === 'GET')
    return readData(await fetch(url + queryOf(body), { credentials: 'include', headers: areaHeader() }));
  return readData(
    await fetch(url, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...areaHeader() },
      body: JSON.stringify(body)
    })
  );
}

/** 주소의 {이름} 자리를 채우고, 채운 값은 보낼 내용에서 뺀다 */
function fillPath(path, body) {
  return path.replace(/\{(\w+)\}/g, (_, name) => {
    const value = body[name];
    delete body[name];
    return encodeURIComponent(value);
  });
}

function queryOf(values) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    for (const one of Array.isArray(value) ? value : [value]) if (one != null && one !== '') query.append(name, one);
  }
  const text = query.toString();
  return text && '?' + text;
}

async function readData(res) {
  if (!res.ok) throw await errorOf(res);
  return (await res.json()).data;
}

/** 앱 대신 웹서버가 답했을 때(앱이 꺼짐, 파일이 너무 큼)의 안내. 오류 번호는 보여 주지 않는다 (NFR-13) */
const plainMessage = status =>
  status === 413
    ? '파일이 너무 큽니다. 크기나 개수를 줄여 다시 올려 주세요.'
    : '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 서버의 오류 응답 → 화면이 쓰는 오류. 안내 창에 쓸 값(items·changes 등)도 함께 옮긴다 */
async function errorOf(res) {
  const answer = await res.json().catch(() => ({}));
  const error = Object.assign(new Error(answer.message || plainMessage(res.status)), answer, { status: res.status });
  if (STATE_CODES.includes(error.code)) window.dispatchEvent(new CustomEvent(SERVER_STATE_EVENT, { detail: error }));
  return error;
}

export const serverFileUrl = file => API_BASE + '/files/' + file.file_id + '/content?area=' + loginArea();

/** 서버에 저장된 파일 받기. 오류면 오류 글자를 파일로 넘기지 않고 안내할 오류를 낸다 */
export async function fetchServerFile(url) {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw await errorOf(res);
  return res.blob();
}

/** 서버가 만든 PDF 내려받기. 파일 이름은 서버가 정한다 */
export async function downloadPdf(path) {
  const res = await fetch(API_BASE + path, { credentials: 'include', headers: areaHeader() });
  if (!res.ok) throw await errorOf(res);
  const name = /filename\*=UTF-8''([^;]+)/i.exec(res.headers.get('Content-Disposition') || '');
  return { blob: await res.blob(), name: name ? decodeURIComponent(name[1]) : 'document.pdf' };
}
