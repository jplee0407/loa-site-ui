// 서버(REST)와 화면이 쓰는 모양이 다른 기능만 여기서 맞춘다. 없는 기능은 routes.js 의 주소로 그대로 보낸다
// 모두 (payload, send) 를 받는다. send(op, payload) = routes.js 의 주소로 보내기
import { LISTS, listRequests, listCompanyMembers } from './lists';
import { REQ_ST_NM, ymdhm } from '@/domain/format';
import { searchPage } from '@/domain/search';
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

/** 정산 보고서 자료: 서버의 코드·날짜를 엑셀에 적는 글자로 바꾼다 (FR-37) */
async function settlementRows(payload, send) {
  const d = await send('settlementRows', payload);
  const toLine = l => ({
    name: l.name + (l.cnt > 1 ? ' × ' + l.cnt : ''),
    value: l.krw,
    cur: 'KRW',
    krw: l.krw,
    alpha: false
  });
  return {
    ...d,
    made_dt: ymdhm(d.made_dt),
    apps: d.apps.map(a => ({
      ...a,
      upload_dt: a.upload_dt.slice(0, 10),
      status: REQ_ST_NM[a.status_cd],
      lines: a.lines.map(toLine),
      alpha: false
    }))
  };
}

export const ADAPTERS = {
  ...LISTS,
  getCodes: (grp, send) => send('getCodes', { grp }),
  loadCart: (_, send) => send('listCart'),
  // 임시: 노트북 서버를 다시 켜기 전까지만. 옛 서버는 전체를 배열로 보낸다 (서버를 켠 뒤 지움)
  searchProducts: async (payload, send) => {
    const answer = await send('searchProducts', payload);
    return Array.isArray(answer) ? searchPage(answer, payload) : answer;
  },
  loadApplicationData,
  adminDocData,
  getFormsAdmin,
  getApplication,
  getDashboard,
  settlementRows,
  listCompanyMembers,
  listPopups: async (_, send) =>
    (await send('listPopups')).map(n => ({ ...n, file_ids: n.files.map(f => f.file_id).join() })),
  hasNewNotice: async (_, send) => (await send('listNotices', { size: 1 })).rows.some(n => n.is_new),
  countUploadWait: async (_, send) => (await send('countUploadWait')).count,
  getFxMarginHist: firstRows('getFxMarginHist'),
  getFxBankHist: firstRows('getFxBankHist')
};
