// 업무 규칙 시험 값 표(rules/*.json) 실행기 (2026-12-21, 이관 준비 8-2 #3)
// 표의 입력(in)을 테스트 앱 규칙 함수에 넣어 결과(out)와 같은지 본다. 운영 서버(Java/Node)도 같은 표를 같은 방식으로 돌린다.
// 아래 RUN 은 표의 입력을 함수 인자로 바꾸고, 결과에서 비교할 값만 골라 내는 연결부다(운영에서도 같은 모양으로 만든다).
// 표를 새로 채울 때: RULES_WRITE=1 npx vitest run src/domain/rules.test.js → out 이 없는 줄에 지금 결과를 채움(채운 뒤 반드시 사람이 확인)
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bandOk } from './pricing';
import { calcOrder, orderError, bandState } from './order';
import { quoteValidUntil } from './docs';
import { quoteValidText, validPeriodInForce } from './quoteValid';
import { nextQuoteNo, nextAppDocNo, nextManualNo } from './numbering';
import { accessCheck, canEditPrice } from './permission';
import { parseCas, looksCas, splitTerms } from './search';
import { expectedNoticeDay, fxStale, shouldFetchFx, parseEximRates, decideFxSave, appliedRate } from './fx';
import { noticeState } from './serviceNotice';
import { bizNoCheck, formatBizNo, bizNoWithCheck } from './bizno';
import { formatTel, formatMobile } from './tel';
import { checkInquiry } from './inquiry';
import { importChanges, importErrors, importWarnings } from './productImport';
import { substanceBook, substanceErrors, substanceWarnings } from './substance';
import { applicationForm } from './applicationCase.testkit';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../rules');

const bookOf = (i, f) =>
  substanceBook(
    i.in_use !== false,
    f.list.map(([ke_no, name_en, cas_no]) => ({ ke_no, name_en, cas_no }))
  );
const RUN = {
  applicationForm: (i, f) => applicationForm(i, f),
  substanceErrors: (i, f) => substanceErrors(i, bookOf(i, f)),
  substanceWarnings: (i, f) => substanceWarnings(i, bookOf(i, f)),
  canEditPrice: i => canEditPrice(i.role, i.edit),
  calcOrder: (i, f) => {
    const { prices, ...p } = f.order.products[i.p];
    const r = calcOrder({
      product: { ...p, ...(i.product || {}) },
      prices,
      order: i.order,
      fx: f.order.fx,
      stampFee: i.stampFee ?? null
    });
    return { lines: r.lines.map(l => [l.item_cd, l.krw]), krw: r.krw };
  },
  orderError: (i, f) => {
    const { prices, ...p } = f.order.products[i.p];
    const e = orderError({ ...p, ...(i.product || {}) }, prices, i.order);
    return e && e.code;
  },
  bandOk: (i, f) => bandOk({ ...f.product, ...(i.product || {}) }, f.prices, i.band),
  quoteValidUntil: i => quoteValidUntil(i.issue, i.text),
  validPeriodInForce: i => validPeriodInForce({ valid_period: i.period, valid_until_dt: i.until }, i.today),
  quoteValidText: i => quoteValidText({ valid: i.valid, valid_other: i.other }, i.kcias, i.today),
  nextQuoteNo: i => nextQuoteNo(i.existing, i.today),
  nextManualNo: i => nextManualNo(i.existing, i.today),
  nextAppDocNo: i => nextAppDocNo(i.existing, i.prev, i.today),
  accessCheck: (i, f) => accessCheck(f.sessions[i.who], i.need, i.owner ?? null),
  parseCas: i => parseCas(i.t),
  looksCas: i => looksCas(i.t),
  splitTerms: i => splitTerms(i.q),
  expectedNoticeDay: (i, f) => expectedNoticeDay(i.now, i.useHolidays ? f.holidays : []),
  fxStale: (i, f) => fxStale(i.notice, i.now, i.useHolidays ? f.holidays : []),
  shouldFetchFx: (i, f) => shouldFetchFx(i.now, i.latest, i.useHolidays ? f.holidays : []),
  parseEximRates: i => parseEximRates(i.body),
  decideFxSave: i => decideFxSave(i.now, i.parsed),
  appliedRate: i => appliedRate(i.rate, i.margin),
  bandState: (i, f) => {
    const { prices, ...p } = f.order.products[i.p];
    return bandState(p, i.noPrice ? { ...prices, ['T' + i.band]: undefined } : prices, i.band);
  },
  importErrors: (i, f) => importErrors({ ...f.row, ...i.row }, i.saved && f.saved, f.admins, f.items, f.fx),
  importWarnings: (i, f) => importWarnings({ ...f.row, ...i.row }, i.saved && f.saved, f.items),
  importChanges: (i, f) => importChanges({ ...f.row, ...i.row }, f.saved, f.adminNames),
  checkInquiry: i => checkInquiry(i),
  bizNoCheck: i => bizNoCheck(i.s),
  formatBizNo: i => formatBizNo(i.s),
  formatTel: i => formatTel(i.s),
  formatMobile: i => formatMobile(i.s),
  bizNoWithCheck: i => bizNoWithCheck(i.s),
  noticeState: (i, f) => noticeState({ ...f.notice, ...(i.notice || {}) }, i.now)
};

const files = fs
  .readdirSync(DIR)
  .filter(f => f.endsWith('.json'))
  .sort();
const write = typeof process !== 'undefined' && process.env.RULES_WRITE === '1';

describe('업무 규칙 시험 값 표 (rules/)', () => {
  it('표 파일이 있다', () => expect(files.length).toBeGreaterThan(0));
  for (const file of files) {
    const t = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    describe(file + ' — ' + t.title, () => {
      let changed = false;
      for (const c of t.cases) {
        it(c.name, () => {
          const run = RUN[c.fn];
          expect(run, '연결부 없음: ' + c.fn).toBeTypeOf('function');
          const got = JSON.parse(JSON.stringify(run(c.in, t.fixtures || {}) ?? null));
          if (!('out' in c)) {
            expect(write, 'out 이 비어 있음 (RULES_WRITE=1 로 채운 뒤 확인)').toBe(true);
            c.out = got;
            changed = true;
            return;
          }
          expect(got).toEqual(c.out);
        });
      }
      if (write)
        it('(표 저장)', () => {
          if (changed) fs.writeFileSync(path.join(DIR, file), JSON.stringify(t, null, 2) + '\n');
        });
    });
  }
});
