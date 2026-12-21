// 파일 올리기 검사 (시큐어 코딩): 허용 확장자·크기·실제 내용(매직 넘버)
import { describe, it, expect } from 'vitest';
import { checkUpload } from './files';
const b64 = s => Buffer.from(s, 'latin1').toString('base64');
describe('checkUpload', () => {
  it('정상 PDF·PNG', () => {
    expect(checkUpload({ name: '사업자등록증.pdf', b64: b64('%PDF-1.4 x') }).mime).toBe('application/pdf');
    expect(checkUpload({ name: 'a.PNG', b64: b64('\x89PNG\r\n') }, 'image').ext).toBe('png');
  });
  it('허용하지 않는 종류 거부 (실행 파일·스크립트·SVG)', () => {
    for (const n of ['a.exe', 'a.html', 'a.svg', 'a.js', 'a', 'a.pdf.exe'])
      expect(() => checkUpload({ name: n, b64: b64('%PDF') })).toThrow(/첨부할 수 있는/);
  });
  it('확장자만 바꾼 위장 파일 거부', () => {
    expect(() => checkUpload({ name: 'x.pdf', b64: b64('<script>alert(1)</script>') })).toThrow(/맞지 않습니다/);
  });
  it('신청서 원본 양식은 docx만 (hwp·hwpx 불가)', () => {
    expect(() => checkUpload({ name: 'a.hwp', b64: b64('\xd0\xcf\x11\xe0') }, 'form')).toThrow();
    expect(() => checkUpload({ name: 'a.hwpx', b64: b64('PK\x03\x04') }, 'form')).toThrow();
    expect(checkUpload({ name: 'a.hwp', b64: b64('\xd0\xcf\x11\xe0') }, 'attach').ext).toBe('hwp');
  });
  it('용도별 제한 (날인본 칸에 docx 불가)', () => {
    expect(() => checkUpload({ name: 'a.docx', b64: b64('PK\x03\x04') }, 'doc')).toThrow();
    expect(checkUpload({ name: 'a.docx', b64: b64('PK\x03\x04') }, 'form').ext).toBe('docx');
  });
  it('10MB 초과·빈 파일 거부', () => {
    expect(() => checkUpload({ name: 'a.pdf', b64: 'A'.repeat(14 * 1024 * 1024) })).toThrow(/10MB/);
    expect(() => checkUpload({ name: 'a.pdf', b64: '' })).toThrow();
  });
});
