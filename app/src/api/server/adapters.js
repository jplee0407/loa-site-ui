// 서버(REST)와 화면이 쓰는 모양이 다른 기능만 여기서 맞춘다. 없는 기능은 routes.js 의 주소로 그대로 보낸다
// 모두 (payload, send) 를 받는다. send(op, payload) = routes.js 의 주소로 보내기
import { LISTS, listRequests, listCompanyMembers } from './lists';
import { loadApplicationData, adminDocData, getFormsAdmin } from './documents';

const firstRows = op => async (_, send) => (await send(op, { size: 1000 })).rows;

/** 구매건 한 건: 서버는 물질·견적 값을 펼쳐 보낸다 */
async function getApplication(payload, send) {
  const a = await send('getApplication', payload);
  return {
    ...a,
    use_cnt: a.uses,
    product: { name_ko: a.name_ko, cas_no: a.cas_no },
    quote: { quote_no: a.quote_no, prev_quote_no: a.prev_quote_no, bill_krw: a.bill_krw },
    owner_admin_id: a.owner && a.owner.admin_id
  };
}

async function getDashboard(_, send) {
  return { ...(await send('getDashboard')), mine: listRequests({ mine: true }, send) };
}

export const ADAPTERS = {
  ...LISTS,
  getCodes: (grp, send) => send('getCodes', { grp }),
  loadCart: (_, send) => send('listCart'),
  loadApplicationData,
  adminDocData,
  getFormsAdmin,
  getApplication,
  getDashboard,
  listCompanyMembers,
  listPopups: async (_, send) =>
    (await send('listPopups')).map(n => ({ ...n, file_ids: n.files.map(f => f.file_id).join() })),
  hasNewNotice: async (_, send) => (await send('listNotices', { size: 1 })).rows.some(n => n.is_new),
  countUploadWait: async (_, send) => (await send('countUploadWait')).count,
  getFxMarginHist: firstRows('getFxMarginHist'),
  getFxBankHist: firstRows('getFxBankHist')
};
