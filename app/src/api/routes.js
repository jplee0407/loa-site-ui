// 화면이 부르는 기능(op) ↔ 운영 REST API. 운영 전환 때 Spring Boot 컨트롤러가 이 표대로 구현한다 (docs/dev/api-spec.md 와 같음)
export const ROUTES = {
  memberLogin: ['POST', '/auth/member/login'],
  adminLogin: ['POST', '/auth/admin/login'],
  verifyAdminCode: ['POST', '/auth/admin/verify'],
  logout: ['POST', '/auth/logout'],
  me: ['GET', '/auth/me'],
  idleState: ['GET', '/auth/idle'], // 자동 로그아웃 확인 (세션 시간을 늘리지 않음)
  touch: ['POST', '/auth/touch'], // 화면 사용 알림 (세션 시간 연장)
  getCodes: ['GET', '/codes'],
  getSeller: ['GET', '/settings/seller'],
  getSellerHist: ['GET', '/admin/settings/seller/history'],
  getFxCurrent: ['GET', '/admin/fx/current'],
  getFxHist: ['GET', '/admin/fx'],
  saveFxRate: ['POST', '/admin/fx'],
  fetchFxRate: ['POST', '/admin/fx/fetch'],
  switchFxFeed: ['POST', '/admin/fx/feed'],
  getFxMarginHist: ['GET', '/admin/fx/margin'],
  saveFxMargin: ['POST', '/admin/fx/margin'],
  getFxBankHist: ['GET', '/admin/fx/bank'],
  saveFxBank: ['POST', '/admin/fx/bank'],
  saveSeller: ['PUT', '/admin/settings/seller'],
  getQuoteSetting: ['GET', '/settings/quote'],
  getStampFees: ['GET', '/settings/stamp-fees'],
  saveQuoteSetting: ['PUT', '/admin/settings/quote'],
  searchProducts: ['GET', '/products'],
  getProductDetail: ['GET', '/products/{product_id}'],
  previewAmount: ['POST', '/products/{product_id}/amount'],
  listNotices: ['GET', '/notices'],
  listPopups: ['GET', '/notices/popups'], // 메인 팝업
  getNotice: ['GET', '/notices/{notice_id}'],
  checkLoginId: ['GET', '/auth/signup/check-id'],
  searchAddress: ['GET', '/addresses'],
  checkBizNo: ['GET', '/auth/signup/check-biz'],
  sendSignupCode: ['POST', '/auth/signup/code'],
  verifyCode: ['POST', '/auth/code/verify'],
  signup: ['POST', '/auth/signup'],
  findId: ['POST', '/auth/find-id'],
  resetPassword: ['POST', '/auth/reset-password'],
  getMyInfo: ['GET', '/me'],
  updateMyInfo: ['PUT', '/me'],
  changePassword: ['PUT', '/me/password'],
  withdraw: ['DELETE', '/me'],
  listCart: ['GET', '/cart'],
  addCart: ['POST', '/cart'],
  removeCart: ['DELETE', '/cart'],
  listFavorites: ['GET', '/me/favorites'], // 관심물질 (FR-92)
  addFavorite: ['POST', '/me/favorites'],
  removeFavorite: ['DELETE', '/me/favorites'],
  issueQuote: ['POST', '/quotes'],
  reissueQuote: ['POST', '/quotes/reissue'],
  getQuote: ['GET', '/quotes/{quote_no}'],
  listMyQuotes: ['GET', '/me/quotes'],
  listMyInquiries: ['GET', '/me/inquiries'],
  getMyInquiryMail: ['GET', '/me/inquiries/{inquiry_id}/mail'],
  saveApplication: ['POST', '/applications'],
  issueApplicationDoc: ['POST', '/applications/{app_id}/docs'],
  getDocPages: ['GET', '/application-docs/{doc_no}/pages'], // 발급한 신청서의 쪽 그림
  getApplication: ['GET', '/applications/{app_id}'],
  listMyApplications: ['GET', '/me/applications'],
  countUploadWait: ['GET', '/me/applications/upload-wait'], // 날인본을 올려야 할 건수 (FR-27)
  uploadSigned: ['POST', '/applications/{app_id}/upload'],
  cancelApplication: ['POST', '/applications/{app_id}/cancel'],
  inquire: ['POST', '/inquiries'],
  saveFile: ['POST', '/files'],
  getFile: ['GET', '/files/{file_id}'],
  loadApplicationData: ['POST', '/applications/form'],
  getDashboard: ['GET', '/admin/dashboard'], // 대시보드 (FR-76)
  recordVisit: ['POST', '/visits'], // 유입 통계 기록 (FR-89)
  getTraffic: ['GET', '/admin/traffic'], // 유입 통계 화면
  listVisits: ['GET', '/admin/traffic/visits'], // 유입 통계의 세부 이력
  listRequests: ['GET', '/admin/requests'],
  getProductOwner: ['GET', '/admin/products/{product_id}/owner'], // 담당자 변경 확인 창 (FR-36)
  changeProductOwner: ['PUT', '/admin/products/{product_id}/owner'], // 그 물질의 구매요청도 함께 넘어간다
  settlementRows: ['GET', '/admin/requests/settlement'],
  getMyAdmin: ['GET', '/admin/me'],
  updateMyAdmin: ['PUT', '/admin/me'],
  changeAdminPassword: ['PUT', '/admin/me/password'], // 관리자 내 정보 (SCR-A-16)
  listOwnerHistory: ['GET', '/admin/products/{product_id}/owner-history'], // 담당자마다 맡은 기간과 업무 수 (FR-36)
  listOwnerWorks: ['GET', '/admin/owner-history/{hist_id}/works'], // 그 기간의 견적·문의·구매 목록
  listQuotesAdmin: ['GET', '/admin/quotes'],
  listInquiries: ['GET', '/admin/inquiries'],
  getMemberDetail: ['GET', '/admin/members/{member_id}'],
  listMembers: ['GET', '/admin/members'],
  listCompanies: ['GET', '/admin/members/companies'], // 회사별 보기 (FR-46)
  saveMember: ['PUT', '/admin/members/{member_id}'],
  issueMemberTempPassword: ['POST', '/admin/members/{member_id}/temp-password'], // 비상용 (FR-46)
  listMails: ['GET', '/admin/mails'],
  resendMail: ['POST', '/admin/mails/{mail_id}/resend'], // 실패한 업무 메일 다시 보내기 (FR-50)
  listAudit: ['GET', '/admin/audit'],
  logMenu: ['POST', '/admin/audit/menu'],
  listAdmins: ['GET', '/admin/accounts'],
  saveAdmin: ['PUT', '/admin/accounts'],
  deleteAdmin: ['DELETE', '/admin/accounts/{admin_id}'],
  unlockAdmin: ['POST', '/admin/accounts/{admin_id}/unlock'],
  findAdminId: ['POST', '/auth/admin/find-id'],
  resetAdminPassword: ['POST', '/auth/admin/reset-password'],
  uploadSellerImage: ['POST', '/admin/settings/seller/image'],
  getServiceNotice: ['GET', '/service-notice'], // 서비스 중지 안내 (FR-80): 누구나
  getAdminServiceNotice: ['GET', '/auth/admin/service-notice'], // 관리자 사이트의 안내: 로그인 화면도 읽는다
  listGuideReads: ['GET', '/admin/guide-reads'], // 관리자 매뉴얼에서 읽은 장 (FR-93)
  markGuideRead: ['PUT', '/admin/guide-reads'],
  getRetention: ['GET', '/admin/retention'], // 보관정보 삭제 (FR-94): 시스템관리자
  switchRetention: ['POST', '/admin/retention/{item}/switch'],
  saveServiceNotice: ['PUT', '/admin/service-notice'], // 본부장/팀장
  listNoticesAdmin: ['GET', '/admin/notices'],
  listAdminPopups: ['GET', '/admin/notices/popups'], // 관리자 사이트 팝업
  getNoticeAdmin: ['GET', '/admin/notices/{notice_id}'],
  saveNotice: ['PUT', '/admin/notices'],
  deleteNotice: ['DELETE', '/admin/notices/{notice_id}'],
  getFormsAdmin: ['GET', '/admin/forms'],
  listAlphas: ['GET', '/admin/forms/alphas'], // [별지 2] α 안내 문구
  saveAlphaTexts: ['PUT', '/admin/forms/alphas'],
  saveFormVersion: ['POST', '/admin/forms/{form_cd}/versions'],
  uploadFormFile: ['POST', '/admin/forms/{form_cd}/files'],
  listProductsAdmin: ['GET', '/admin/products'],
  listProductDetails: ['GET', '/admin/products/details'], // 신청서 미리보기용 전체 상품
  getProductAdmin: ['GET', '/admin/products/{product_id}'],
  getPriceHistory: ['GET', '/admin/products/{product_id}/price-history'],
  saveProduct: ['PUT', '/admin/products'],
  setProductStatus: ['PUT', '/admin/products/{product_id}/status'],
  deleteProduct: ['DELETE', '/admin/products/{product_id}'],
  previewImport: ['POST', '/admin/products/import/preview'],
  startImport: ['POST', '/admin/products/imports'], // 원본 엑셀과 이력을 남기고 번호를 받음 (FR-42)
  commitImport: ['POST', '/admin/products/import'],
  listImports: ['GET', '/admin/products/imports'],
  searchSubstances: ['GET', '/admin/substances'], // 기존화학물질 목록 (FR-90)
  matchSubstance: ['GET', '/admin/substances/match'],
  listSubstanceChanges: ['GET', '/admin/substances/changes'],
  previewSubstances: ['POST', '/admin/substances/preview'],
  replaceSubstances: ['POST', '/admin/substances'],
  getManualProduct: ['GET', '/admin/manual/products/{product_id}'], // 견적 및 신청서 수기 발급 (FR-91)
  previewManualAmount: ['POST', '/admin/manual/products/{product_id}/amount/{size}'],
  listManualCustomers: ['GET', '/admin/manual/customers'],
  saveManualCustomer: ['POST', '/admin/manual/customers'],
  listManualCart: ['GET', '/admin/manual/customers/{customer_id}/cart'],
  addManualCart: ['POST', '/admin/manual/customers/{customer_id}/cart'],
  removeManualCart: ['DELETE', '/admin/manual/customers/{customer_id}/cart'],
  issueManualQuote: ['POST', '/admin/manual/quotes'],
  getManualQuote: ['GET', '/admin/manual/quotes/{quote_no}'],
  confirmManualApplication: ['POST', '/admin/manual/quotes/{quote_no}/applications'],
  listManualQuotes: ['GET', '/admin/manual/quotes'],
  listManualApplications: ['GET', '/admin/manual/applications'],
  getPriceItems: ['GET', '/price-items']
};
