// 서버가 한 페이지씩 보내는 목록들. sort·find = 서버가 정렬할 수 있는 칸 / 칸별로 찾을 수 있는 칸 (loa-site-api 의 mapper/*.xml 과 같음)
// 금액·이메일·휴대폰은 암호화해 저장하므로 서버에서 정렬하거나 찾을 수 없다
import { pagedRows } from './pagedRows';

/** 화면의 조건 → 주소에 붙일 값: { has: { cas_no: '71' } } → { 'has[cas_no]': '71' } */
function toParams({ has = {}, is = {}, ...rest }) {
  const params = { ...rest };
  for (const [column, text] of Object.entries(has)) params['has[' + column + ']'] = text;
  for (const [column, value] of Object.entries(is)) params['is[' + column + ']'] = value;
  return params;
}

/** @param {string} op 목록 기능 이름 @param {object} columns { sort, find } @param {(row: object) => object} toRow 화면이 쓰는 모양으로 */
function list(op, columns, toRow = row => row) {
  return (fixed, send) =>
    pagedRows(async query => {
      const answer = await send(op, { ...fixed, ...toParams(query) });
      return { rows: answer.rows.map(toRow), total: answer.total };
    }, columns);
}

const fileOf = r =>
  r.biz_file_id && {
    file_id: r.biz_file_id,
    file_nm: r.biz_file_nm,
    mime_type: r.biz_file_mime_type,
    reg_dt: r.biz_file_reg_dt
  };
const editOf = r => ({ dt: r.company_upd_dt, company_nm: r.company_upd_company_nm, name: r.company_upd_nm });
const memberRow = r => ({ ...r, biz_file: fileOf(r) || null, company_edit: editOf(r) });

export const listRequests = list('listRequests', {
  sort: ['upload_dt', 'company', 'cas_no', 'product_nm', 'order', 'status_cd', 'owner_nm', 'doc_no'],
  find: ['company', 'cas_no', 'product_nm', 'owner_nm', 'doc_no']
});

export const LISTS = {
  listRequests,
  listNotices: list('listNotices', { sort: ['notice_id', 'title', 'target_cd', 'reg_dt'], find: [] }, r => ({
    ...r,
    file_ids: r.has_files
  })),
  listMyQuotes: list('listMyQuotes', {
    sort: ['issue_dt', 'cas', 'products', 'quote_no', 'kind_cd', 'valid_until'],
    find: []
  }),
  listMyInquiries: list('listMyInquiries', {
    sort: ['reg_dt', 'cas_no', 'product_nm', 'band_no', 'subject'],
    find: []
  }),
  listMyApplications: list(
    'listMyApplications',
    { sort: ['reg_dt', 'cas_no', 'name_ko', 'order', 'uses', 'status_cd', 'doc_no'], find: [] },
    r => ({ ...r, product: { name_ko: r.name_ko, cas_no: r.cas_no } })
  ),
  listQuotesAdmin: list('listQuotesAdmin', {
    // 수기 견적서의 담당자 이름은 암호화되어 있어 서버에서 찾을 수 없다
    sort: ['issue_dt', 'company', 'buyer', 'cas', 'products', 'quote_no'],
    find: ['company', 'buyer', 'cas', 'products', 'quote_no']
  }),
  listInquiries: list('listInquiries', {
    sort: ['reg_dt', 'product_nm', 'cas_no', 'company', 'buyer', 'band_no', 'content'],
    find: ['product_nm', 'cas_no', 'company', 'buyer', 'content']
  }),
  listMembers: list(
    'listMembers',
    {
      sort: [
        'reg_dt',
        'company_nm',
        'biz_no',
        'login_id',
        'member_nm',
        'company_size_cd',
        'last_login_dt',
        'status_cd'
      ],
      find: ['company_nm', 'biz_no', 'login_id', 'member_nm']
    },
    memberRow
  ),
  listCompanies: list(
    'listCompanies',
    { sort: ['company_nm', 'biz_no', 'company_size_cd', 'cnt', 'upd_dt'], find: ['company_nm', 'biz_no'] },
    r => ({ ...r, file: fileOf(r) || null, edit: editOf(r) })
  ),
  listMails: list('listMails', {
    sort: ['reg_dt', 'send_status_cd', 'mail_kind_cd', 'req_nm', 'subject'],
    find: ['req_nm', 'subject']
  }),
  listAudit: list('listAudit', {
    sort: ['reg_dt', 'actor_type_cd', 'actor_id', 'action_cd', 'target', 'actor_nm', 'detail', 'ip_addr', 'result_cd'],
    find: ['actor_id', 'target', 'actor_nm', 'detail', 'ip_addr']
  }),
  listNoticesAdmin: list('listNoticesAdmin', {
    sort: ['title', 'popup_start_dt', 'target_cd', 'reg_dt', 'reg_admin_nm'],
    find: ['title', 'reg_admin_nm']
  }),
  listProductsAdmin: list('listProductsAdmin', {
    sort: [
      'owner_nm',
      'owner_dept',
      'cas_no',
      'name_ko',
      'ke_no',
      'sale_yn',
      'kcia_yn',
      'max_band',
      'upd_dt',
      'status_cd'
    ],
    find: ['owner_nm', 'cas_no', 'name_ko', 'ke_no']
  }),
  listImports: list('listImports', {
    sort: ['reg_dt', 'admin_nm', 'total_cnt', 'created_cnt', 'updated_cnt', 'same_cnt', 'failed_cnt', 'file_nm'],
    find: ['admin_nm', 'file_nm']
  }),
  getFxHist: list('getFxHist', {
    sort: ['reg_dt', 'notice_dt', 'usd_tts', 'eur_tts', 'src_nm', 'src_cd', 'reg_admin_nm', 'memo'],
    find: ['src_nm', 'reg_admin_nm', 'memo']
  }),
  listManualQuotes: list('listManualQuotes', { sort: [], find: [] }, ({ quote, ...rest }) => ({ ...quote, ...rest })),
  listManualApplications: list('listManualApplications', { sort: [], find: [] }, ({ application, ...rest }) => ({
    ...application,
    ...rest
  })),
  listVisits: list('listVisits', { sort: [], find: [] }),
  listOwnerWorks: list('listOwnerWorks', { sort: [], find: [] }),
  getSellerHist: list('getSellerHist', { sort: ['reg_dt', 'reg_admin_nm', 'chg_items'], find: [] })
};

/** 한 회사의 회원 (최근 가입이 위) */
export async function listCompanyMembers({ biz_no }, send) {
  const answer = await send('listMembers', { ...toParams({ is: { biz_no } }), size: 1000 });
  return answer.rows.map(memberRow);
}
