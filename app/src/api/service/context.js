// 견적서·신청서를 그릴 때 필요한 관리자 설정을 한 번에 읽는다 (CFG-01~09)
import { rows } from '../store/db';
import { session, BizError } from './common';
import { loadFx } from './fx';
const fxOrNull = () => loadFx().catch(() => ({ USD: null, EUR: null, date: '', src: '' })); // 환율이 없어도 원화 상품 문서는 만들 수 있게
import { FORM_CDS, WM_KEYS } from '@/domain/docs-v2';
import { mockItems, mockProduct, mockCommon, mockQset, mockMe } from '@/domain/docs';
// 가격·회원 정보가 들어 있어 로그인한 회원·관리자만. 다른 회원(member_id)의 정보는 관리자만 지정할 수 있다
export async function loadDocData({ member_id } = {}) {
  const ss = session();
  if (!ss) throw new BizError('로그인 후 이용해 주세요.', 'AUTH');
  if (member_id && ss.type !== 'ADMIN') member_id = null;
  const [
    items,
    products,
    prices,
    appTexts,
    admins,
    common,
    alpha,
    seller,
    setting,
    fees,
    files,
    forms,
    formVers,
    members
  ] = await Promise.all(
    [
      'tb_price_item',
      'tb_product',
      'tb_product_price',
      'tb_product_app_text',
      'tb_admin',
      'tb_app_common_text',
      'tb_app_alpha',
      'tb_seller',
      'tb_quote_setting',
      'tb_stamp_fee',
      'tb_file',
      'tb_app_form',
      'tb_app_form_version',
      'tb_member'
    ].map(rows)
  );
  const s = session();
  const mid = member_id || (s && s.type === 'MEMBER' ? s.id : null);
  const { COMMONAPP, ALPHA } = mockCommon(common, alpha);
  const fileOf = id => files.find(f => f.file_id === id) || null;
  const body = fc => {
    const f = forms.find(x => x.form_cd === fc);
    const v = formVers.find(x => x.form_cd === fc && x.version_no === f.cur_version_no);
    return v ? JSON.parse(v.body_json) : { head: [], b1: [], b3: [] };
  };
  const fks = Object.keys(FORM_CDS); // 양식 4종 (FR-49, FR-87)
  return {
    rev: 1, // 모양 개정: 1 = 견적서 담당자 줄 배치·연한 워터마크 (12-23). 그 전에 발급한 문서의 snapshot 에는 없음
    v: 2, // 문서 버전: 2026-12-23부터의 견적서·신청서 (예전 발급본의 snapshot 에는 없음)
    ITEMS: mockItems(items),
    products: products.filter(p => p.del_yn === 'N').map(p => mockProduct(p, { prices, appTexts, admins })),
    COMMONAPP,
    ALPHA,
    QSET: mockQset(seller[0], setting[0], fees),
    ME: mockMe(members.find(m => m.member_id === mid)),
    FX: await fxOrNull(), // src = 출처 이름 (견적서 비고에 그대로 나옴, FR-75)
    APPFORMS: Object.fromEntries(fks.map(k => [k, body(FORM_CDS[k])])),
    forms: forms.map(f => ({ form_cd: f.form_cd, version_no: f.cur_version_no })),
    imageFiles: {
      seal: fileOf(seller[0].seal_file_id),
      qlogo: fileOf(seller[0].logo_file_id),
      qmark: fileOf(7),
      ...Object.fromEntries(
        fks.map(k => [WM_KEYS[k], fileOf((forms.find(f => f.form_cd === FORM_CDS[k]) || {}).watermark_file_id)])
      )
    }
  };
}
