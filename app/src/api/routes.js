// 화면이 부르는 기능(op) ↔ 운영 REST API. 운영 전환 때 Spring Boot 컨트롤러가 이 표대로 구현한다 (docs/dev/api-spec.md 와 같음)
export const ROUTES = {
  memberLogin: ['POST', '/auth/member/login'],
  adminLogin: ['POST', '/auth/admin/login'],
  verifyAdminCode: ['POST', '/auth/admin/verify'],
  logout: ['POST', '/auth/logout'],
  me: ['GET', '/auth/me'],
  getCodes: ['GET', '/codes'],
  getSeller: ['GET', '/settings/seller'],
  getSellerHist: ['GET', '/admin/settings/seller/history'],
  saveSeller: ['PUT', '/admin/settings/seller'],
  getQuoteSetting: ['GET', '/settings/quote'],
  getStampFees: ['GET', '/settings/stamp-fees'],
  saveQuoteSetting: ['PUT', '/admin/settings/quote'],
  searchProducts: ['GET', '/products'],
  getProductDetail: ['GET', '/products/{product_id}'],
  previewAmount: ['POST', '/products/{product_id}/amount'],
  listNotices: ['GET', '/notices']
};
