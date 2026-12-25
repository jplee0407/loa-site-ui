import { describe, it, expect } from 'vitest';
import { purchaseHistory } from './purchaseHistory';

const file = { file_nm: 'signed.pdf' };
const app = {
  reg_dt: '2026-12-25T10:00:01',
  status_cd: 'CANCELED',
  cancel_dt: '2026-12-25T10:00:40',
  docs: [{ issue_dt: '2026-12-25T10:00:10', doc_no: 'A-1-v1' }],
  uploads: [{ reg_dt: '2026-12-25T10:00:20', cancel_yn: 'Y', cancel_dt: '2026-12-25T10:00:40', file }]
};
const words = lines => lines.map(l => l.slice(17).split(' (')[0].split(' · ')[0]);

describe('구매건 이력', () => {
  it('같은 분에 일어난 일도 실제 시각순(최근이 위)', () => {
    expect(words(purchaseHistory(app))).toEqual([
      '구매자 취소',
      '날인본 업로드',
      '참조권 구매신청서 PDF 발급',
      '참조권 구매신청서 저장'
    ]);
  });
  it('시각까지 같으면 나중 단계가 위', () => {
    const at = '2026-12-25T10:00:00';
    const same = {
      ...app,
      reg_dt: at,
      status_cd: 'UPLOAD_WAIT',
      docs: [{ issue_dt: at, doc_no: 'A-1-v1' }],
      uploads: []
    };
    expect(words(purchaseHistory(same))).toEqual(['참조권 구매신청서 PDF 발급', '참조권 구매신청서 저장']);
  });
  it('취소한 뒤 다시 올리면 새 업로드가 맨 위', () => {
    const again = { reg_dt: '2026-12-25T10:00:50', cancel_yn: 'N', cancel_dt: null, file };
    const lines = purchaseHistory({ ...app, status_cd: 'RECEIVED', cancel_dt: null, uploads: [...app.uploads, again] });
    expect(words(lines).slice(0, 3)).toEqual(['날인본 업로드', '구매자 취소', '날인본 업로드']);
  });
  it('올리기 전 취소는 따로 적고, 올린 뒤 취소에는 적지 않음', () => {
    expect(purchaseHistory({ ...app, uploads: [] })[0]).toBe('2026-12-25 10:00 구매자 취소 (날인본 업로드 전)');
    expect(purchaseHistory(app).join()).not.toContain('업로드 전');
  });
});
