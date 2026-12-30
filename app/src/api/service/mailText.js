// 메일 문구 (NFR-13, 2026-12-25 상무 확인). 서버의 AccountMails·ApplicationMail·InquiryService·ProductOwnerMail과 같은 글자 내용이다.
// 테스트 사이트는 메일을 보내지 않으므로 글자만 만들어 이력에 남긴다. 서버는 같은 내용을 HTML과 함께 보낸다
import { siteLink } from './common';
const text = (title, ...parts) => [title, ...parts.filter(Boolean)].join('\n\n');
const link = (label, path) => label + ': ' + siteLink(path);
const lines = pairs =>
  pairs
    .filter(([, value]) => value)
    .map(([label, value]) => label + (String(value).includes('\n') ? ':\n' : ': ') + value)
    .join('\n');
const IGNORE = '본인이 요청하지 않았다면 이 메일을 무시하셔도 됩니다.';
const TELL_LEAD = '본인이 요청하지 않았다면 본부장·팀장에게 알려 주세요.';
const CODE_LIFE = '인증코드는 5분 동안 유효합니다.\n';
const TEMP_ISSUED = '임시 비밀번호를 발급했습니다.\n로그인한 뒤 새 비밀번호로 변경해 주세요.';
const TEMP_LIFE = '임시 비밀번호는 24시간 동안 유효합니다.';
const UNLOCKED = ' 잠긴 계정은 잠금도 함께 해제됩니다.\n';
const memberLogin = () => link('로그인', '/login');
const adminLogin = () => link('관리자 로그인', '/admin/login');

export const signupCodeMail = code =>
  text(
    '이메일 인증코드',
    'LOAHUB에 가입해 주셔서 감사합니다.\n아래 인증코드를 가입 화면에 입력해 주세요.',
    '인증코드: ' + code,
    CODE_LIFE + IGNORE
  );
export const memberIdMail = id =>
  text('아이디 안내', '요청하신 아이디를 알려 드립니다.', '아이디: ' + id, memberLogin(), IGNORE);
export const memberTempMail = temp =>
  text(
    '임시 비밀번호 안내',
    TEMP_ISSUED,
    '임시 비밀번호: ' + temp,
    memberLogin(),
    TEMP_LIFE + UNLOCKED + '본인이 요청하지 않았다면 아래 문의처로 알려 주세요.'
  );
export const memberLockedMail = () =>
  text(
    '계정이 잠겼습니다',
    '비밀번호를 5회 잘못 입력하여 계정을 보호하기 위해 잠갔습니다.\n임시 비밀번호를 발급받으면 바로 잠금이 해제됩니다.',
    link('임시 비밀번호 받기', '/find'),
    '본인이 시도하지 않았다면 다른 사람이 로그인을 시도했을 수 있습니다. 새 비밀번호로 변경해 주세요.'
  );
export const issuedTempMail = (id, temp) =>
  text(
    '임시 비밀번호 안내',
    '담당자가 회원님의 임시 비밀번호를 발급했습니다.\n로그인한 뒤 새 비밀번호로 변경해 주세요.',
    '아이디: ' + id,
    '임시 비밀번호: ' + temp,
    memberLogin(),
    TEMP_LIFE + '\n요청하신 적이 없다면 아래 문의처로 알려 주세요.'
  );
export const adminCodeMail = code =>
  text(
    '관리자 로그인 인증코드',
    '아래 인증코드를 로그인 화면에 입력해 주세요.',
    '인증코드: ' + code,
    CODE_LIFE + TELL_LEAD
  );
export const adminIdMail = id =>
  text('관리자 아이디 안내', '요청하신 관리자 아이디를 알려 드립니다.', '아이디: ' + id, adminLogin(), TELL_LEAD);
export const adminTempMail = temp =>
  text(
    '관리자 임시 비밀번호 안내',
    TEMP_ISSUED,
    '임시 비밀번호: ' + temp,
    adminLogin(),
    TEMP_LIFE + UNLOCKED + TELL_LEAD
  );
export const adminLockedMail = () =>
  text(
    '관리자 계정이 잠겼습니다',
    '비밀번호 또는 인증코드를 5회 잘못 입력하여 계정을 보호하기 위해 잠갔습니다.\n본부장·팀장에게 잠금 해제를 요청해 주세요.',
    '본인이 시도하지 않았다면 그 사실도 함께 알려 주세요.'
  );
/** items: [이름, 값] 목록. 값이 비면 그 줄을 뺀다 */
export const inquiryMail = items =>
  text(
    '새 판매 문의',
    '참조권 구매 문의가 접수되었습니다. 내용을 확인하고 고객에게 연락해 주세요.',
    lines(items),
    link('관리자 로그인 후 문의 보기', '/admin/inquiries')
  );
export const requestMail = (title, guide, items, appId) =>
  text(title, guide, lines(items), link('관리자 로그인 후 구매요청 보기', '/admin/requests/' + appId));
export const receiptMail = (name, items, appId) =>
  text(
    '구매신청이 접수되었습니다',
    name + ' 님, 참조권 구매를 신청해 주셔서 감사합니다.\n올려 주신 날인본이 정상적으로 접수되었습니다.',
    lines(items),
    '다음 절차\n1. 영업일 1~2일 이내에 담당자가 메일 또는 전화로 회신드립니다.\n2. 세금계산서를 발행합니다.\n3. 대금을 입금해 주세요.\n4. 협의체 대표자가 승인처리 또는 자료제공동의를 합니다.\n5. 화학물질정보처리시스템에서 등록을 신청해 주세요.',
    link('로그인 후 신청 내역 보기', '/mypage/' + appId)
  );
export const ownerMail = (assigned, items, path) =>
  assigned
    ? text(
        '실무 담당자로 지정되었습니다',
        '아래 물질의 실무 담당자로 지정되었습니다.\n앞으로 들어오는 문의와 구매신청을 처리해 주세요.',
        lines(items),
        link('관리자 로그인 후 물질 보기', path)
      )
    : text(
        '실무 담당자가 변경되었습니다',
        '아래 물질의 실무 담당자가 변경되었습니다.\n앞으로 이 물질의 문의와 구매신청은 새 담당자가 처리합니다.',
        lines(items),
        link('관리자 로그인 후 물질 보기', path)
      );
