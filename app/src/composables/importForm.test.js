// 일괄 등록 양식의 칸 이름과 고르기 값 (FR-40): 새 양식·예전 양식·짧게 적은 값
import { describe, it, expect } from 'vitest';
import { OPTIONS, adminLabel, amountHeader, currencyHeader, readHeader, readValue } from './importForm';

describe('readHeader', () => {
  it('새 양식의 머리글', () => {
    expect(readHeader('판매 여부 *')).toEqual({ key: 'sale_yn' });
    for (const item_cd of ['OP', 'T2', 'EXPC', 'F26']) {
      expect(readHeader(amountHeader({ item_cd }))).toEqual({ price: item_cd });
      expect(readHeader(currencyHeader({ item_cd }))).toEqual({ currency: item_cd });
    }
  });
  it('예전 양식의 머리글', () => {
    expect(readHeader('최대 톤수(0~3) *')).toEqual({ key: 'max_band' });
    expect(readHeader('견적서 비고')).toEqual({ key: 'quote_note' });
    expect(readHeader('견적서 비고 (변경등록)')).toEqual({ key: 'quote_note_chg' });
    expect(readHeader('ADM 금액')).toEqual({ price: 'ADM' });
    expect(readHeader('ADM 통화')).toEqual({ currency: 'ADM' });
  });
  it('모르는 칸은 읽지 않는다', () => expect(readHeader('메모')).toBeNull());
});

describe('readValue', () => {
  it('목록에서 고른 글자와 짧게 적은 값', () => {
    for (const key of Object.keys(OPTIONS))
      for (const code of Object.keys(OPTIONS[key])) {
        expect(readValue(key, OPTIONS[key][code])).toBe(code);
        expect(readValue(key, code.toLowerCase())).toBe(code);
      }
    expect(readValue('owner_login', adminLabel({ login_id: 'kim', admin_nm: '김담당' }))).toBe('kim');
    expect(readValue('owner_login', 'kim')).toBe('kim');
  });
  it('뜻이 어긋난 글자는 고치지 않고 오류로 남긴다', () => {
    expect(readValue('sale_yn', 'Y (비판매)')).not.toBe('Y');
    expect(readValue('max_band', '5')).toBe('5');
  });
  it('고르기 목록에 쉼표가 없다(엑셀이 값을 나누는 글자)', () => {
    for (const options of Object.values(OPTIONS)) expect(Object.values(options).join('')).not.toContain(',');
  });
});
